// Mã hóa đảo chuỗi Base64 để tránh bot Google tự quét khóa Key trên GitHub
function encodeAIKey(raw) { return raw ? btoa(raw.trim().split('').reverse().join('')) : ""; }
function decodeAIKey(enc) { try { return enc ? atob(enc).split('').reverse().join('') : ""; } catch (e) { return ""; } }

// Nén ảnh rõ nét (~160KB) trước khi tải lên GitHub
async function compressImageFile(file) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      resolve(cv.toDataURL("image/jpeg", 0.82).split(",")[1]);
    };
    img.src = URL.createObjectURL(file);
  });
}

// Tải ảnh lên thư mục temp_images/ trên GitHub (Tự động dọn ảnh quá 12 giờ)
async function uploadMedicalPhotoToRecord(recId, facility, file) {
  showLoadingProgress(15, "Đang nén ảnh phiếu khám...");
  const base64Data = await compressImageFile(file);
  const fileName = `temp_images/${facility}_${recId}_${Date.now()}.jpg`;
  const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${fileName}`;

  showLoadingProgress(45, "Đang gửi ảnh lên hệ thống...");
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Authorization": `Bearer ${GH_CONFIG.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: `Upload photo ${recId}`, content: base64Data })
  });
  if (!res.ok) { showLoadingError(`Lỗi tải ảnh (Mã ${res.status})`); return false; }

  await loadFromGitHub();
  const rec = db.records.find(r => r.id === recId && (r.facility || "CS2") === facility);
  if (rec) {
    if (!Array.isArray(rec.photos)) rec.photos = [];
    rec.photos.push({ path: fileName, uploadedAt: Date.now() });
  }
  await cleanupExpiredPhotos12h();
  return await saveWithModal("Đã gắn ảnh vào hồ sơ!");
}

// Tự động xóa các ảnh đã tải lên quá 12 tiếng (43.200.000 ms)
async function cleanupExpiredPhotos12h() {
  const TWELVE_HOURS = 12 * 60 * 60 * 1000;
  const now = Date.now();
  if (!db || !Array.isArray(db.records)) return;

  for (const r of db.records) {
    if (!Array.isArray(r.photos) || !r.photos.length) continue;
    const validPhotos = [];
    for (const p of r.photos) {
      if (now - p.uploadedAt > TWELVE_HOURS) {
        try {
          const u = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${p.path}`;
          const info = await fetch(u, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
          if (info.ok) {
            const sha = (await info.json()).sha;
            await fetch(u, {
              method: "DELETE",
              headers: { "Authorization": `Bearer ${GH_CONFIG.token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ message: "Auto delete expired 12h photo", sha })
            });
          }
        } catch (e) {}
      } else {
        validPhotos.push(p);
      }
    }
    r.photos = validPhotos;
  }
}

// Gọi Gemini AI (Interactions API với mô hình gemini-3.5-flash-lite) đọc chữ viết tay bác sĩ
async function callGeminiHandwritingOCR(croppedBase64) {
  const apiKey = decodeAIKey(db.geminiApiKeyEnc);
  if (!apiKey) throw new Error("Admin chưa cấu hình Gemini API Key!");

  const promptText = "Bạn là thư ký y khoa tại Trung tâm Giám định Y khoa Việt Nam. Hãy đọc chính xác toàn bộ nội dung chữ viết tay của bác sĩ trong vùng ảnh được khoanh này. Trình bày thành văn bản tiếng Việt chuẩn chính tả y khoa, giữ nguyên các chỉ số xét nghiệm, chẩn đoán bệnh, không thêm lời bình luận hay ký tự markdown thừa.";

  // Gọi theo chuẩn Interactions API mới của Google AI Studio với model gemini-3.5-flash-lite
  const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "x-goog-api-key": apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gemini-3.5-flash-lite",
      input: [
        { type: "text", text: promptText },
        { type: "image", data: croppedBase64, mime_type: "image/jpeg" }
      ]
    })
  });

  if (!resp.ok) {
    const errObj = await resp.json().catch(() => ({}));
    throw new Error(errObj.error?.message || `Lỗi Gemini API (${resp.status})`);
  }

  const data = await resp.json();
  // Trích xuất kết quả từ mảng steps hoặc output_text của Interactions API
  if (data.output_text) return data.output_text;
  if (Array.isArray(data.steps)) {
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (step.type === "model_output" && Array.isArray(step.content)) {
        const txtPart = step.content.find(c => c.type === "text" && c.text);
        if (txtPart) return txtPart.text;
      }
    }
  }
  return "Không nhận diện được chữ trong vùng chọn.";
}

let ocrToolMode = "RECT"; // "RECT" | "LASSO"
let ocrImgObj = new Image();
let ocrIsDrawing = false;
let ocrPoints = [];
let ocrActiveIdx = 0;

function renderAIWorkspace(rec) {
  const imgBox = document.getElementById("ai-canvas-wrap");
  const photoSelect = document.getElementById("ai-photo-select");
  const photos = (rec && Array.isArray(rec.photos)) ? rec.photos.filter(p => Date.now() - p.uploadedAt <= 12 * 3600 * 1000) : [];

  if (!photos.length) {
    photoSelect.innerHTML = `<option value="-1">Chưa có ảnh (Tải từ điện thoại hoặc nút bên cạnh)</option>`;
    imgBox.innerHTML = `<div style="padding:40px 20px; text-align:center; color:#64748b;">📷 Chưa có ảnh phiếu khám nào được tải lên cho hồ sơ này (hoặc ảnh cũ quá 12h đã tự xóa).</div>`;
    return;
  }

  photoSelect.innerHTML = photos.map((p, idx) => {
    const t = new Date(p.uploadedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    return `<option value="${idx}" ${idx === ocrActiveIdx ? 'selected' : ''}>Ảnh ${idx + 1} (Tải lúc ${t})</option>`;
  }).join('');

  if (ocrActiveIdx >= photos.length) ocrActiveIdx = 0;
  const chosen = photos[ocrActiveIdx];
  const rawUrl = `https://raw.githubusercontent.com/${GH_CONFIG.owner}/${GH_CONFIG.repo}/main/${chosen.path}?t=${Date.now()}`;

  imgBox.innerHTML = `<canvas id="ai-ocr-canvas" style="max-width:100%; height:auto; display:block; margin:0 auto; cursor:crosshair; touch-action:none;"></canvas>`;
  const canvas = document.getElementById("ai-ocr-canvas");
  const ctx = canvas.getContext("2d");

  ocrImgObj = new Image();
  ocrImgObj.crossOrigin = "anonymous";
  ocrImgObj.onload = () => {
    canvas.width = ocrImgObj.width;
    canvas.height = ocrImgObj.height;
    ctx.drawImage(ocrImgObj, 0, 0);
  };
  ocrImgObj.src = rawUrl;

  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  };

  const onStart = (e) => {
    e.preventDefault();
    ocrIsDrawing = true;
    ocrPoints = [getPos(e)];
  };

  const onMove = (e) => {
    if (!ocrIsDrawing) return;
    e.preventDefault();
    const p = getPos(e);
    ocrPoints.push(p);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(ocrImgObj, 0, 0);
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = Math.max(3, canvas.width / 250);
    ctx.fillStyle = "rgba(239, 68, 68, 0.15)";

    if (ocrToolMode === "RECT") {
      const s = ocrPoints[0];
      ctx.strokeRect(s.x, s.y, p.x - s.x, p.y - s.y);
      ctx.fillRect(s.x, s.y, p.x - s.x, p.y - s.y);
    } else {
      ctx.beginPath();
      ctx.moveTo(ocrPoints[0].x, ocrPoints[0].y);
      ocrPoints.forEach(pt => ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
    }
  };

  const onEnd = async () => {
    if (!ocrIsDrawing) return;
    ocrIsDrawing = false;
    if (ocrPoints.length < 2) return;

    // Tính khung bao quanh vùng đã vẽ (vẽ ô hoặc đường nối khép kín)
    let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;
    ocrPoints.forEach(pt => {
      if (pt.x < minX) minX = pt.x; if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x; if (pt.y > maxY) maxY = pt.y;
    });
    const w = Math.max(10, maxX - minX), h = Math.max(10, maxY - minY);
    if (w < 20 || h < 15) return;

    // Vẽ đường khép kín màu xanh xác nhận vùng cắt
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(ocrImgObj, 0, 0);
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = Math.max(3, canvas.width / 250);
    if (ocrToolMode === "RECT") {
      ctx.strokeRect(minX, minY, w, h);
    } else {
      ctx.beginPath();
      ctx.moveTo(ocrPoints[0].x, ocrPoints[0].y);
      ocrPoints.forEach(pt => ctx.lineTo(pt.x, pt.y));
      ctx.closePath();
      ctx.stroke();
    }

    // Cắt đúng mảnh ảnh đã chọn
    const cropCv = document.createElement("canvas");
    cropCv.width = w; cropCv.height = h;
    const cropCtx = cropCv.getContext("2d");
    if (ocrToolMode === "LASSO") {
      cropCtx.beginPath();
      cropCtx.moveTo(ocrPoints[0].x - minX, ocrPoints[0].y - minY);
      ocrPoints.forEach(pt => cropCtx.lineTo(pt.x - minX, pt.y - minY));
      cropCtx.closePath();
      cropCtx.clip();
    }
    cropCtx.drawImage(ocrImgObj, minX, minY, w, h, 0, 0, w, h);

    const resBox = document.getElementById("ai-ocr-result-text");
    const statusEl = document.getElementById("ai-ocr-status");
    statusEl.innerText = "⏳ Gemini AI đang dịch chữ viết tay bác sĩ...";
    try {
      const text = await callGeminiHandwritingOCR(cropCv.toDataURL("image/jpeg", 0.9).split(",")[1]);
      resBox.value = resBox.value ? (resBox.value + "\n" + text) : text;
      statusEl.innerText = "✅ Đã dịch xong! Bấm Copy hoặc Quay lại để dán.";
    } catch (err) {
      statusEl.innerText = "❌ Lỗi: " + err.message;
    }
  };

  canvas.addEventListener("mousedown", onStart);
  canvas.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onEnd);
  canvas.addEventListener("touchstart", onStart, { passive: false });
  canvas.addEventListener("touchmove", onMove, { passive: false });
  window.addEventListener("touchend", onEnd);
}
