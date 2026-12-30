(function initBBMeetingModal() {
  const modal = document.createElement("div");
  modal.id = "bb-meeting-modal";
  modal.className = "no-print";
  modal.style.cssText = "display:none; position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:9999; padding:14px; overflow:auto;";
  modal.innerHTML = `
    <div style="max-width:640px; margin:16px auto; background:#f2f5f8; border-radius:20px; padding:20px; box-shadow:0 20px 50px rgba(0,0,0,0.4); color:#1e293b;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <strong id="bbm-title" style="font-size:17px; color:#0284c7;">📋 Lập Danh Sách Hội Chẩn</strong>
        <button class="view-tab" style="color:#dc2626;" onclick="document.getElementById('bb-meeting-modal').style.display='none'">✖️ Đóng</button>
      </div>

      <!-- BƯỚC 1: CHỌN NHIỀU ĐỢT KHÁM -->
      <div id="bbm-step-1">
        <label style="font-size:13.5px; color:#0f172a;">Bước 1: Tích chọn một hoặc nhiều Đợt khám cần gộp danh sách:</label>
        <div id="bbm-batches-box" style="max-height:46vh; overflow-y:auto; margin:10px 0; display:flex; flex-direction:column; gap:6px; padding:8px; background:#fff; border-radius:12px; border:1px solid #cbd5e1;"></div>
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
          <button class="btn-3d btn-primary-3d" style="width:auto; flex-direction:row; padding:8px 18px;" onclick="goToBBMeetingStep2()">Tiếp theo ➡️</button>
        </div>
      </div>

      <!-- BƯỚC 2: CHỌN THỨ TỰ LOẠI HÌNH, NGƯỜI KÝ & XUẤT FILE -->
      <div id="bbm-step-2" style="display:none;">
        <div class="row2">
          <div>
            <label>Ngày tổ chức (Lấy tự động từ BB):</label>
            <input id="bbm-meeting-date" style="background:#fff; border:1px solid #cbd5e1; font-weight:bold;">
          </div>
          <div>
            <label>Người ký danh sách:</label>
            <select id="bbm-signer" style="background:#fff; border:1px solid #cbd5e1; font-weight:bold;"></select>
          </div>
        </div>
        <label style="margin-top:12px;">Thứ tự các loại hình giám định xuất hiện trước (Bấm ⬆️ ⬇️):</label>
        <div id="bbm-order-list" style="margin-top:6px; display:flex; flex-direction:column; gap:6px;"></div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px; gap:8px; flex-wrap:wrap;">
          <button class="view-tab" onclick="backToBBMeetingStep1()">⬅️ Chọn lại đợt</button>
          <div style="display:flex; gap:8px;">
            <button class="btn-3d btn-primary-3d" style="width:auto; flex-direction:row; padding:8px 14px;" onclick="exportBBMeetingList('EXCEL')">📗 Xuất Excel Mẫu</button>
            <button class="btn-3d" style="width:auto; flex-direction:row; padding:8px 14px; color:#0284c7;" onclick="exportBBMeetingList('PRINT')">🖨️ In A4 Ngang</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
})();

let bbmMode = "HOICHAN"; // "HOICHAN" | "HOIDONG"
let bbmSelectedRecs = [];
let bbmGroupOrder = [];

function bbmExtractDate(str) {
  if (!str) return "Chưa hẹn ngày";
  const m = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return str.trim();
  const d = m[1].padStart(2, '0');
  const mo = m[2].padStart(2, '0');
  const y = m[3].length === 2 ? "20" + m[3] : m[3];
  return `${d}/${mo}/${y}`;
}

function bbmShortType(fullType) {
  if (!fullType) return "Khác";
  const map = { "01.": "TNLĐ", "02.": "BNN", "03.": "Hưu trí", "04.": "NKT", "05.": "Thương binh", "06.": "CĐHH", "07.": "Tuất", "08.": "BHXH1L", "09.": "Bệnh binh", "10.": "Tổng hợp", "11.": "TYC" };
  const p = Object.keys(map).find(k => fullType.startsWith(k));
  return p ? map[p] : fullType;
}

function openBBMeetingModal(mode) {
  bbmMode = mode;
  document.getElementById("bbm-title").innerText = mode === "HOICHAN" ? "📋 Lập Danh Sách Hội Chẩn" : "🏛️ Lập Danh Sách Họp Hội Đồng";

  const valid = db.records.filter(r => (r.facility || "CS2") === currentFacility && r.kyNopKetQua !== "Rút hồ sơ");
  if (!valid.length) return showLoadingError("Chưa có hồ sơ hợp lệ nào ở cơ sở này!");

  const dates = [...new Set(valid.map(r => bbmExtractDate(r.date)))].sort((a, b) => {
    const pD = s => { const p = s.split('/'); return p.length === 3 ? new Date(p[2], p[1] - 1, p[0]).getTime() : 0; };
    return pD(b) - pD(a);
  });

  document.getElementById("bbm-batches-box").innerHTML = dates.map((dt, idx) => {
    const cnt = valid.filter(r => bbmExtractDate(r.date) === dt).length;
    return `<label style="display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:8px; background:#f8fafc; border:1px solid #e2e8f0; cursor:pointer; margin:0; color:#0f172a;">
      <input type="checkbox" class="bbm-batch-chk" value="${dt}" ${idx === 0 ? 'checked' : ''} style="width:18px; height:18px; margin:0;">
      <span>🩺 Đợt khám: <b>${dt}</b> (${cnt} hồ sơ)</span>
    </label>`;
  }).join('');

  document.getElementById("bbm-step-1").style.display = "block";
  document.getElementById("bbm-step-2").style.display = "none";
  document.getElementById("bb-meeting-modal").style.display = "block";
}

function backToBBMeetingStep1() {
  document.getElementById("bbm-step-1").style.display = "block";
  document.getElementById("bbm-step-2").style.display = "none";
}

function goToBBMeetingStep2() {
  const checkedDates = [...document.querySelectorAll(".bbm-batch-chk:checked")].map(el => el.value);
  if (!checkedDates.length) return showLoadingError("Vui lòng tích chọn ít nhất 1 đợt khám!");

  bbmSelectedRecs = db.records.filter(r => (r.facility || "CS2") === currentFacility && r.kyNopKetQua !== "Rút hồ sơ" && checkedDates.includes(bbmExtractDate(r.date)));
  bbmGroupOrder = [...new Set(bbmSelectedRecs.map(r => bbmShortType(r.type)))];

  // Tự động lấy ngày hội chẩn {ngayc}/{thangc}/{namc} hoặc ngày họp HĐ {ngayd}/{thangd}/{namd} đã nhập trong biên bản
  let foundDate = "";
  for (const r of bbmSelectedRecs) {
    const m = r.minutesData || {};
    if (bbmMode === "HOICHAN" && m.ngayc && m.ngayc !== "..." && m.thangc && m.namc) {
      foundDate = `${m.ngayc}/${m.thangc}/${m.namc}`; break;
    }
    if (bbmMode === "HOIDONG" && m.ngayd && m.ngayd !== "..." && m.thangd && m.namd) {
      foundDate = `${m.ngayd}/${m.thangd}/${m.namd}`; break;
    }
  }
  if (!foundDate) {
    const now = new Date();
    foundDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  }
  document.getElementById("bbm-meeting-date").value = foundDate;

  const gdName = (db.leaders && db.leaders.gd) ? db.leaders.gd : "NGÔ THANH QUANG";
  const pgdName = (db.leaders && db.leaders.pgd) ? db.leaders.pgd : "VÕ VƯƠNG TRỊ";
  document.getElementById("bbm-signer").innerHTML = `
    <option value="GD">${gdName} (Giám đốc)</option>
    <option value="PGD">${pgdName} (KT. Giám đốc / Phó Giám đốc)</option>`;

  renderBBMOrderUI();
  document.getElementById("bbm-step-1").style.display = "none";
  document.getElementById("bbm-step-2").style.display = "block";
}

function renderBBMOrderUI() {
  document.getElementById("bbm-order-list").innerHTML = bbmGroupOrder.map((grp, idx) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:#fff; border-radius:10px; border:1px solid #cbd5e1;">
      <strong>${idx + 1}. Nhóm: <span style="color:#0284c7;">${grp}</span></strong>
      <div style="display:flex; gap:6px;">
        <button class="view-tab" style="padding:3px 8px;" ${idx === 0 ? 'disabled' : ''} onclick="moveBBMGroup(${idx}, -1)">⬆️</button>
        <button class="view-tab" style="padding:3px 8px;" ${idx === bbmGroupOrder.length - 1 ? 'disabled' : ''} onclick="moveBBMGroup(${idx}, 1)">⬇️</button>
      </div>
    </div>`).join('');
}

function moveBBMGroup(idx, dir) {
  const t = idx + dir;
  if (t < 0 || t >= bbmGroupOrder.length) return;
  [bbmGroupOrder[idx], bbmGroupOrder[t]] = [bbmGroupOrder[t], bbmGroupOrder[idx]];
  renderBBMOrderUI();
}
function parseBBMPerson(r) {
  const m = r.minutesData || {};
  const info = r.info || {};
  const dx = r.danhXung || info.danh_xung || "";
  let gender = r.gender || (dx.startsWith("Bà") ? "Nữ" : "Nam");
  let rawName = (m.ho_ten || r.name || "").trim();
  if (/^bà\b/i.test(rawName)) { gender = "Nữ"; rawName = rawName.replace(/^bà\b\s*:?\s*/i, ""); }
  else if (/^ông\b/i.test(rawName)) { gender = "Nam"; rawName = rawName.replace(/^ông\b\s*:?\s*/i, ""); }

  const parts = rawName.split(/\s+/);
  const firstName = parts.length ? parts[parts.length - 1] : "";
  const lastName = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";

  const ns = m.ngay_sinh || r.ngaySinh || info.ngay_sinh || "";
  const yearMatch = ns.match(/(\d{4})/);
  const birthYear = yearMatch ? yearMatch[1] : ns;

  const shortType = bbmShortType(r.type);
  let rateOrLevel = "";
  if (r.type.startsWith("04.")) {
    rateOrLevel = m.muc_do_khuyet_tat || "";
  } else if (m.raw_ti_le) {
    const cleanNum = String(m.raw_ti_le).replace(/%/g, "").trim();
    rateOrLevel = cleanNum ? cleanNum + "%" : "";
  }

  return {
    ho: lastName, ten: firstName,
    nam: gender === "Nam" ? birthYear : "",
    nu: gender === "Nữ" ? birthYear : "",
    diaChi: m.dia_chi || r.diaChi || info.dia_chi || "",
    loai: shortType,
    duKien: rateOrLevel,
    chinhThuc: ""
  };
}
async function exportBBMeetingList(outputType) {
  const dateStr = document.getElementById("bbm-meeting-date").value.trim();
  const signerType = document.getElementById("bbm-signer").value;

  let finalRows = [];
  bbmGroupOrder.forEach(grpName => {
    const groupItems = bbmSelectedRecs
      .filter(r => bbmShortType(r.type) === grpName)
      .map(parseBBMPerson)
      .sort((a, b) => a.ten.localeCompare(b.ten, 'vi') || a.ho.localeCompare(b.ho, 'vi'));
    finalRows = finalRows.concat(groupItems);
  });

  const docMainTitle = bbmMode === "HOICHAN"
    ? `DANH SÁCH HỘI CHẨN NGÀY ${dateStr.toUpperCase()}`
    : `DANH SÁCH HỌP HỘI ĐỒNG NGÀY ${dateStr.toUpperCase()}`;

  const dParts = dateStr.split('/');
  const signDateStr = dParts.length === 3
    ? `Khánh Hòa, ngày ${dParts[0]} tháng ${dParts[1]} năm ${dParts[2]}`
    : `Khánh Hòa, ngày ... tháng ... năm ...`;

  const gdName = (db.leaders && db.leaders.gd) ? db.leaders.gd : "NGÔ THANH QUANG";
  const pgdName = (db.leaders && db.leaders.pgd) ? db.leaders.pgd : "VÕ VƯƠNG TRỊ";
  const signTitle1 = signerType === "PGD" ? "KT. GIÁM ĐỐC" : "GIÁM ĐỐC";
  const signTitle2 = signerType === "PGD" ? "PHÓ GIÁM ĐỐC" : "";
  const signerName = signerType === "PGD" ? pgdName : gdName;

  if (outputType === "PRINT") {
    const trHtml = finalRows.map((row, idx) => `<tr>
      <td style="text-align:center;">${idx + 1}</td>
      <td>${row.ho}</td><td><b>${row.ten}</b></td>
      <td style="text-align:center;">${row.nam}</td><td style="text-align:center;">${row.nu}</td>
      <td>${row.diaChi}</td><td style="text-align:center;">${row.loai}</td>
      <td style="text-align:center;">${row.duKien}</td><td></td>
    </tr>`).join('');

    const w = window.open('', '_blank', 'width=1100,height=750');
    w.document.write(`<!DOCTYPE html><html><head><title>${docMainTitle}</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:"Times New Roman",serif;font-size:13pt;color:#000}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #000;padding:5px 6px}</style></head><body><div style="text-align:center;width:320px;">SỞ Y TẾ KHÁNH HÒA<br><b>TRUNG TÂM GIÁM ĐỊNH Y KHOA</b></div><h2 style="text-align:center;margin:12px 0;">${docMainTitle}</h2><table><thead><tr><th rowspan="2">Stt</th><th rowspan="2">Họ</th><th rowspan="2">Tên</th><th colspan="2">Tuổi</th><th rowspan="2">Địa Chỉ</th><th rowspan="2">Loại hình giám định</th><th colspan="2">Tỷ lệ (%)</th></tr><tr><th>Nam</th><th>Nữ</th><th>Dự kiến</th><th>Chính thức</th></tr></thead><tbody>${trHtml}</tbody></table><div style="display:flex;justify-content:flex-end;margin-top:16px;"><div style="text-align:center;width:300px;"><i>${signDateStr}</i><br><b>${signTitle1}</b>${signTitle2 ? `<br><b>${signTitle2}</b>` : ''}<br><br><br><br><b>${signerName}</b></div></div></body></html>`);
    w.document.close(); w.focus();
    setTimeout(() => { w.print(); w.close(); }, 300);
  } else {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(bbmMode === "HOICHAN" ? "DS_HoiChan" : "DS_HoiDong", { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 } });
    ws.columns = [{ width: 6 }, { width: 22 }, { width: 12 }, { width: 8 }, { width: 8 }, { width: 38 }, { width: 18 }, { width: 12 }, { width: 12 }];
    const fontBold = { name: "Times New Roman", size: 12, bold: true }, fontNorm = { name: "Times New Roman", size: 12 };
    const borderAll = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };

    ws.mergeCells('A1:C1'); ws.getCell('A1').value = "SỞ Y TẾ KHÁNH HÒA"; ws.getCell('A1').font = fontNorm; ws.getCell('A1').alignment = { horizontal: 'center' };
    ws.mergeCells('A2:C2'); ws.getCell('A2').value = "TRUNG TÂM GIÁM ĐỊNH Y KHOA"; ws.getCell('A2').font = fontBold; ws.getCell('A2').alignment = { horizontal: 'center' };
    ws.mergeCells('A3:I3'); ws.getCell('A3').value = docMainTitle; ws.getCell('A3').font = { name: "Times New Roman", size: 14, bold: true }; ws.getCell('A3').alignment = { horizontal: 'center' };

    ws.mergeCells('A5:A6'); ws.getCell('A5').value = "Stt";
    ws.mergeCells('B5:B6'); ws.getCell('B5').value = "Họ";
    ws.mergeCells('C5:C6'); ws.getCell('C5').value = "Tên";
    ws.mergeCells('D5:E5'); ws.getCell('D5').value = "Tuổi"; ws.getCell('D6').value = "Nam"; ws.getCell('E6').value = "Nữ";
    ws.mergeCells('F5:F6'); ws.getCell('F5').value = "Địa Chỉ";
    ws.mergeCells('G5:G6'); ws.getCell('G5').value = "Loại hình giám định";
    ws.mergeCells('H5:I5'); ws.getCell('H5').value = "Tỷ lệ (%)"; ws.getCell('H6').value = "Dự kiến"; ws.getCell('I6').value = "Chính thức";

    [5, 6].forEach(rIdx => { for (let c = 1; c <= 9; c++) { const cell = ws.getRow(rIdx).getCell(c); cell.font = fontBold; cell.border = borderAll; cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; } });

    finalRows.forEach((row, idx) => {
      const r = ws.addRow([idx + 1, row.ho, row.ten, row.nam, row.nu, row.diaChi, row.loai, row.duKien, ""]);
      r.eachCell((cell, colNum) => { cell.font = fontNorm; cell.border = borderAll; cell.alignment = { vertical: 'middle', wrapText: true, horizontal: [1, 4, 5, 7, 8, 9].includes(colNum) ? 'center' : 'left' }; });
    });

    const footerStart = finalRows.length + 8;
    ws.mergeCells(`F${footerStart}:I${footerStart}`); ws.getCell(`F${footerStart}`).value = signDateStr; ws.getCell(`F${footerStart}`).font = { name: "Times New Roman", size: 12, italic: true }; ws.getCell(`F${footerStart}`).alignment = { horizontal: 'center' };
    ws.mergeCells(`F${footerStart + 1}:I${footerStart + 1}`); ws.getCell(`F${footerStart + 1}`).value = signTitle2 ? `${signTitle1}\n${signTitle2}` : signTitle1; ws.getCell(`F${footerStart + 1}`).font = fontBold; ws.getCell(`F${footerStart + 1}`).alignment = { horizontal: 'center', wrapText: true }; ws.getRow(footerStart + 1).height = signTitle2 ? 32 : 20;
    ws.mergeCells(`F${footerStart + 5}:I${footerStart + 5}`); ws.getCell(`F${footerStart + 5}`).value = signerName; ws.getCell(`F${footerStart + 5}`).font = fontBold; ws.getCell(`F${footerStart + 5}`).alignment = { horizontal: 'center' };

    const buf = await wb.xlsx.writeBuffer();
    const filePrefix = bbmMode === "HOICHAN" ? "DanhSachHoiChan" : "DanhSachHopHoiDong";
    saveAs(new Blob([buf]), `${filePrefix}_${currentFacility}_${dateStr.replace(/\//g, '-')}.xlsx`);
  }
  document.getElementById("bb-meeting-modal").style.display = "none";
}
