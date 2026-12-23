let currentFacility = "CS2";
let cleanUserName = "";

function initUserBar(containerId, currentRoleCode, onFacilityChangedCallback) {
  const raw = sessionStorage.getItem("gdyk_user");
  if (!raw) return;
  const u = JSON.parse(raw);

  cleanUserName = (u.n || "").replace(/\s*\(Tài khoản Cha\)\s*/gi, "").trim();
  currentFacility = u.isParent ? (sessionStorage.getItem("gdyk_active_fac") || "CS2") : (u.facility || "CS2");

  const roleLabels = { ADMIN: "Admin", RECEPTION: "Tiếp đón", CREATOR: "Chuẩn bị BB", REVIEWER: "Kiểm tra" };
  const facText = currentFacility === "CS1" ? "🏢 Cơ sở 1" : "🏢 Cơ sở 2";
  const rolesArr = Array.isArray(u.roles) && u.roles.length ? u.roles : [u.r];

  let subText = "";
  if (u.isParent) {
    subText = `${facText} (Nhấp đổi) ▾`;
  } else if (rolesArr.length > 1) {
    subText = `${facText} • ${roleLabels[currentRoleCode] || ""} (Đổi vai trò) ▾`;
  } else {
    subText = `${facText} • ${roleLabels[currentRoleCode] || ""}`;
  }

  const box = document.getElementById(containerId);
  if (!box) return;

  box.innerHTML = `
    <div class="account-pill">
      <div class="avatar-circle">${(cleanUserName[0] || "U").toUpperCase()}</div>
      <div style="cursor:pointer;" id="ub-switch-btn" title="Nhấp để chuyển Cơ sở hoặc Vai trò kiêm nhiệm">
        <span style="display:block; font-size:11.5px; color:var(--accent); font-weight:700;">${subText}</span>
        <strong style="font-size:13.5px;">${cleanUserName}</strong>
      </div>
      <button class="dock-btn" style="width:32px; height:32px; transform:none; background:var(--raised-bg); box-shadow:var(--button-shadow);" title="Đồng bộ dữ liệu" onclick="if(typeof syncData==='function') syncData()">🔄</button>
      <button class="dock-btn" style="width:32px; height:32px; transform:none; background:var(--raised-bg); box-shadow:var(--button-shadow); color:#dc2626;" title="Đăng xuất" onclick="logout()">🚪</button>
    </div>`;

  document.getElementById("ub-switch-btn").onclick = () => {
    if (u.isParent) {
      currentFacility = (currentFacility === "CS2") ? "CS1" : "CS2";
      sessionStorage.setItem("gdyk_active_fac", currentFacility);
      initUserBar(containerId, currentRoleCode, onFacilityChangedCallback);
      if (typeof onFacilityChangedCallback === "function") onFacilityChangedCallback(currentFacility);
    } else if (rolesArr.length > 1) {
      const isMobile = window.innerWidth <= 850;
      const pcPages = { ADMIN: "admin.html", RECEPTION: "tiepdon.html", CREATOR: "bienban.html", REVIEWER: "kiemtra.html" };
      const mbPages = { ADMIN: "admin-mobile.html", RECEPTION: "tiepdon-mobile.html", CREATOR: "bienban-mobile.html", REVIEWER: "kiemtra-mobile.html" };
      const nextIdx = (rolesArr.indexOf(currentRoleCode) + 1) % rolesArr.length;
      const nextRole = rolesArr[nextIdx];
      u.r = nextRole;
      sessionStorage.setItem("gdyk_user", JSON.stringify(u));
      window.location.href = isMobile ? mbPages[nextRole] : pcPages[nextRole];
    } else {
      alert(`Tài khoản của bạn hiện chỉ phụ trách bộ phận ${roleLabels[currentRoleCode]} tại ${facText}.`);
    }
  };
}
