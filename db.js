const GH_CONFIG = {
  owner: "xxxxthanhlongxxxx-sketch",
  repo: "gdyk-data",
  path: "database.json",
  token: "ghp_OMVVUiKZwb3ygrV23"+"PArY9QBRG8MkU3NfzCV"
};

const DEFAULT_TPL = {
  tiepDon: "PHIẾU TIẾP ĐÓN & HẸN TRẢ KẾT QUẢ\n- Họ tên: ...\n- Giấy tờ cần mang theo: ...",
  hoiChan: "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n---\nBIÊN BẢN HỘI CHẨN CHUYÊN MÔN\n1. Thành phần:...\n2. Tóm tắt bệnh án:...\n3. Kết luận:...",
  hoiDong: "BIÊN BẢN HỌP HỘI ĐỒNG GIÁM ĐỊNH Y KHOA\n1. Chủ tịch Hội đồng:...\n2. Các ủy viên:...\n3. Biểu quyết:...",
  giamDinh: "BIÊN BẢN GIÁM ĐỊNH Y KHOA\n1. Họ tên:...\n2. Tình trạng bệnh lý:...\n3. Tỷ lệ tổn thương cơ thể: ...%"
};

let db = {
  users: [
    { u: "admin", p: "123", r: "ADMIN", n: "Quản trị viên" },
    { u: "tiepnhan", p: "123", r: "RECEPTION", n: "Cán bộ Đón tiếp" },
    { u: "bienban", p: "123", r: "CREATOR", n: "Tạo biên bản" },
    { u: "kiemtra", p: "123", r: "REVIEWER", n: "Cán bộ Kiểm tra" }
  ],
  examTypes: [
    { name: "01. Giám định Tai nạn lao động", code: "PH-TNLĐ", days: 10, note: "Biên bản điều tra TNLĐ & Giấy ra viện.", ...DEFAULT_TPL },
    { name: "02. Giám định Bệnh nghề nghiệp", code: "PH-BNN", days: 15, note: "Hồ sơ vệ sinh lao động & Phiếu khám BNN.", ...DEFAULT_TPL },
    { name: "03. Giám định Khả năng lao động", code: "PH-KHLĐ", days: 7, note: "Giấy giới thiệu BHXH & Hồ sơ bệnh án.", ...DEFAULT_TPL },
    { name: "04. Giám định Người khuyết tật", code: "PH-NKT", days: 7, note: "Giấy giới thiệu UBND xã/phường & CCCD.", ...DEFAULT_TPL },
    { name: "05. Giám định Thương binh", code: "PH-TB", days: 15, note: "Giấy chứng nhận bị thương & Hồ sơ NCC.", ...DEFAULT_TPL },
    { name: "06. Giám định Chất độc hóa học", code: "PH-CĐHH", days: 15, note: "Giấy tờ chứng minh tham gia kháng chiến.", ...DEFAULT_TPL },
    { name: "07. Giám định Tuất", code: "PH-TUẤT", days: 7, note: "Giấy giới thiệu BHXH & Hồ sơ bệnh lý.", ...DEFAULT_TPL },
    { name: "08. Giám định BHXH một lần", code: "PH-BHXH1L", days: 5, note: "Tóm tắt hồ sơ bệnh án hoặc Giấy ra viện.", ...DEFAULT_TPL },
    { name: "09. Giám định Bệnh binh", code: "PH-BB", days: 15, note: "Hồ sơ bệnh binh & Giấy giới thiệu Sở LĐTBXH.", ...DEFAULT_TPL },
    { name: "10. Giám định Tổng hợp", code: "PH-TH", days: 15, note: "Toàn bộ hồ sơ giám định các lần trước.", ...DEFAULT_TPL },
    { name: "11. Giám định Theo yêu cầu", code: "PH-YC", days: 7, note: "Đơn đề nghị giám định & CCCD bản gốc.", ...DEFAULT_TPL }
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
    const decoded = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ""))));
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
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(db, null, 2))));
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Authorization": `Bearer ${GH_CONFIG.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Cập nhật dữ liệu", content: encoded, sha: fileSha })
    });
    if (res.ok) { const r = await res.json(); fileSha = r.content.sha; }
  } catch (e) { alert("Lỗi kết nối mạng khi lưu dữ liệu!"); }
}

function checkAuth(requiredRole) {
  const user = JSON.parse(sessionStorage.getItem("gdyk_user"));
  if (!user || user.r !== requiredRole) {
    window.location.href = "index.html";
    return null;
  }
  return user;
}

function logout() {
  sessionStorage.removeItem("gdyk_user");
  window.location.href = "index.html";
}
