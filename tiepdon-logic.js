const EXAM_GROUPS = [
  { id: "tnld", label: "Tai nạn lao động", iconHtml: `<img src="icon-tnld.png" alt="TNLĐ">`, items: [{ short: "TNLĐ", match: "01." }] },
  { id: "bhxh", label: "Hưu trí - BHXH 1 lần", iconHtml: `<img src="icon-bhxh.png" alt="BHXH">`, items: [{ short: "KNLĐ", match: "03." }, { short: "BHXH1L", match: "08." }] },
  { id: "bnn", label: "Bệnh nghề nghiệp", iconHtml: `<img src="icon-bnn.png" alt="BNN">`, items: [{ short: "BNN", match: "02." }] },
  { id: "cdhh", label: "Chất độc hóa học - Chính sách", iconHtml: `<img src="icon-cdhh.png" alt="CĐHH">`, items: [{ short: "CĐHH", match: "06." }, { short: "Thương binh", match: "05." }, { short: "Bệnh binh", match: "09." }, { short: "Tuất", match: "07." }] },
  { id: "nkt", label: "Người khuyết tật", iconHtml: `<img src="icon-nkt.png" alt="NKT">`, items: [{ short: "NKT", match: "04." }] },
  { id: "yc", label: "Theo yêu cầu - Tổng hợp", iconHtml: `<img src="icon-yc.png" alt="Theo YC">`, items: [{ short: "Theo YC", match: "11." }, { short: "Tổng hợp", match: "10." }] }
];

let activeGroupIdx = 0;
let activeExamObj = null;

function initDefaultDates() {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0'), m = String(now.getMonth() + 1).padStart(2, '0'), y = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
  if (document.getElementById("in-ngaylap")) document.getElementById("in-ngaylap").value = `Khánh Hòa, ngày ${d} tháng ${m} năm ${y}`;
  if (document.getElementById("in-tgnhan")) document.getElementById("in-tgnhan").value = `${hh}h${mm} ngày ${d}/${m}/${y}`;
}

// Tự động tính mã số kế tiếp trong NĂM HIỆN TẠI (Qua ngày 1/1 năm mới tự động quay lại đếm từ 01)
function initAutoMaSo() {
  const currentYear = String(new Date().getFullYear());
  let maxNum = 0;

  if (db && Array.isArray(db.records)) {
    db.records.forEach(r => {
      const sameFacility = (r.facility || "CS2") === currentFacility;
      // Kiểm tra năm của hồ sơ (dựa vào ngày nộp hoặc trường year)
      const recYear = r.year ? String(r.year) : (String(r.ngayNop || "").match(/(\d{4})/)?.[1] || currentYear);

      if (sameFacility && recYear === currentYear) {
        const m = String(r.id || "").match(/(\d+)/);
        if (m && parseInt(m[1], 10) > maxNum) {
          maxNum = parseInt(m[1], 10);
        }
      }
    });
  }
  const el = document.getElementById("in-maso");
  if (el) el.value = String(maxNum + 1).padStart(2, '0');
}

function incrementCurrentMaSo(currentStr) {
  const match = String(currentStr || "").trim().match(/^(.*?)(\d+)$/);
  return match ? match[1] + String(parseInt(match[2], 10) + 1).padStart(match[2].length, '0') : "01";
}
function getActiveTiepNhanDoc() {
  if (!activeExamObj) return {};
  if (activeExamObj.docsByFacility && activeExamObj.docsByFacility[currentFacility] && activeExamObj.docsByFacility[currentFacility].tiepnhan) {
    return activeExamObj.docsByFacility[currentFacility].tiepnhan;
  }
  if (activeExamObj.docs && activeExamObj.docs.tiepnhan) return activeExamObj.docs.tiepnhan;
  return activeExamObj;
}

function getFormData(isPreview = false) {
  const ngayLapStr = document.getElementById("in-ngaylap")?.value || "";
  const match = ngayLapStr.match(/ngày\s*(\d+)\s*tháng\s*(\d+)\s*năm\s*(\d+)/i);
  const ph = (val) => isPreview ? (val || "...") : val;

  const danhXung = document.getElementById("in-danhxung")?.value || "Ông";
  // Tự động loại bỏ chữ "Ông " hoặc "Bà " nếu cán bộ lỡ gõ trùng vào ô Họ tên
  const rawHoTen = (document.getElementById("in-hoten")?.value || "").replace(/^(ông|bà)\b\s*/i, "").trim();

  return {
    ma_so: ph(document.getElementById("in-maso")?.value || ""),
    ngay_lap: ngayLapStr,
    ngay: match ? match[1] : "",
    thang: match ? match[2] : "",
    nam: match ? match[3] : "",
    danh_xung: danhXung,
    ho_ten: ph(rawHoTen),
    ngay_sinh: ph(document.getElementById("in-ngaysinh")?.value || ""),
    noi_gioi_thieu: ph(document.getElementById("in-noigioithieu")?.value || ""),
    dia_chi: ph(document.getElementById("in-diachi")?.value || ""),
    sdt: ph(document.getElementById("in-sdt")?.value || ""),
    noi_dung: ph(document.getElementById("in-noidung")?.value || ""),
    tg_nhan: ph(document.getElementById("in-tgnhan")?.value || ""),
    tg_kham: ph(document.getElementById("in-tgkham")?.value || ""),
    tg_tra: ph(document.getElementById("in-tgtra")?.value || ""),
    dia_chi_kham: ph(document.getElementById("in-dckham")?.value || ""),
    nguoi_nop: ph(document.getElementById("in-nguoinop")?.value || ""),
    nguoi_nhan: ph(document.getElementById("in-nguoinhan")?.value || "")
  };
}

function buildCleanDocx(base64Str, dataObj) {
  const zip = new PizZip(base64Str, { base64: true });
  ["word/document.xml", "word/header1.xml", "word/footer1.xml"].forEach(f => {
    if (zip.files[f]) {
      let xml = zip.files[f].asText().replace(/\{[^{}]*\}/g, m => m.replace(/<[^>]+>/g, ""));
      zip.file(f, xml);
    }
  });
  const doc = new window.docxtemplater(zip, { paragraphLoop: true, linebreaks: true, nullGetter: () => "" });
  doc.render(dataObj); return doc;
}

let editingRecordIdx = -1;

async function saveRecordCommon(onAfterSave) {
  const d = getFormData(false);
  if (!d.ho_ten) return showLoadingError("Vui lòng nhập họ tên đối tượng!");
  const currentMaSo = document.getElementById("in-maso").value.trim() || "01";
  const currentYear = new Date().getFullYear();
  const isEditing = editingRecordIdx >= 0 && db.records[editingRecordIdx];

  if (isEditing) {
    // SỬA ĐÈ TRỰC TIẾP HỒ SƠ CŨ (Không tạo mới)
    const oldRec = db.records[editingRecordIdx];
    Object.assign(oldRec, {
      id: currentMaSo,
      danhXung: d.danh_xung,
      gender: String(d.danh_xung || "").startsWith("Bà") ? "Nữ" : "Nam",
      name: d.ho_ten,
      ngaySinh: d.ngay_sinh,
      noiGioiThieu: d.noi_gioi_thieu,
      diaChi: d.dia_chi,
      sdt: d.sdt,
      type: activeExamObj.name,
      date: d.tg_kham,
      info: d
    });
  } else {
    // TẠO HỒ SƠ MỚI
    db.records.push({
      id: currentMaSo,
      year: currentYear,
      danhXung: d.danh_xung,
      gender: String(d.danh_xung || "").startsWith("Bà") ? "Nữ" : "Nam",
      name: d.ho_ten,
      ngaySinh: d.ngay_sinh,
      noiGioiThieu: d.noi_gioi_thieu,
      diaChi: d.dia_chi,
      sdt: d.sdt,
      type: activeExamObj.name,
      ngayNop: new Date().toLocaleDateString('vi-VN'),
      kyNopKetQua: "",
      kyNhanBienBan: "",
      date: d.tg_kham,
      info: d,
      facility: currentFacility,
      createdBy: cleanUserName,
      status: "Chờ lập biên bản",
      minutes: {},
      reviewNote: ""
    });
  }

  const msg = isEditing ? `Đang cập nhật lại hồ sơ mã ${currentMaSo}...` : `Đang lưu hồ sơ mã ${currentMaSo}...`;
  if (await saveWithModal(msg)) {
    editingRecordIdx = -1;
    if (document.getElementById("in-danhxung")) document.getElementById("in-danhxung").value = "Ông:";
    ["in-hoten", "in-ngaysinh", "in-diachi", "in-sdt", "in-tgkham", "in-tgtra", "in-nguoinop"].forEach(id => {
      if (document.getElementById(id)) document.getElementById(id).value = "";
    });
    initAutoMaSo();
    if (!activeExamObj.name.startsWith("03.") && document.getElementById("in-noigioithieu")) {
      document.getElementById("in-noigioithieu").value = "";
    }
    initDefaultDates();
    if (onAfterSave) onAfterSave();
  }
}

function renderBatchesHTML(containerId, onReloadFn, onRutFn) {
  const box = document.getElementById(containerId);
  const facRecords = db.records.map((r, idx) => ({ r, idx })).filter(x => (x.r.facility || "CS2") === currentFacility);
  if (!facRecords.length) return box.innerHTML = "<small>Chưa có hồ sơ nào ở cơ sở này.</small>";

  const batches = {};
  facRecords.forEach(({ r, idx }) => {
    const batchDate = extractOnlyDate(r.date);
    if (!batches[batchDate]) batches[batchDate] = { dateLabel: batchDate, items: [] };
    batches[batchDate].items.push({ rec: r, idx });
  });

  const sorted = Object.values(batches).sort((a, b) => {
    const pD = (s) => { const p = s.split('/'); return p.length === 3 ? new Date(p[2], p[1] - 1, p[0]).getTime() : 0; };
    return pD(b.dateLabel) - pD(a.dateLabel);
  });

  box.innerHTML = sorted.map((b, bIdx) => {
    const validCount = b.items.filter(x => x.rec.kyNopKetQua !== "Rút hồ sơ").length;
    const rows = b.items.slice().reverse().map(({ rec: r, idx }, stt) => {
      const isW = r.kyNopKetQua === "Rút hồ sơ";
      return `<div class="glass-card" style="margin-bottom:8px; padding:10px 12px; ${isW ? 'opacity:0.48;' : ''}">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <strong>${b.items.length - stt}. [Mã: ${r.id}] ${r.name}</strong>
          <span style="font-size:12px; font-weight:bold; color:${isW ? '#dc2626' : 'var(--accent)'};">${isW ? '🚫 Đã rút hồ sơ' : r.status}</span>
        </div>
        <div style="color:var(--muted); font-size:12.5px; margin:4px 0;">${r.type} • Khám: ${r.date || 'Chưa hẹn'} • SĐT: ${r.sdt || ''}</div>
        <div style="display:flex; gap:8px; margin-top:6px;">
          <button class="view-tab" onclick="${onReloadFn}(${idx})">👁️ Mở lại phiếu</button>
          ${!isW ? `<button class="view-tab" style="color:#dc2626;" onclick="${onRutFn}(${idx})">↩️ Rút hồ sơ & In đơn</button>` : ''}
        </div>
      </div>`;
    }).join('');
    return `<details class="glass-card" style="margin-bottom:10px; padding:12px;" ${bIdx === 0 ? 'open' : ''}>
      <summary style="cursor:pointer; font-weight:700; font-size:14.5px; color:var(--accent); display:flex; justify-content:space-between; align-items:center; list-style:none;">
        <span>🩺 Đợt khám: ${b.dateLabel} <small style="color:var(--muted);">(${validCount} khám / ${b.items.length} HS)</small></span>
        <div style="display:flex; gap:6px;">
          <button class="view-tab" style="padding:4px 8px; font-size:12px; color:#0284c7;" onclick="event.preventDefault(); openExamListModal('${b.dateLabel}')">📋 DS Khám</button>
          <button class="view-tab" style="padding:4px 8px; font-size:12px; color:#dc2626;" onclick="event.preventDefault(); deleteBatch('${b.dateLabel}', '${containerId}', '${onReloadFn}', '${onRutFn}')">🗑️ Xóa</button>
        </div>
      </summary>
      <div style="margin-top:10px; padding-top:8px; border-top:1px solid var(--line);">${rows}</div>
    </details>`;
  }).join('');
}

async function deleteBatch(dateLabel, containerId, onReloadFn, onRutFn) {
  if (!confirm(`Xóa toàn bộ hồ sơ của đợt khám "${dateLabel}"?`)) return;
  db.records = db.records.filter(r => !((r.facility || "CS2") === currentFacility && extractOnlyDate(r.date) === dateLabel));
  if (await saveWithModal("Đang xóa đợt khám...")) renderBatchesHTML(containerId, onReloadFn, onRutFn);
}
