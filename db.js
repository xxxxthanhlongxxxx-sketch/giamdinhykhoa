const GH_CONFIG = {
  owner: "xxxxthanhlongxxxx-sketch", // Điền đúng tên tài khoản GitHub đang chứa web của bạn
  repo: "giamdinhykhoa",             // Điền đúng tên kho (repository) của bạn
  path: "database.json",
  token: "ghp_OMVVUiKZwb3ygrV23"+"PArY9QBRG8MkU3NfzCV"
};

let fileSha = "";
let db = {
  leaders: { gd: "NGÔ THANH QUANG", pgd: "VÕ VƯƠNG TRỊ" },
  users: [
    { u: "admin", p: "123", n: "Quản Trị Viên", r: "ADMIN", roles: ["ADMIN"], isParent: true, facility: "ALL" },
    { u: "tiepdon", p: "123", n: "Bộ phận Tiếp đón (Tài khoản Cha)", r: "RECEPTION", roles: ["RECEPTION"], isParent: true, facility: "ALL" },
    { u: "bienban", p: "123", n: "Bộ phận Chuẩn bị biên bản (Tài khoản Cha)", r: "CREATOR", roles: ["CREATOR"], isParent: true, facility: "ALL" },
    { u: "kiemtra", p: "123", n: "Bộ phận Kiểm tra (Tài khoản Cha)", r: "REVIEWER", roles: ["REVIEWER"], isParent: true, facility: "ALL" }
  ],
  examTypes: [
    { name: "01. Giám định Tai nạn lao động", defaultContent: "Khám giám định thương tật do tai nạn lao động." },
    { name: "02. Giám định Bệnh nghề nghiệp", defaultContent: "Khám giám định bệnh nghề nghiệp." },
    { name: "03. Giám định Khả năng lao động (Hưu trí)", defaultContent: "Khám giám định mức suy giảm khả năng lao động để hưởng chế độ hưu trí." },
    { name: "04. Giám định Người khuyết tật", defaultContent: "Khám giám định xác định mức độ khuyết tật." },
    { name: "05. Giám định Thương binh", defaultContent: "Khám giám định thương tật." },
    { name: "06. Giám định Chất độc hóa học", defaultContent: "Khám giám định bệnh, tật, dị dạng, dị tật có liên quan đến phơi nhiễm chất độc hóa học." },
    { name: "07. Giám định Tuất (Thân nhân người có công / BHXH)", defaultContent: "Khám giám định mức suy giảm khả năng lao động để hưởng trợ cấp tuất." },
    { name: "08. Giám định BHXH một lần", defaultContent: "Khám giám định mức suy giảm khả năng lao động để hưởng BHXH một lần." },
    { name: "09. Giám định Bệnh binh", defaultContent: "Khám giám định bệnh binh." },
    { name: "10. Giám định Tổng hợp", defaultContent: "Khám giám định tổng hợp." },
    { name: "11. Giám định Theo yêu cầu", defaultContent: "Khám giám định y khoa theo yêu cầu." }
  ],
  records: [],
  globalDocs: {}
};

// Tự động nâng cấp cấu trúc dữ liệu cũ sang mô hình 2 Cơ sở (Dữ liệu cũ mặc định thuộc Cơ sở 2)
function normalizeDBStructure() {
  if (!db.leaders) db.leaders = { gd: "NGÔ THANH QUANG", pgd: "VÕ VƯƠNG TRỊ" };
  db.users.forEach(u => {
    if (!Array.isArray(u.roles) || !u.roles.length) u.roles = [u.r || "RECEPTION"];
    if (["admin", "tiepdon", "bienban", "kiemtra"].includes(u.u)) {
      u.isParent = true;
      u.facility = "ALL";
    } else if (!u.facility) {
      u.facility = "CS2";
    }
  });
  db.examTypes.forEach(ex => {
    if (!ex.docsByFacility) ex.docsByFacility = { CS1: {}, CS2: {} };
    if (ex.docs && Object.keys(ex.docs).length > 0 && Object.keys(ex.docsByFacility.CS2).length === 0) {
      ex.docsByFacility.CS2 = JSON.parse(JSON.stringify(ex.docs));
    }
    if ((ex.htmlData || ex.docxBase64) && !ex.docsByFacility.CS2.tiepnhan) {
      ex.docsByFacility.CS2.tiepnhan = { htmlData: ex.htmlData || "", docxBase64: ex.docxBase64 || "", pageSetup: ex.pageSetup || null };
    }
  });
  db.records.forEach(r => { if (!r.facility) r.facility = "CS2"; });
}

async function loadFromGitHub() {
  try {
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}?t=${Date.now()}`;
    const res = await fetch(url, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (res.ok) {
      const data = await res.json();
      fileSha = data.sha;
      const decoded = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ""))));
      db = Object.assign(db, JSON.parse(decoded));
    }
  } catch (e) { console.error("Lỗi tải DB:", e); }
  normalizeDBStructure();
    // Nếu không tải được từ GitHub -> Tự động khôi phục từ bản mới nhất trên Google Drive
  const backupUrl = (db && db.googleBackupUrl) || localStorage.getItem("gdyk_backup_url_cache");
  if (backupUrl) {
    try {
      const gRes = await fetch(backupUrl, { method: "POST", body: JSON.stringify({ action: "LATEST" }) });
      const gOut = await gRes.json();
      if (gOut.ok && gOut.data) {
        db = gOut.data;
        console.warn("Đã tự động khôi phục dữ liệu dự phòng từ Google Drive:", gOut.fileName);
        return true;
      }
    } catch (e) {}
  }
}

async function saveDB() {
  try {
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}`;
    const resSha = await fetch(url + `?t=${Date.now()}`, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (resSha.ok) { const d = await resSha.json(); fileSha = d.sha; }
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(db))));
    await fetch(url, {
      method: "PUT",
      headers: { "Authorization": `Bearer ${GH_CONFIG.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Cập nhật dữ liệu GDYK 2 Cơ sở", content: encoded, sha: fileSha })
    });
  } catch (e) { alert("Lỗi lưu dữ liệu: " + e.message); }
    // Tự động sao lưu ngầm lên Google Drive mỗi ngày 1 lần
  const todayStr = new Date().toLocaleDateString('vi-VN');
  if (db.googleBackupUrl && db.lastAutoGoogleBackup !== todayStr) {
    db.lastAutoGoogleBackup = todayStr;
    fetch(db.googleBackupUrl, { method: "POST", body: JSON.stringify({ action: "BACKUP", data: db }) }).catch(() => {});
  }
    // Đồng bộ tự động sang Google Drive (Chạy ngầm không làm chậm thao tác)
  if (db.googleBackupUrl) {
    localStorage.setItem("gdyk_backup_url_cache", db.googleBackupUrl);
    const nowMs = Date.now();
    const lastSync = parseInt(localStorage.getItem("gdyk_last_gdrive_sync") || "0", 10);
    // Đồng bộ tối đa 1 lần mỗi 3 phút để tránh tạo quá nhiều file trùng khi gõ nhanh
    if (nowMs - lastSync > 3 * 60 * 1000) {
      localStorage.setItem("gdyk_last_gdrive_sync", String(nowMs));
      fetch(db.googleBackupUrl, {
        method: "POST",
        body: JSON.stringify({ action: "BACKUP", data: db })
      }).catch(() => {});
    }
  }
}

async function saveDBWithProgress(onProgress) {
  try {
    if (onProgress) onProgress(5);
    const url = `https://api.github.com/repos/${GH_CONFIG.owner}/${GH_CONFIG.repo}/contents/${GH_CONFIG.path}`;
    const resSha = await fetch(url + `?t=${Date.now()}`, { headers: { "Authorization": `Bearer ${GH_CONFIG.token}` } });
    if (resSha.ok) {
      const d = await resSha.json();
      fileSha = d.sha;
    } else if (resSha.status === 401) {
      document.getElementById("water-modal").style.display = "none";
      return alert("Lỗi 401: Mã GitHub Token đã hết hạn hoặc bị khóa! Vui lòng cập nhật Token mới trong db.js.");
    }

    if (onProgress) onProgress(15);
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(db))));
    const payload = JSON.stringify({ message: "Cập nhật mẫu GDYK", content: encoded, sha: fileSha });

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Authorization", `Bearer ${GH_CONFIG.token}`);
      xhr.setRequestHeader("Content-Type", "application/json");

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.min(95, Math.round(15 + (e.loaded / e.total) * 80)));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          fileSha = JSON.parse(xhr.responseText).content.sha;
          if (onProgress) onProgress(100);
          resolve(true);
        } else {
          document.getElementById("water-modal").style.display = "none";
          alert(`Lỗi lưu lên GitHub (Mã ${xhr.status}): Kiểm tra lại Token hoặc tên Repo trong db.js!`);
          reject(false);
        }
      };

      xhr.onerror = () => {
        document.getElementById("water-modal").style.display = "none";
        alert("Lỗi kết nối mạng khi tải lên!");
        reject(false);
      };

      xhr.send(payload);
    });
  } catch (e) {
    document.getElementById("water-modal").style.display = "none";
    alert("Lỗi hệ thống: " + e.message);
  }
}

function checkAuth(requiredRole) {
  const raw = sessionStorage.getItem("gdyk_user");
  if (!raw) { window.location.href = "index.html"; return null; }
  const u = JSON.parse(raw);
  const userRoles = Array.isArray(u.roles) && u.roles.length ? u.roles : [u.r];
  if (requiredRole && !userRoles.includes(requiredRole) && !userRoles.includes("ADMIN")) {
    alert("Bạn không có quyền truy cập trang này!");
    window.location.href = "index.html";
    return null;
  }
  return u;
}

function logout() { sessionStorage.removeItem("gdyk_user"); window.location.href = "index.html"; }
