(function initExamListModalUI() {
  const modal = document.createElement("div");
  modal.id = "exam-list-modal";
  modal.className = "no-print";
  modal.style.cssText = "display:none; position:fixed; inset:0; background:rgba(15,23,42,0.65); z-index:9999; padding:14px; overflow:auto;";
  modal.innerHTML = `
    <div style="max-width:600px; margin:20px auto; background:#f2f5f8; border-radius:20px; padding:20px; box-shadow:0 20px 50px rgba(0,0,0,0.4); color:#1e293b;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <strong style="font-size:17px; color:#0284c7;">📋 Thiết Lập Danh Sách Khám Giám Định</strong>
        <button class="view-tab" style="color:#dc2626;" onclick="document.getElementById('exam-list-modal').style.display='none'">✖️ Đóng</button>
      </div>
      <div class="row2">
        <div><label>1. Chọn ngày khám giám định:</label><select id="el-date-select" onchange="onExamDateChange()" style="background:#fff; border:1px solid #cbd5e1; font-weight:bold;"></select></div>
        <div><label>2. Chọn người ký danh sách:</label><select id="el-signer-select" style="background:#fff; border:1px solid #cbd5e1; font-weight:bold;"></select></div>
      </div>
      <label style="margin-top:14px;">3. Thứ tự các loại hình khám trong ngày (Bấm ⬆️ ⬇️ để đổi vị trí):</label>
      <div id="el-group-order-list" style="margin-top:6px; display:flex; flex-direction:column; gap:6px;"></div>
      <div class="row2" style="margin-top:16px;">
        <button class="btn-3d btn-primary-3d" style="flex-direction:row;" onclick="generateExamListOutput('EXCEL')">📗 Xuất File Excel Mẫu</button>
        <button class="btn-3d" style="flex-direction:row; color:#0284c7;" onclick="generateExamListOutput('PRINT')">🖨️ In Trực Tiếp A4</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
})();

let currentExamOrderList = [];

function extractOnlyDate(str) {
  if (!str) return "Chưa hẹn ngày";
  const m = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return str.trim();
  const d = m[1].padStart(2, '0');
  const mo = m[2].padStart(2, '0');
  const y = m[3].length === 2 ? "20" + m[3] : m[3];
  return `${d}/${mo}/${y}`;
}

function getShortExamType(fullTypeName) {
  if (!fullTypeName) return "Khác";
  const map = { "01.": "TNLĐ", "02.": "BNN", "03.": "Hưu trí", "04.": "NKT", "05.": "Thương binh", "06.": "CĐHH", "07.": "Tuất", "08.": "BHXH1L", "09.": "Bệnh binh", "10.": "Tổng hợp", "11.": "TYC" };
  const prefix = Object.keys(map).find(k => fullTypeName.startsWith(k));
  return prefix ? map[prefix] : fullTypeName;
}

function openExamListModal(presetDate = null) {
  const validRecs = db.records.filter(r => (r.facility || "CS2") === currentFacility && r.kyNopKetQua !== "Rút hồ sơ");
  if (!validRecs.length) return showLoadingError("Không có hồ sơ hợp lệ nào ở cơ sở này!");
  const dates = [...new Set(validRecs.map(r => extractOnlyDate(r.date)))].reverse();
  const selDateEl = document.getElementById("el-date-select");
  selDateEl.innerHTML = dates.map(dt => `<option value="${dt}">${dt}</option>`).join('');
  if (presetDate && dates.includes(presetDate)) selDateEl.value = presetDate;

  const gdName = (db.leaders && db.leaders.gd) ? db.leaders.gd : "NGÔ THANH QUANG";
  const pgdName = (db.leaders && db.leaders.pgd) ? db.leaders.pgd : "VÕ VƯƠNG TRỊ";
  document.getElementById("el-signer-select").innerHTML = `
    <option value="PGD">${pgdName} (KT. Giám đốc / Phó Giám đốc)</option>
    <option value="GD">${gdName} (Giám đốc)</option>`;

  document.getElementById("exam-list-modal").style.display = "block";
  onExamDateChange();
}

function onExamDateChange() {
  const selDate = document.getElementById("el-date-select").value;
  const recsOfDate = db.records.filter(r => (r.facility || "CS2") === currentFacility && r.kyNopKetQua !== "Rút hồ sơ" && extractOnlyDate(r.date) === selDate);
  currentExamOrderList = [...new Set(recsOfDate.map(r => getShortExamType(r.type)))];
  renderOrderListUI();
}

function renderOrderListUI() {
  document.getElementById("el-group-order-list").innerHTML = currentExamOrderList.map((grp, idx) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:#fff; border-radius:10px; border:1px solid #cbd5e1;">
      <strong>${idx + 1}. Nhóm: <span style="color:#0284c7;">${grp}</span></strong>
      <div style="display:flex; gap:6px;">
        <button class="view-tab" style="padding:3px 8px;" ${idx === 0 ? 'disabled' : ''} onclick="moveExamGroup(${idx}, -1)">⬆️</button>
        <button class="view-tab" style="padding:3px 8px;" ${idx === currentExamOrderList.length - 1 ? 'disabled' : ''} onclick="moveExamGroup(${idx}, 1)">⬇️</button>
      </div>
    </div>`).join('');
}

function moveExamGroup(idx, dir) {
  const t = idx + dir;
  if (t < 0 || t >= currentExamOrderList.length) return;
  [currentExamOrderList[idx], currentExamOrderList[t]] = [currentExamOrderList[t], currentExamOrderList[idx]];
  renderOrderListUI();
}
function parsePersonDetails(r) {
  const dx = r.danhXung || (r.info ? r.info.danh_xung : "") || "";
  let gender = r.gender || (dx.startsWith("Bà") ? "Nữ" : "Nam");
  let rawName = (r.name || "").trim();
  if (/^bà\b/i.test(rawName)) { gender = "Nữ"; rawName = rawName.replace(/^bà\b\s*:?\s*/i, ""); }
  else if (/^ông\b/i.test(rawName)) { gender = "Nam"; rawName = rawName.replace(/^ông\b\s*:?\s*/i, ""); }

  const parts = rawName.split(/\s+/);
  const firstName = parts.length ? parts[parts.length - 1] : "";
  const lastName = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";

  const ns = r.ngaySinh || (r.info ? r.info.ngay_sinh : "") || "";
  const yearMatch = ns.match(/(\d{4})/);
  const birthYear = yearMatch ? yearMatch[1] : ns;

  const shortType = getShortExamType(r.type);
  let intro = r.noiGioiThieu || (r.info ? r.info.noi_gioi_thieu : "") || "";
  if (!intro && shortType === "Hưu trí") intro = "Tự đề nghị giám định";

  return {
    ho: lastName, ten: firstName, nam: gender === "Nam" ? birthYear : "", nu: gender === "Nữ" ? birthYear : "",
    diaChi: r.diaChi || (r.info ? r.info.dia_chi : ""), loai: shortType, noiGioiThieu: intro
  };
}

async function generateExamListOutput(mode) {
  const selDate = document.getElementById("el-date-select").value;
  const signerType = document.getElementById("el-signer-select").value;
  const recsOfDate = db.records.filter(r => (r.facility || "CS2") === currentFacility && r.kyNopKetQua !== "Rút hồ sơ" && extractOnlyDate(r.date) === selDate);

  let finalRows = [];
  currentExamOrderList.forEach(grpName => {
    const items = recsOfDate.filter(r => getShortExamType(r.type) === grpName).map(parsePersonDetails)
      .sort((a, b) => a.ten.localeCompare(b.ten, 'vi') || a.ho.localeCompare(b.ho, 'vi'));
    finalRows = finalRows.concat(items);
  });

  const gdName = (db.leaders && db.leaders.gd) ? db.leaders.gd : "NGÔ THANH QUANG";
  const pgdName = (db.leaders && db.leaders.pgd) ? db.leaders.pgd : "VÕ VƯƠNG TRỊ";
  const now = new Date();
  const signDateStr = `Khánh Hòa, ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
  const signTitle1 = signerType === "PGD" ? "KT. GIÁM ĐỐC" : "GIÁM ĐỐC";
  const signTitle2 = signerType === "PGD" ? "PHÓ GIÁM ĐỐC" : "";
  const signerName = signerType === "PGD" ? pgdName : gdName;

  if (mode === "PRINT") {
    const trHtml = finalRows.map((row, idx) => `<tr><td style="text-align:center;">${idx + 1}</td><td>${row.ho}</td><td><b>${row.ten}</b></td><td style="text-align:center;">${row.nam}</td><td style="text-align:center;">${row.nu}</td><td>${row.diaChi}</td><td style="text-align:center;">${row.loai}</td><td>${row.noiGioiThieu}</td></tr>`).join('');
    const w = window.open('', '_blank', 'width=1100,height=750');
    w.document.write(`<!DOCTYPE html><html><head><title>Danh Sách Khám ${selDate}</title><style>@page { size: A4 landscape; margin: 12mm; } body { font-family: "Times New Roman", serif; font-size: 13pt; color: #000; } table { width: 100%; border-collapse: collapse; margin-top: 10px; } th, td { border: 1px solid #000; padding: 5px 6px; }</style></head><body><div style="text-align:center; width:320px;">SỞ Y TẾ KHÁNH HÒA<br><b>TRUNG TÂM GIÁM ĐỊNH Y KHOA</b></div><h2 style="text-align:center; margin:12px 0;">DANH SÁCH KHÁM GIÁM ĐỊNH NGÀY ${selDate.toUpperCase()}</h2><table><thead><tr><th rowspan="2">Stt</th><th rowspan="2">Họ</th><th rowspan="2">Tên</th><th colspan="2">Tuổi</th><th rowspan="2">Địa Chỉ</th><th rowspan="2">Loại hình giám định</th><th rowspan="2">Nơi giới thiệu<br>(Nơi làm việc)</th></tr><tr><th>Nam</th><th>Nữ</th></tr></thead><tbody>${trHtml}</tbody></table><div style="display:flex; justify-content:flex-end; margin-top:16px;"><div style="text-align:center; width:300px;"><i>${signDateStr}</i><br><b>${signTitle1}</b>${signTitle2 ? `<br><b>${signTitle2}</b>` : ''}<br><br><br><br><b>${signerName}</b></div></div></body></html>`);
    w.document.close(); w.focus();
    setTimeout(() => { w.print(); w.close(); }, 300);
  } else {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("DanhSachKham", { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 } });
    ws.columns = [{ width: 6 }, { width: 22 }, { width: 12 }, { width: 8 }, { width: 8 }, { width: 38 }, { width: 18 }, { width: 30 }];
    const fontBold = { name: "Times New Roman", size: 12, bold: true }, fontNorm = { name: "Times New Roman", size: 12 };
    const borderAll = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };

    ws.mergeCells('A1:C1'); ws.getCell('A1').value = "SỞ Y TẾ KHÁNH HÒA"; ws.getCell('A1').font = fontNorm; ws.getCell('A1').alignment = { horizontal: 'center' };
    ws.mergeCells('A2:C2'); ws.getCell('A2').value = "TRUNG TÂM GIÁM ĐỊNH Y KHOA"; ws.getCell('A2').font = fontBold; ws.getCell('A2').alignment = { horizontal: 'center' };
    ws.mergeCells('A3:H3'); ws.getCell('A3').value = `DANH SÁCH KHÁM GIÁM ĐỊNH NGÀY ${selDate.toUpperCase()}`; ws.getCell('A3').font = { name: "Times New Roman", size: 14, bold: true }; ws.getCell('A3').alignment = { horizontal: 'center' };

    ws.mergeCells('A5:A6'); ws.getCell('A5').value = "Stt"; ws.mergeCells('B5:B6'); ws.getCell('B5').value = "Họ";
    ws.mergeCells('C5:C6'); ws.getCell('C5').value = "Tên"; ws.mergeCells('D5:E5'); ws.getCell('D5').value = "Tuổi";
    ws.getCell('D6').value = "Nam"; ws.getCell('E6').value = "Nữ"; ws.mergeCells('F5:F6'); ws.getCell('F5').value = "Địa Chỉ";
    ws.mergeCells('G5:G6'); ws.getCell('G5').value = "Loại hình giám định"; ws.mergeCells('H5:H6'); ws.getCell('H5').value = "Nơi giới thiệu\n(Nơi làm việc)";

    [5, 6].forEach(rIdx => { for (let c = 1; c <= 8; c++) { const cell = ws.getRow(rIdx).getCell(c); cell.font = fontBold; cell.border = borderAll; cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; } });

    finalRows.forEach((row, idx) => {
      const r = ws.addRow([idx + 1, row.ho, row.ten, row.nam, row.nu, row.diaChi, row.loai, row.noiGioiThieu]);
      r.eachCell((cell, colNum) => { cell.font = fontNorm; cell.border = borderAll; cell.alignment = { vertical: 'middle', wrapText: true, horizontal: [1, 4, 5, 7].includes(colNum) ? 'center' : 'left' }; });
    });

    const footerStart = finalRows.length + 8;
    ws.mergeCells(`F${footerStart}:H${footerStart}`); ws.getCell(`F${footerStart}`).value = signDateStr; ws.getCell(`F${footerStart}`).font = { name: "Times New Roman", size: 12, italic: true }; ws.getCell(`F${footerStart}`).alignment = { horizontal: 'center' };
    ws.mergeCells(`F${footerStart + 1}:H${footerStart + 1}`); ws.getCell(`F${footerStart + 1}`).value = signTitle2 ? `${signTitle1}\n${signTitle2}` : signTitle1; ws.getCell(`F${footerStart + 1}`).font = fontBold; ws.getCell(`F${footerStart + 1}`).alignment = { horizontal: 'center', wrapText: true }; ws.getRow(footerStart + 1).height = signTitle2 ? 32 : 20;
    ws.mergeCells(`F${footerStart + 5}:H${footerStart + 5}`); ws.getCell(`F${footerStart + 5}`).value = signerName; ws.getCell(`F${footerStart + 5}`).font = fontBold; ws.getCell(`F${footerStart + 5}`).alignment = { horizontal: 'center' };

    const buf = await wb.xlsx.writeBuffer();
    saveAs(new Blob([buf]), `DanhSachKham_${currentFacility}_${selDate.replace(/\//g, '-')}.xlsx`);
  }
  document.getElementById("exam-list-modal").style.display = "none";
}

function exportSotiepNhan9Col() {
  const facList = db.records.filter(r => (r.facility || "CS2") === currentFacility);
  if (!facList.length) return showLoadingError("Chưa có dữ liệu hồ sơ ở cơ sở này!");
  const rows = facList.map((r, index) => ({
    "STT": index + 1, "Mã số": r.id, "Họ tên": r.name, "Địa chỉ": r.diaChi || (r.info ? r.info.dia_chi : ""),
    "Số điện thoại": r.sdt || (r.info ? r.info.sdt : ""), "Loại hình giám định": r.type, "Ngày nộp hồ sơ": r.ngayNop || "",
    "Ký nộp kết quả": r.kyNopKetQua || "", "Ký nhận biên bản": r.kyNhanBienBan || ""
  }));
  const ws = XLSX.utils.json_to_sheet(rows), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "SoTiepNhan");
  XLSX.writeFile(wb, `SoTiepNhan_${currentFacility}_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.xlsx`);
}
