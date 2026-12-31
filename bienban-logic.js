const BB_EXAM_GROUPS = [
  { id: "tnld", label: "Tai nạn lao động", iconHtml: `<img src="icon-tnld.png" alt="TNLĐ">`, matches: ["01."] },
  { id: "bhxh", label: "Hưu trí - BHXH 1 lần", iconHtml: `<img src="icon-bhxh.png" alt="BHXH">`, matches: ["03.", "08."] },
  { id: "bnn", label: "Bệnh nghề nghiệp", iconHtml: `<img src="icon-bnn.png" alt="BNN">`, matches: ["02."] },
  { id: "cdhh", label: "Chất độc hóa học - Chính sách", iconHtml: `<img src="icon-cdhh.png" alt="CĐHH">`, matches: ["06.", "05.", "09.", "07."] },
  { id: "nkt", label: "Người khuyết tật", iconHtml: `<img src="icon-nkt.png" alt="NKT">`, matches: ["04."] },
  { id: "yc", label: "Theo yêu cầu - Tổng hợp", iconHtml: `<img src="icon-yc.png" alt="Theo YC">`, matches: ["11.", "10."] }
];

let selectedRecordIdx = -1;
let activeMinuteTab = "hoichan";

function numToVietnameseDigits(rawStr) {
  const clean = String(rawStr || "").replace(/%/g, "").trim();
  if (!clean) return "";
  const map = { "0": "Không", "1": "Một", "2": "Hai", "3": "Ba", "4": "Bốn", "5": "Năm", "6": "Sáu", "7": "Bảy", "8": "Tám", "9": "Chín" };
  const words = clean.split("").map(ch => map[ch] !== undefined ? map[ch] : ch);
  if (words.length > 0) {
    words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
    for (let i = 1; i < words.length; i++) words[i] = words[i].toLowerCase();
  }
  return `${clean}% (${words.join(" ")} phần trăm)`;
}

function splitDateDDMMYYYY(str) {
  const m = String(str || "").trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  return m ? { d: m[1].padStart(2, '0'), m: m[2].padStart(2, '0'), y: m[3] } : { d: "...", m: "...", y: "..." };
}

function splitTimeHHhMM(timeStr) {
  const m = String(timeStr || "").trim().match(/^(\d{1,2})\s*[hH:]\s*(\d{1,2})$/);
  return m ? { gio: m[1], phut: m[2].padStart(2, '0') } : { gio: "10", phut: "30" };
}

function getMinuteTemplateDoc(rec, docKey) {
  if (!rec) return {};
  const fac = rec.facility || currentFacility || "CS2";
  const ex = db.examTypes.find(e => e.name === rec.type);
  if (ex && ex.docsByFacility && ex.docsByFacility[fac] && ex.docsByFacility[fac][docKey]) {
    return ex.docsByFacility[fac][docKey];
  }
  return {};
}

function buildCleanDocxMinute(base64Str, dataObj) {
  const zip = new PizZip(base64Str, { base64: true });
  ["word/document.xml", "word/header1.xml", "word/footer1.xml"].forEach(f => {
    if (zip.files[f]) {
      let xml = zip.files[f].asText().replace(/\{[^{}]*\}/g, m => m.replace(/<[^>]+>/g, ""));
      zip.file(f, xml);
    }
  });
  const doc = new window.docxtemplater(zip, { paragraphLoop: true, linebreaks: true, nullGetter: () => "" });
  doc.render(dataObj);
  return doc;
}
function getMinuteFormData(isPreview = false) {
  const rec = selectedRecordIdx >= 0 ? db.records[selectedRecordIdx] : null;
  const info = (rec && rec.info) ? rec.info : {};
  const ph = (v) => isPreview ? (v || "...") : v;

  const dHoiDong = splitDateDDMMYYYY(document.getElementById("bb-ngayhop")?.value);
  const dHoiChan = splitDateDDMMYYYY(document.getElementById("bb-ngayhc")?.value);
  const endTime = splitTimeHHhMM(document.getElementById("bb-tgketthuc")?.value);
  const rawTiLe = document.getElementById("bb-tile")?.value || "";
  const formattedTiLe = rawTiLe ? numToVietnameseDigits(rawTiLe) : (isPreview ? "..." : "");
  const mucDoNKT = ph(document.getElementById("bb-mucdo")?.value);

  return {
    ma_so: rec ? rec.id : "...",
    danh_xung: rec ? (rec.danhXung || info.danh_xung || "Ông:") : "Ông:",
    ho_ten: ph((document.getElementById("bb-hoten")?.value || "").toLocaleUpperCase('vi-VN')),
    ngay_sinh: ph(document.getElementById("bb-ngaysinh")?.value),
    dia_chi_tr: ph(document.getElementById("bb-diachitr")?.value),
    dia_chi: ph(document.getElementById("bb-diachi")?.value),
    cccd: ph(document.getElementById("bb-cccd")?.value),
    ngay_cap: ph(document.getElementById("bb-ngaycap")?.value),
    noi_cap: ph(document.getElementById("bb-noicap")?.value),
    so_bhxh: ph(document.getElementById("bb-bhxh")?.value),
    de_nghi: ph(document.getElementById("bb-denghi")?.value),
    giay_gioi_thieu: ph(document.getElementById("bb-giaygt")?.value),
    noi_gioi_thieu: ph(document.getElementById("bb-giaygt")?.value),
    dia_chi_kham: info.dia_chi_kham || "Số 01 đường 21/8 phường Phan Rang, tỉnh Khánh Hòa",
    noi_dung_can_gdyk: ph(document.getElementById("bb-noidung")?.value),
    tien_su: ph(document.getElementById("bb-tiensu")?.value),
    ket_qua_kham_hien_tai: ph(document.getElementById("bb-ketqua")?.value),
    ket_luan: ph(document.getElementById("bb-ketluannho")?.value),
    duoc_xac_dinh: ph(document.getElementById("bb-xacdinh")?.value),
    muc_do_khuyet_tat: mucDoNKT,
    ti_le: (rec && rec.type.startsWith("04.")) ? mucDoNKT : formattedTiLe,
    ngayd: dHoiDong.d, thangd: dHoiDong.m, namd: dHoiDong.y,
    ngayc: dHoiChan.d, thangc: dHoiChan.m, namc: dHoiChan.y,
    gio: endTime.gio, phut: endTime.phut
  };
}

function getVisibleRecordsForCreator() {
  const myUsername = JSON.parse(sessionStorage.getItem("gdyk_user") || "{}").u;
  return db.records.map((r, idx) => ({ r, idx })).filter(({ r }) => {
    const sameFac = (r.facility || "CS2") === currentFacility;
    const notWithdrawn = r.kyNopKetQua !== "Rút hồ sơ";
    const availableForMe = !r.claimedBy || r.claimedBy === myUsername;
    const isLockedInReview = r.status === "Chờ kiểm tra"; // Khóa khi đang ở bộ phận Kiểm tra
    return sameFac && notWithdrawn && availableForMe && !isLockedInReview;
  });
}

async function claimRecordForMe(idx, onDone) {
  const u = JSON.parse(sessionStorage.getItem("gdyk_user") || "{}");
  const r = db.records[idx];
  if (!r) return;
  if (r.claimedBy && r.claimedBy !== u.u) {
    return showLoadingError(`Hồ sơ này vừa được ${r.claimedByName || r.claimedBy} nhận xử lý!`);
  }
  r.claimedBy = u.u;
  r.claimedByName = cleanUserName;
  r.status = "Đang lập biên bản";
  if (await saveWithModal(`Đang nhận hồ sơ [${r.id}] ${r.name}...`)) {
    selectedRecordIdx = idx;
    if (onDone) onDone(idx);
  }
}

async function releaseRecordClaim(idx, onDone) {
  const r = db.records[idx];
  if (!r || !confirm(`Trả lại hồ sơ "${r.name}" về danh sách chung để người khác nhận?`)) return;
  delete r.claimedBy;
  delete r.claimedByName;
  r.status = "Chờ lập biên bản";
  if (await saveWithModal("Đang trả lại hồ sơ...")) {
    if (selectedRecordIdx === idx) selectedRecordIdx = -1;
    if (onDone) onDone();
  }
}

function populateMinuteFormFromRecord(idx) {
  selectedRecordIdx = idx;
  const r = db.records[idx];
  if (!r) return;
  const info = r.info || {};
  const saved = r.minutesData || {};

  document.getElementById("bb-hoten").value = (saved.ho_ten || r.name || "").toLocaleUpperCase('vi-VN');
  document.getElementById("bb-ngaysinh").value = saved.ngay_sinh || r.ngaySinh || info.ngay_sinh || "";
  document.getElementById("bb-diachitr").value = saved.dia_chi_tr || r.diaChi || info.dia_chi || "";
  document.getElementById("bb-diachi").value = saved.dia_chi || r.diaChi || info.dia_chi || "";
  document.getElementById("bb-cccd").value = saved.cccd || "";
  document.getElementById("bb-ngaycap").value = saved.ngay_cap || "";
  document.getElementById("bb-noicap").value = saved.noi_cap || "";
  document.getElementById("bb-bhxh").value = saved.so_bhxh || "Nếu có";
  document.getElementById("bb-denghi").value = saved.de_nghi || r.noiGioiThieu || info.noi_gioi_thieu || "";
  document.getElementById("bb-giaygt").value = saved.giay_gioi_thieu || "ngày ... tháng ... năm ...";
  document.getElementById("bb-ngayhop").value = saved.ngay_hop || "";
  document.getElementById("bb-ngayhc").value = saved.ngay_hc || "";
  document.getElementById("bb-noidung").value = saved.noi_dung_can_gdyk || info.noi_dung || "";
  if (document.getElementById("bb-tiensu")) document.getElementById("bb-tiensu").value = saved.tien_su || "";
  document.getElementById("bb-ketqua").value = saved.ket_qua_kham_hien_tai || "";
  if (document.getElementById("bb-ketluannho")) document.getElementById("bb-ketluannho").value = saved.ket_luan || "";

  // Câu mặc định theo từng loại hình giám định
  let defaultXacDinh = "";
  if (r.type.startsWith("01.")) defaultXacDinh = "Suy giảm khả năng lao động do tai nạn lao động";
  else if (r.type.startsWith("03.")) defaultXacDinh = "Suy giảm khả năng lao động";

  document.getElementById("bb-xacdinh").value = saved.duoc_xac_dinh || defaultXacDinh;
  document.getElementById("bb-tile").value = saved.raw_ti_le || "";
  if (document.getElementById("bb-mucdo")) document.getElementById("bb-mucdo").value = saved.muc_do_khuyet_tat || "";
  if (document.getElementById("bb-tgketthuc")) document.getElementById("bb-tgketthuc").value = saved.tg_ket_thuc || "10h30";

    // Tự động ẩn/hiện các mục Tiền sử, Kết luận, Tỷ lệ, Mức độ khuyết tật theo loại hình
  const hasTienSu = ["01.", "04.", "08.", "11."].some(p => r.type.startsWith(p));
  const isNKT = r.type.startsWith("04.");
  const isTheoYC = r.type.startsWith("11.");

  if (document.getElementById("box-bb-tiensu")) document.getElementById("box-bb-tiensu").style.display = hasTienSu ? "block" : "none";
  // Phần Kết luận luôn hiển thị cho tất cả các loại hình (bao gồm TNLĐ, NKT, Theo yêu cầu...)
  if (document.getElementById("box-bb-ketluan")) document.getElementById("box-bb-ketluan").style.display = "block";
  // Theo yêu cầu không cần ô "Được xác định", chỉ nhập Tỷ lệ TTCT
  if (document.getElementById("box-bb-xacdinh")) document.getElementById("box-bb-xacdinh").style.display = isTheoYC ? "none" : "block";
  // Người khuyết tật dùng Mức độ khuyết tật thay cho Tỷ lệ TTCT
  if (document.getElementById("box-bb-tile")) document.getElementById("box-bb-tile").style.display = isNKT ? "none" : "block";
  if (document.getElementById("box-bb-mucdo")) document.getElementById("box-bb-mucdo").style.display = isNKT ? "block" : "none";
  const hasKetLuanNho = ["01.", "04."].some(p => r.type.startsWith(p));
  if (document.getElementById("box-bb-ketluannho")) document.getElementById("box-bb-ketluannho").style.display = hasKetLuanNho ? "block" : "none";
}

async function saveMinuteRecordCommon(onAfterSave) {
  if (selectedRecordIdx < 0) return showLoadingError("Vui lòng chọn một hồ sơ trước khi chuyển kiểm tra!");
  const r = db.records[selectedRecordIdx];
  const d = getMinuteFormData(false);

  r.minutesData = {
    ...d,
    ngay_hop: document.getElementById("bb-ngayhop")?.value || "",
    ngay_hc: document.getElementById("bb-ngayhc")?.value || "",
    raw_ti_le: document.getElementById("bb-tile")?.value || "",
    tg_ket_thuc: document.getElementById("bb-tgketthuc")?.value || "10h30"
  };
  r.status = "Chờ kiểm tra";
  r.minuteUpdatedBy = cleanUserName;

  if (await saveWithModal(`Đang chuyển kiểm tra hồ sơ ${r.name}...`)) {
    if (onAfterSave) onAfterSave();
  }
}
// Tự động ghi nhớ phần chỉnh sửa trực tiếp trên từng loại biên bản (hoichan / hoidong / giamdinh)
function saveCurrentMinuteCustomHtml(htmlStr) {
  if (selectedRecordIdx < 0) return;
  const r = db.records[selectedRecordIdx];
  if (!r.customMinutesHtml) r.customMinutesHtml = {};
  r.customMinutesHtml[activeMinuteTab] = htmlStr;
}
