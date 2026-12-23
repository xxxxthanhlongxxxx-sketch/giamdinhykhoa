(function initLoadingModal() {
  const style = document.createElement("style");
  style.innerHTML = `
    #water-modal { display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:99999; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(4px); }
    .wm-box { width:100%; max-width:340px; background:#f2f5f8; border-radius:24px; padding:26px 20px; text-align:center; box-shadow:0 18px 40px rgba(0,0,0,0.35); }
    .water-circle { position:relative; width:136px; height:136px; margin:0 auto; border-radius:50%; border:4px solid #0284c7; background:#e0f2fe; overflow:hidden; transition:0.3s; }
    .water-circle.is-error { border-color:#dc2626 !important; background:#fee2e2 !important; }
    .water-wave { position:absolute; left:-50%; width:200%; height:200%; top:100%; background:linear-gradient(180deg, #38bdf8 0%, #0284c7 100%); border-radius:42%; animation:spinWave 3.5s linear infinite; transition:top 0.35s ease-out; }
    @keyframes spinWave { 0% { transform:rotate(0deg); } 100% { transform:rotate(360deg); } }
    .water-pct { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:28px; font-weight:800; color:#0f172a; z-index:2; text-shadow:0 0 8px rgba(255,255,255,0.9); }
    .water-circle.is-error .water-pct { font-size:48px; color:#dc2626 !important; text-shadow:none; }
  `;
  document.head.appendChild(style);

  const div = document.createElement("div");
  div.id = "water-modal";
  div.innerHTML = `
    <div class="wm-box">
      <div class="water-circle" id="wm-circle">
        <div class="water-wave" id="water-wave-fill"></div>
        <div class="water-pct" id="water-pct-text">0%</div>
      </div>
      <h3 id="water-status-label" style="margin:16px 0 4px; font-size:17px; color:#0284c7;">Đang xử lý...</h3>
      <p id="water-hint-label" style="margin:0; font-size:12.5px; color:#64748b;">Vui lòng chờ trong giây lát</p>
    </div>`;
  div.onclick = () => { if (window._wmCanClose) div.style.display = "none"; };
  document.body.appendChild(div);
})();

window._wmCanClose = false;
let _wmTimer = null;

function showLoadingProgress(pct, msg = "Đang đồng bộ lên hệ thống...") {
  clearTimeout(_wmTimer);
  const modal = document.getElementById("water-modal");
  const circle = document.getElementById("wm-circle");
  const wave = document.getElementById("water-wave-fill");
  const txt = document.getElementById("water-pct-text");
  const label = document.getElementById("water-status-label");
  const hint = document.getElementById("water-hint-label");

  modal.style.display = "flex";
  circle.classList.remove("is-error");
  wave.style.display = "block";
  wave.style.top = (100 - pct * 1.05) + "%";
  txt.innerText = pct + "%";

  if (pct >= 100) {
    window._wmCanClose = true;
    txt.style.color = "#ffffff";
    txt.style.textShadow = "0 1px 4px rgba(0,0,0,0.4)";
    label.innerText = "Đã xong";
    label.style.color = "#15803d";
    hint.innerText = "Tự động đóng sau 2 giây...";
    _wmTimer = setTimeout(() => { modal.style.display = "none"; }, 2000);
  } else {
    window._wmCanClose = false;
    txt.style.color = "#0f172a";
    label.innerText = msg;
    label.style.color = "#0284c7";
    hint.innerText = "Đang kết nối máy chủ GitHub...";
  }
}

function showLoadingError(errMsg) {
  clearTimeout(_wmTimer);
  window._wmCanClose = true;
  const modal = document.getElementById("water-modal");
  const circle = document.getElementById("wm-circle");
  const wave = document.getElementById("water-wave-fill");
  const txt = document.getElementById("water-pct-text");
  const label = document.getElementById("water-status-label");
  const hint = document.getElementById("water-hint-label");

  modal.style.display = "flex";
  circle.classList.add("is-error");
  wave.style.display = "none";
  txt.innerText = "✕";
  label.innerText = "Không lưu được!";
  label.style.color = "#dc2626";
  hint.innerText = errMsg || "Lỗi kết nối mạng hoặc Token GitHub (Nhấp màn hình để đóng)";
}

async function saveWithModal(actionMsg = "Đang lưu dữ liệu...") {
  showLoadingProgress(10, actionMsg);
  try {
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}`;
    const resSha = await fetch(url + `?t=${Date.now()}`, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (resSha.ok) { fileSha = (await resSha.json()).sha; }
    else if (resSha.status === 401) { showLoadingError("Lỗi 401: GitHub Token đã hết hạn hoặc bị khóa!"); return false; }

    showLoadingProgress(30, actionMsg);
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(db))));
    const payload = JSON.stringify({ message: actionMsg, content: encoded, sha: fileSha });

    return await new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Authorization", `Bearer ${GH_CONFIG.token}`);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) showLoadingProgress(Math.min(95, Math.round(30 + (e.loaded / e.total) * 65)), actionMsg);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          fileSha = JSON.parse(xhr.responseText).content.sha;
          showLoadingProgress(100);
          resolve(true);
        } else {
          showLoadingError(`Lỗi máy chủ GitHub (Mã ${xhr.status})`);
          resolve(false);
        }
      };
      xhr.onerror = () => { showLoadingError("Mất kết nối mạng Internet!"); resolve(false); };
      xhr.send(payload);
    });
  } catch (e) {
    showLoadingError("Lỗi hệ thống: " + e.message);
    return false;
  }
}
