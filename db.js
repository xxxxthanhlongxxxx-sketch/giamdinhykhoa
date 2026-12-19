const GH_CONFIG = {
  owner: "xxxxthanhlongxxxx-sketch",
  repo: "gdyk-data",
  path: "database.json",
  token: "ghp_OMVVUiKZwb3ygrV23"+"PArY9QBRG8MkU3NfzCV"
};

let db = {
  users: [
    { u: "admin", p: "123", r: "ADMIN", n: "Quản trị viên" },
    { u: "tiepnhan", p: "123", r: "RECEPTION", n: "Người tiếp nhận" },
    { u: "bienban", p: "123", r: "CREATOR", n: "Tạo biên bản" },
    { u: "kiemtra", p: "123", r: "REVIEWER", n: "Cán bộ Kiểm tra" }
  ],
  examTypes: [
    { name: "01. Giám định Tai nạn lao động", defaultContent: "Khám giám định thương tật do tai nạn lao động.", docxBase64: "" },
    { name: "02. Giám định Bệnh nghề nghiệp", defaultContent: "Khám giám định bệnh nghề nghiệp.", docxBase64: "" },
    { name: "03. Giám định Khả năng lao động (Hưu trí)", defaultContent: "Khám giám định để thực hiện chế độ hưu trí.", docxBase64: "" },
    { name: "04. Giám định Người khuyết tật", defaultContent: "Khám giám định đối với trường hợp Hội đồng xác định mức độ khuyết tật không đưa ra được kết luận về mức độ khuyết tật.", docxBase64: "" },
    { name: "05. Giám định Thương binh", defaultContent: "Khám giám định thương binh.", docxBase64: "" },
    { name: "06. Giám định Chất độc hóa học", defaultContent: "Khám giám định chất độc hóa học.", docxBase64: "" },
    { name: "07. Giám định Tuất", defaultContent: "Khám giám định để thực hiện chế độ tử tuất.", docxBase64: "" },
    { name: "08. Giám định BHXH một lần", defaultContent: "Khám giám định để thực hiện chế độ BHXH 1 lần.", docxBase64: "" },
    { name: "09. Giám định Bệnh binh", defaultContent: "Khám giám định bệnh binh.", docxBase64: "" },
    { name: "10. Giám định Tổng hợp", defaultContent: "Khám giám định tổng hợp.", docxBase64: "" },
    { name: "11. Giám định Theo yêu cầu", defaultContent: "Khám giám định theo yêu cầu (cá nhân).", docxBase64: "" }
  ],
  records: []
};

let fileSha = "";

async function loadFromGitHub() {
  try {
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}?t=${Date.now()}`;
    const res = await fetch(url, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (!res.ok) return;
    const data = await res.json();
    fileSha = data.sha;
    // Dùng Git Blob API để tải file JSON lớn (khi chứa file Word) không bị giới hạn 1MB
    const blobRes = await fetch(data.git_url, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    const blobData = await blobRes.json();
    const decoded = decodeURIComponent(escape(atob(blobData.content.replace(/\n/g, ""))));
    const parsed = JSON.parse(decoded);
    if (parsed && parsed.users) db = parsed;
    else await saveDB();
  } catch (e) { console.error(e); }
}

async function saveDB() {
  try {
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}`;
    const resSha = await fetch(url + `?t=${Date.now()}`, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (resSha.ok) { const d = await resSha.json(); fileSha = d.sha; }
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(db))));
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Authorization": `Bearer ${GH_CONFIG.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Cập nhật dữ liệu & mẫu Word", content: encoded, sha: fileSha })
    });
    if (res.ok) { const r = await res.json(); fileSha = r.content.sha; }
  } catch (e) { alert("Lỗi kết nối mạng khi lưu dữ liệu!"); }
}

function checkAuth(requiredRole) {
  const user = JSON.parse(sessionStorage.getItem("gdyk_user"));
  if (!user || user.r !== requiredRole) { window.location.href = "index.html"; return null; }
  return user;
}

function logout() {
  sessionStorage.removeItem("gdyk_user");
  window.top.location.href = "index.html";
}
async function saveDBWithProgress(onProgress) {
  try {
    if (onProgress) onProgress(5, "Đang đồng bộ phiên bản dữ liệu...");
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}`;
    const resSha = await fetch(url + `?t=${Date.now()}`, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (resSha.ok) { const d = await resSha.json(); fileSha = d.sha; }

    if (onProgress) onProgress(15, "Đang đóng gói file Word...");
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(db))));
    const payload = JSON.stringify({ message: "Cập nhật mẫu Word GDYK", content: encoded, sha: fileSha });

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Authorization", `Bearer ${GH_CONFIG.token}`);
      xhr.setRequestHeader("Content-Type", "application/json");

      // Cập nhật tỷ lệ % trực tiếp trong quá trình đẩy dữ liệu lên GitHub
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          const pct = Math.min(95, Math.round(15 + (e.loaded / e.total) * 80));
          onProgress(pct, "Đang tải lên máy chủ GitHub...");
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const r = JSON.parse(xhr.responseText);
          fileSha = r.content.sha;
          if (onProgress) onProgress(100, "✅ Đã hoàn thành!");
          resolve(true);
        } else {
          alert("Lỗi lưu dữ liệu lên GitHub!");
          reject(false);
        }
      };

      xhr.onerror = () => {
        alert("Lỗi kết nối mạng khi tải lên!");
        reject(false);
      };

      xhr.send(payload);
    });
  } catch (e) {
    alert("Lỗi hệ thống: " + e.message);
  }
}

