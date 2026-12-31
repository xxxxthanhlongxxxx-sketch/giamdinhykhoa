const KT_EXAM_GROUPS = [
  { id: "tnld", label: "Tai nạn lao động", iconHtml: `<img src="icon-tnld.png" alt="TNLĐ">`, matches: ["01."] },
  { id: "bhxh", label: "Hưu trí - BHXH 1 lần", iconHtml: `<img src="icon-bhxh.png" alt="BHXH">`, matches: ["03.", "08."] },
  { id: "bnn", label: "Bệnh nghề nghiệp", iconHtml: `<img src="icon-bnn.png" alt="BNN">`, matches: ["02."] },
  { id: "cdhh", label: "Chất độc hóa học - Chính sách", iconHtml: `<img src="icon-cdhh.png" alt="CĐHH">`, matches: ["06.", "05.", "09.", "07."] },
  { id: "nkt", label: "Người khuyết tật", iconHtml: `<img src="icon-nkt.png" alt="NKT">`, matches: ["04."] },
  { id: "yc", label: "Theo yêu cầu - Tổng hợp", iconHtml: `<img src="icon-yc.png" alt="Theo YC">`, matches: ["11.", "10."] }
];

let ktSelectedIdx = -1;
let ktActiveDocTab = "hoichan"; // "hoichan" | "hoidong" | "giamdinh"

function ktNumToWords(rawStr) {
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

function ktSplitDate(str) {
  const m = String(str || "").trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  return m ? { d: m[1].padStart(2, '0'), m: m[2].padStart(2, '0'), y: m[3] } : { d: "...", m: "...", y: "..." };
}

function ktSplitTime(timeStr) {
  const m = String(timeStr || "").trim().match(/^(\d{1,2})\s*[hH:]\s*(\d{1,2})$/);
  return m ? { gio: m[1], phut: m[2].padStart(2, '0') } : { gio: "10", phut: "30" };
}

function getReviewRecordsList() {
  return db.records.map((r, idx) => ({ r, idx })).filter(({ r }) => {
    const sameFac = (r.facility || "CS2") === currentFacility;
    const notWithdrawn = r.kyNopKetQua !== "Rút hồ sơ";
    return sameFac && notWithdrawn && r.status === "Chờ kiểm tra";
  });
}

function getKTTemplateDoc(rec, docKey) {
  if (!rec) return {};
  const fac = rec.facility || currentFacility || "CS2";
  const ex = db.examTypes.find(e => e.name === rec.type);
  if (ex && ex.docsByFacility && ex.docsByFacility[fac] && ex.docsByFacility[fac][docKey]) {
    return ex.docsByFacility[fac][docKey];
  }
  return {};
}

function getKTFormData() {
  const rec = ktSelectedIdx >= 0 ? db.records[ktSelectedIdx] : null;
  const info = (rec && rec.info) ? rec.info : {};
  const dHD = ktSplitDate(document.getElementById("kt-ngayhop")?.value);
  const dHC = ktSplitDate(document.getElementById("kt-ngayhc")?.value);
  const endT = ktSplitTime(document.getElementById("kt-tgketthuc")?.value);
  const rawTL = document.getElementById("kt-tile")?.value || "";
  const fmtTL = rawTL ? ktNumToWords(rawTL) : "";
  const mucDo = document.getElementById("kt-mucdo")?.value || "";

  return {
    ma_so: rec ? rec.id : "",
    danh_xung: rec ? (rec.danhXung || info.danh_xung || "Ông:") : "Ông:",
    ho_ten: (document.getElementById("kt-hoten")?.value || "").toLocaleUpperCase('vi-VN'),
    ngay_sinh: document.getElementById("kt-ngaysinh")?.value || "",
    dia_chi_tr: document.getElementById("kt-diachitr")?.value || "",
    dia_chi: document.getElementById("kt-diachi")?.value || "",
    cccd: document.getElementById("kt-cccd")?.value || "",
    ngay_cap: document.getElementById("kt-ngaycap")?.value || "",
    noi_cap: document.getElementById("kt-noicap")?.value || "",
    so_bhxh: document.getElementById("kt-bhxh")?.value || "",
    de_nghi: document.getElementById("kt-denghi")?.value || "",
    giay_gioi_thieu: document.getElementById("kt-giaygt")?.value || "",
    noi_gioi_thieu: document.getElementById("kt-giaygt")?.value || "",
    dia_chi_kham: info.dia_chi_kham || "Số 01 đường 21/8 phường Phan Rang, tỉnh Khánh Hòa",
    noi_dung_can_gdyk: document.getElementById("kt-noidung")?.value || "",
    tien_su: document.getElementById("kt-tiensu")?.value || "",
    ket_qua_kham_hien_tai: document.getElementById("kt-ketqua")?.value || "",
    ket_luan: document.getElementById("kt-ketluannho")?.value || "",
    duoc_xac_dinh: document.getElementById("kt-xacdinh")?.value || "",
    muc_do_khuyet_tat: mucDo,
    ti_le: (rec && rec.type.startsWith("04.")) ? mucDo : fmtTL,
    ngayd: dHD.d, thangd: dHD.m, namd: dHD.y,
    ngayc: dHC.d, thangc: dHC.m, namc: dHC.y,
    gio: endT.gio, phut: endT.phut
  };
}

function buildCleanDocxKT(base64Str, dataObj) {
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

async function finishReviewAndReturn(onDone) {
  if (ktSelectedIdx < 0) return showLoadingError("Chưa chọn hồ sơ!");
  const r = db.records[ktSelectedIdx];
  const d = getKTFormData();

  // Lưu lại toàn bộ chỉnh sửa của bộ phận Kiểm tra
  r.minutesData = {
    ...d,
    ngay_hop: document.getElementById("kt-ngayhop")?.value || "",
    ngay_hc: document.getElementById("kt-ngayhc")?.value || "",
    raw_ti_le: document.getElementById("kt-tile")?.value || "",
    tg_ket_thuc: document.getElementById("kt-tgketthuc")?.value || "10h30"
  };

  // Nếu đang mở TinyMCE xem trước và có sửa trực tiếp thì lưu luôn vào bản HTML của biên bản đó
  if (typeof tinymce !== "undefined" && tinymce.get("kt-tinymce-area")) {
    if (!r.customMinutesHtml) r.customMinutesHtml = {};
    r.customMinutesHtml[ktActiveDocTab] = tinymce.get("kt-tinymce-area").getContent();
  }

  r.reviewNote = document.getElementById("kt-note")?.value || "";
  r.status = "Đã kiểm tra xong";
  r.reviewedBy = cleanUserName;

  if (await saveWithModal(`Đã duyệt xong & trả lại hồ sơ [${r.id}] ${r.name}...`)) {
    ktSelectedIdx = -1;
    if (onDone) onDone();
  }
}
