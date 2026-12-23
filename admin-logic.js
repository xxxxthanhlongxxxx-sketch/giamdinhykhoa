const SUB_DOC_TYPES = [
  { key: "tiepnhan", label: "1. Phiếu tiếp nhận" },
  { key: "hoichan", label: "2. Biên bản hội chẩn chuyên môn" },
  { key: "hoidong", label: "3. Biên bản họp hội đồng" },
  { key: "giamdinh", label: "4. Biên bản giám định y khoa" }
];
const GLOBAL_DOCS = [
  { key: "rut", label: "📄 MẪU ĐƠN XIN RÚT HỒ SƠ" },
  { key: "denghi", label: "📄 MẪU PHIẾU ĐỀ NGHỊ" }
];
const ROLE_LABELS = { RECEPTION: "Tiếp đón", CREATOR: "Chuẩn bị biên bản", REVIEWER: "Kiểm tra", ADMIN: "Admin" };

function getDocObj(scope, examIdx, docKey, facility = "CS2") {
  if (scope === 'global') {
    if (!db.globalDocs) db.globalDocs = {};
    if (docKey === 'rut' && !db.globalDocs.rut && (db.rutHoSoHtml || db.rutHoSoDocx)) {
      db.globalDocs.rut = { htmlData: db.rutHoSoHtml || "", docxBase64: db.rutHoSoDocx || "", pageSetup: db.rutHoSoPS || null };
    }
    if (!db.globalDocs[docKey]) db.globalDocs[docKey] = { htmlData: "", docxBase64: "", pageSetup: null };
    return db.globalDocs[docKey];
  } else {
    const ex = db.examTypes[examIdx];
    if (!ex.docsByFacility) ex.docsByFacility = { CS1: {}, CS2: {} };
    if (!ex.docsByFacility[facility]) ex.docsByFacility[facility] = {};
    if (facility === "CS2" && docKey === 'tiepnhan' && !ex.docsByFacility.CS2.tiepnhan && (ex.htmlData || ex.docxBase64)) {
      ex.docsByFacility.CS2.tiepnhan = { htmlData: ex.htmlData || "", docxBase64: ex.docxBase64 || "", pageSetup: ex.pageSetup || null };
    }
    if (!ex.docsByFacility[facility][docKey]) ex.docsByFacility[facility][docKey] = { htmlData: "", docxBase64: "", pageSetup: null };
    return ex.docsByFacility[facility][docKey];
  }
}

async function saveLeaders() {
  db.leaders = { gd: document.getElementById("ld-gd").value.trim(), pgd: document.getElementById("ld-pgd").value.trim() };
  await saveWithModal("Đang lưu Ban Giám đốc...");
}

async function saveUser(onSuccess) {
  const idx = parseInt(document.getElementById('u-edit-idx').value);
  const n = document.getElementById('au-n').value.trim();
  const u = document.getElementById('au-u').value.trim();
  const p = document.getElementById('au-p').value.trim() || "123";
  const r = document.getElementById('au-r').value;
  const fac = document.getElementById('au-fac').value;

  if (!n || !u) return showLoadingError("Vui lòng nhập đủ Họ tên và Tên đăng nhập!");

  if (idx >= 0) {
    const oldUser = db.users[idx];
    oldUser.n = n; oldUser.u = u; oldUser.p = p;
    if (!oldUser.isParent) {
      oldUser.facility = fac;
      if (!Array.isArray(oldUser.roles)) oldUser.roles = [r];
      else if (!oldUser.roles.includes(r)) oldUser.roles[0] = r;
      oldUser.r = oldUser.roles[0];
    }
  } else {
    db.users.push({ n, u, p, r, roles: [r], facility: fac, isParent: false });
  }
  if (await saveWithModal("Đang lưu tài khoản...") && onSuccess) onSuccess();
}

async function addRoleToUser(idx, onSuccess) {
  const newRole = document.getElementById(`add-role-${idx}`).value;
  const u = db.users[idx];
  if (!Array.isArray(u.roles)) u.roles = [u.r];
  if (!u.roles.includes(newRole)) u.roles.push(newRole);
  if (await saveWithModal("Đang thêm bộ phận kiêm nhiệm...") && onSuccess) onSuccess();
}

async function removeRoleFromUser(idx, roleCode, onSuccess) {
  const u = db.users[idx];
  if (!Array.isArray(u.roles) || u.roles.length <= 1) return;
  u.roles = u.roles.filter(r => r !== roleCode);
  u.r = u.roles[0];
  if (await saveWithModal("Đang xóa bộ phận kiêm nhiệm...") && onSuccess) onSuccess();
}

async function changeUserFacility(idx, newFac, onSuccess) {
  db.users[idx].facility = newFac;
  if (await saveWithModal("Đang chuyển cơ sở...") && onSuccess) onSuccess();
}

async function resetPass(i) {
  if (!confirm(`Reset mật khẩu "${db.users[i].n}" về 123?`)) return;
  db.users[i].p = "123";
  await saveWithModal("Đang đặt lại mật khẩu...");
}

async function deleteUser(i, onSuccess) {
  if (!confirm(`Xóa tài khoản "${db.users[i].n}"?`)) return;
  db.users.splice(i, 1);
  if (await saveWithModal("Đang xóa tài khoản...") && onSuccess) onSuccess();
}

async function updateContent(idx, fac) {
  const inp = document.getElementById(`def-${fac}-${idx}`);
  if (inp) db.examTypes[idx].defaultContent = inp.value;
  await saveWithModal("Đang lưu nội dung mặc định...");
}
