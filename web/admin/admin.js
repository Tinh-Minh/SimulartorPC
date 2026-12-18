(() => {
  const SUPABASE_URL = "https://pnlueiixjctfykbyrvfs.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_LAcsglPSHdRIGkTzMnvj7w_7LLjSyuN";
  const STORAGE_KEY = "simpc_admin_session_v1";

  let session = loadSession();
  let activePanel = "subaccounts";

  function loadSession() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch { return null; }
  }
  function saveSession(s) {
    session = s;
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
  }

  async function apiRpc(fn, body = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        "apikey": PUBLISHABLE_KEY,
        "Authorization": `Bearer ${session?.access_token || PUBLISHABLE_KEY}`,
        "Content-Type": "application/json",
        "Content-Profile": "api",
        "Accept-Profile": "api"
      },
      body: JSON.stringify(body)
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
    if (!res.ok) throw new Error(json?.message || json?.error || `HTTP ${res.status}`);
    return json;
  }

  async function loginEmailPassword(email, password) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "apikey": PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error_description || data.msg || "Sai email hoặc mật khẩu");
    saveSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      email: data.user?.email || email
    });
  }

  const loginCard = document.getElementById("loginCard");
  const dashSection = document.getElementById("dashSection");
  const roleBadge = document.getElementById("roleBadge");
  const btnLogout = document.getElementById("btnLogout");
  const loginErr = document.getElementById("loginErr");
  const dashErr = document.getElementById("dashErr");

  function showErr(el, msg) {
    el.textContent = msg;
    el.style.display = msg ? "block" : "none";
  }

  async function refreshDashboard() {
    if (!session?.access_token) {
      loginCard.style.display = "block";
      dashSection.style.display = "none";
      btnLogout.style.display = "none";
      roleBadge.textContent = "Chưa đăng nhập";
      return;
    }
    try {
      const stats = await apiRpc("rpc_admin_dashboard_stats");
      loginCard.style.display = "none";
      dashSection.style.display = "block";
      btnLogout.style.display = "inline-block";
      roleBadge.textContent = `${stats.caller_role} • ${session.email || ""}`;
      showErr(dashErr, "");

      document.getElementById("statsGrid").innerHTML = [
        { lbl: "Tổng Master Users", val: stats.total_users },
        { lbl: "Tổng Nick Con (Sub-Accounts)", val: stats.total_game_accounts },
        { lbl: "Phiên đang Online", val: stats.active_sessions },
        { lbl: "Giao dịch 24h", val: stats.transactions_24h }
      ].map((s) => `<div class="stat-box"><div class="lbl">${s.lbl}</div><div class="val">${s.val ?? 0}</div></div>`).join("");

      renderActivePanel();
    } catch (e) {
      if ((e.message || "").includes("JWT") || (e.message || "").includes("401")) {
        saveSession(null);
        refreshDashboard();
      } else {
        loginCard.style.display = "none";
        dashSection.style.display = "block";
        btnLogout.style.display = "inline-block";
        showErr(dashErr, `Từ chối truy cập: ${e.message}. Tài khoản cần role ADMIN, GM hoặc MOD.`);
      }
    }
  }

  async function renderActivePanel() {
    const panel = document.getElementById("panelContent");
    panel.innerHTML = "<div style='color:#94a3b8'>Đang tải dữ liệu...</div>";

    document.querySelectorAll("[data-panel]").forEach((b) => {
      b.classList.toggle("btn-primary", b.dataset.panel === activePanel);
    });

    try {
      if (activePanel === "users") {
        const rows = await apiRpc("rpc_admin_list_users", { p_search: null, p_limit: 50 });
        panel.innerHTML = `
          <div class="row" style="justify-content:space-between">
            <h3 style="margin:0">Danh sách Master Users</h3>
            <div class="row">
              <input id="qUser" class="input" placeholder="Tìm tên hoặc UUID..." />
              <button id="btnSearchUser" class="btn btn-primary">Tìm</button>
            </div>
          </div>
          <table>
            <thead><tr><th>Tên hiển thị</th><th>Role</th><th>Số Nick Con</th><th>ID</th><th>Đổi Role</th></tr></thead>
            <tbody>
              ${rows.map((u) => `
                <tr>
                  <td><b>${escapeHtml(u.display_name || "")}</b></td>
                  <td><span class="pill pill-role">${u.role}</span></td>
                  <td>${u.subaccount_count}</td>
                  <td class="mono">${u.id}</td>
                  <td>
                    <select data-role-user="${u.id}" class="input">
                      ${["PLAYER", "VIP", "MOD", "GM", "ADMIN"].map((r) => `<option value="${r}" ${u.role === r ? "selected" : ""}>${r}</option>`).join("")}
                    </select>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
        panel.querySelector("#btnSearchUser").onclick = async () => {
          const q = panel.querySelector("#qUser").value;
          const res = await apiRpc("rpc_admin_list_users", { p_search: q, p_limit: 50 });
          panel.querySelector("tbody").innerHTML = res.map((u) => `<tr><td><b>${escapeHtml(u.display_name || "")}</b></td><td><span class="pill pill-role">${u.role}</span></td><td>${u.subaccount_count}</td><td class="mono">${u.id}</td><td></td></tr>`).join("");
        };
        panel.querySelectorAll("[data-role-user]").forEach((sel) => {
          sel.onchange = async () => {
            await apiRpc("rpc_admin_change_user_role", { p_target_user_id: sel.dataset.roleUser, p_new_role: sel.value });
            renderActivePanel();
          };
        });
      } else if (activePanel === "subaccounts") {
        const rows = await apiRpc("rpc_admin_list_game_accounts", { p_game_id: null, p_search: null, p_limit: 50 });
        panel.innerHTML = `
          <div class="row" style="justify-content:space-between">
            <h3 style="margin:0">Quản lý Nick Game (Sub-Accounts) & Cấp Tiền</h3>
            <div class="row">
              <select id="fGame" class="input">
                <option value="">Tất cả game</option>
                <option value="dragonsoul">Dragon Soul</option>
                <option value="grandsea">Grand Sea</option>
                <option value="pokecraft">PokeCraft 3D</option>
              </select>
              <input id="qAcc" class="input" placeholder="Tìm username..." />
              <button id="btnFilterAcc" class="btn btn-primary">Lọc</button>
            </div>
          </div>
          <table>
            <thead><tr><th>Game</th><th>Username</th><th>Chủ sở hữu</th><th>Trạng thái</th><th>Hành động</th></tr></thead>
            <tbody id="accTbody">${renderAccRows(rows)}</tbody>
          </table>
        `;
        bindAccRowEvents(panel);
        panel.querySelector("#btnFilterAcc").onclick = async () => {
          const gid = panel.querySelector("#fGame").value || null;
          const q = panel.querySelector("#qAcc").value || null;
          const filtered = await apiRpc("rpc_admin_list_game_accounts", { p_game_id: gid, p_search: q, p_limit: 50 });
          panel.querySelector("#accTbody").innerHTML = renderAccRows(filtered);
          bindAccRowEvents(panel);
        };
      } else if (activePanel === "announce") {
        panel.innerHTML = `
          <h3 style="margin-top:0">Đăng Thông Báo Server / In-Game</h3>
          <div style="display:flex;flex-direction:column;gap:8px;max-width:540px">
            <input id="annTitle" class="input" placeholder="Tiêu đề thông báo" />
            <select id="annGame" class="input">
              <option value="">Toàn bộ SimPC</option>
              <option value="dragonsoul">Dragon Soul</option>
              <option value="grandsea">Grand Sea</option>
              <option value="pokecraft">PokeCraft 3D</option>
            </select>
            <textarea id="annBody" rows="4" placeholder="Nội dung thông báo..."></textarea>
            <button id="btnPostAnn" class="btn btn-green">📢 Phát Thông Báo Ngay</button>
          </div>
        `;
        panel.querySelector("#btnPostAnn").onclick = async () => {
          const t = panel.querySelector("#annTitle").value.trim();
          const b = panel.querySelector("#annBody").value.trim();
          const g = panel.querySelector("#annGame").value || null;
          if (!t || !b) return alert("Nhập đủ tiêu đề và nội dung!");
          await apiRpc("rpc_admin_upsert_announcement", { p_title: t, p_body: b, p_target_game_id: g });
          alert("Đã phát thông báo!");
        };
      } else if (activePanel === "audit") {
        const logs = await apiRpc("rpc_admin_list_audit_logs", { p_limit: 50 });
        panel.innerHTML = `
          <h3 style="margin-top:0">Nhật Ký Kiểm Toán (50 thao tác gần nhất)</h3>
          <table>
            <thead><tr><th>Thời gian</th><th>Role</th><th>Hành động</th><th>Game</th><th>Chi tiết</th></tr></thead>
            <tbody>
              ${logs.map((l) => `
                <tr>
                  <td class="mono">${new Date(l.created_at).toLocaleString("vi-VN")}</td>
                  <td><span class="pill pill-role">${l.actor_role}</span></td>
                  <td><b>${escapeHtml(l.action)}</b></td>
                  <td>${l.game_id || "-"}</td>
                  <td class="mono">${escapeHtml(JSON.stringify(l.details || {}))}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      }
    } catch (e) {
      panel.innerHTML = `<div class="err">${escapeHtml(e.message)}</div>`;
    }
  }

  function renderAccRows(rows) {
    return rows.map((a) => `
      <tr>
        <td><b>${a.game_id}</b></td>
        <td class="mono">${escapeHtml(a.username)}</td>
        <td>${escapeHtml(a.owner_name || "")}</td>
        <td><span class="pill ${a.status === "ACTIVE" ? "pill-ok" : "pill-ban"}">${a.status}</span></td>
        <td class="row">
          <button data-ban="${a.id}" data-cur="${a.status}" class="btn ${a.status === "ACTIVE" ? "btn-red" : "btn-green"}">
            ${a.status === "ACTIVE" ? "Khóa" : "Mở khóa"}
          </button>
          <button data-grant="${a.id}" data-gid="${a.game_id}" class="btn btn-amber">+ Tiền</button>
        </td>
      </tr>
    `).join("");
  }

  function bindAccRowEvents(panel) {
    panel.querySelectorAll("[data-ban]").forEach((b) => {
      b.onclick = async () => {
        const next = b.dataset.cur === "ACTIVE" ? "BANNED" : "ACTIVE";
        await apiRpc("rpc_admin_set_subaccount_status", { p_game_account_id: b.dataset.ban, p_status: next, p_reason: "DASHBOARD_ACTION" });
        renderActivePanel();
      };
    });
    panel.querySelectorAll("[data-grant]").forEach((b) => {
      b.onclick = async () => {
        const gid = b.dataset.gid;
        const cur = gid === "grandsea" ? "BELI" : prompt("Nhập loại tiền (GOLD hoặc GEM):", "GOLD");
        if (!cur) return;
        const amt = Number(prompt(`Nhập số lượng ${cur} muốn cộng:`, "1000"));
        if (!amt) return;
        await apiRpc("rpc_admin_grant_currency", {
          p_game_account_id: b.dataset.grant, p_currency: cur, p_amount: amt, p_reason: "ADMIN_PANEL"
        });
        alert(`Đã cộng ${amt} ${cur}!`);
      };
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  }

  document.querySelectorAll("[data-panel]").forEach((b) => {
    b.onclick = () => { activePanel = b.dataset.panel; renderActivePanel(); };
  });

  document.getElementById("btnLogin").onclick = async () => {
    showErr(loginErr, "");
    try {
      await loginEmailPassword(document.getElementById("inpEmail").value.trim(), document.getElementById("inpPass").value);
      refreshDashboard();
    } catch (e) {
      showErr(loginErr, e.message);
    }
  };
  btnLogout.onclick = () => { saveSession(null); refreshDashboard(); };

  refreshDashboard();
})();

