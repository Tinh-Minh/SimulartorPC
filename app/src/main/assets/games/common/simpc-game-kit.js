/**
 * SimPC Shared Game Engine Kit (v3.0)
 * Provides:
 * - Multi-slot independent localStorage persistence (?slot=1..4)
 * - Web Audio synthesized retro-modern SFX (zero external audio files needed)
 * - Unified PC Keyboard + Mouse + Touch Joystick input state
 * - Floating combat text, particle bursts, and screen shake
 * - Crisp responsive Canvas sizing across every dragged floating window dimension
 */
window.SimPcKit = (function () {
  const params = new URLSearchParams(window.location.search);
  const slot = Math.max(1, parseInt(params.get("slot") || "1", 10) || 1);

  // --- Synthesized Web Audio SFX ---
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freqStart, freqEnd, duration, type = "triangle", gainVal = 0.14) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {}
  }

  const sfx = {
    hit: () => playTone(210, 65, 0.09, "sawtooth", 0.12),
    crit: () => { playTone(520, 140, 0.14, "square", 0.14); playTone(760, 320, 0.12, "triangle", 0.10); },
    beam: () => playTone(320, 920, 0.28, "sawtooth", 0.12),
    jump: () => playTone(260, 560, 0.11, "sine", 0.10),
    coin: () => { playTone(880, 1320, 0.09, "sine", 0.11); },
    mine: () => playTone(160, 80, 0.07, "square", 0.10),
    catchTry: () => playTone(440, 660, 0.14, "triangle", 0.11),
    levelUp: () => {
      playTone(523, 659, 0.12, "triangle", 0.14);
      setTimeout(() => playTone(659, 784, 0.12, "triangle", 0.14), 100);
      setTimeout(() => playTone(784, 1046, 0.24, "triangle", 0.15), 200);
    },
    heal: () => { playTone(480, 880, 0.18, "sine", 0.12); },
    boss: () => playTone(140, 48, 0.35, "sawtooth", 0.16)
  };

  // --- Multi-slot Save Persistence ---
  function save(gameKey, data) {
    try {
      localStorage.setItem(`simpc_${gameKey}_slot_${slot}`, JSON.stringify(data));
    } catch (_) {}
  }

  function load(gameKey, fallback) {
    try {
      const raw = localStorage.getItem(`simpc_${gameKey}_slot_${slot}`);
      if (!raw) return fallback;
      return Object.assign({}, fallback, JSON.parse(raw));
    } catch (_) {
      return fallback;
    }
  }

  function clearSave(gameKey) {
    try { localStorage.removeItem(`simpc_${gameKey}_slot_${slot}`); } catch (_) {}
  }

  // --- Responsive Canvas Helper ---
  function setupCanvas(canvas) {
    const state = { w: 800, h: 450, dpr: 1 };
    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.w = Math.max(240, Math.floor(rect.width));
      state.h = Math.max(160, Math.floor(rect.height));
      state.dpr = dpr;
      canvas.width = Math.floor(state.w * dpr);
      canvas.height = Math.floor(state.h * dpr);
    }
    resize();
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(canvas.parentElement);
    }
    return state;
  }

  // --- Unified Keyboard + Touch Joystick ---
  function createInput(padEl, knobEl) {
    const keys = Object.create(null);
    const joy = { active: false, pointerId: null, dx: 0, dy: 0 };

    window.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      keys[e.code] = true;
      keys[e.key.toLowerCase()] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
    }, { passive: false });

    window.addEventListener("keyup", (e) => {
      keys[e.code] = false;
      keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener("blur", () => {
      for (const k in keys) keys[k] = false;
      joy.active = false; joy.dx = 0; joy.dy = 0;
      if (knobEl) knobEl.style.transform = "translate(0px, 0px)";
    });

    if (padEl && knobEl) {
      const maxR = 32;
      function updateStick(clientX, clientY) {
        const rect = padEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        joy.dx = dx / maxR;
        joy.dy = dy / maxR;
        knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      }
      padEl.addEventListener("pointerdown", (e) => {
        ensureAudio();
        joy.active = true;
        joy.pointerId = e.pointerId;
        padEl.setPointerCapture(e.pointerId);
        updateStick(e.clientX, e.clientY);
      });
      padEl.addEventListener("pointermove", (e) => {
        if (!joy.active || e.pointerId !== joy.pointerId) return;
        updateStick(e.clientX, e.clientY);
      });
      function endStick(e) {
        if (e.pointerId !== joy.pointerId) return;
        joy.active = false;
        joy.pointerId = null;
        joy.dx = 0;
        joy.dy = 0;
        knobEl.style.transform = "translate(0px, 0px)";
      }
      padEl.addEventListener("pointerup", endStick);
      padEl.addEventListener("pointercancel", endStick);
    }

    function axis() {
      let x = joy.dx;
      let y = joy.dy;
      if (keys["KeyA"] || keys["ArrowLeft"]) x -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) x += 1;
      if (keys["KeyW"] || keys["ArrowUp"]) y -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) y += 1;
      const mag = Math.hypot(x, y);
      if (mag > 1) { x /= mag; y /= mag; }
      return { x, y };
    }

    return { keys, joy, axis };
  }

  // --- FX Pool (Particles + Floating Text + Shake) ---
  function createFx() {
    const particles = [];
    const texts = [];
    let shakeTime = 0;
    let shakeMag = 0;

    function burst(x, y, color, count = 12, speed = 130, size = 4) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.3 + Math.random() * 0.7) * speed;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color,
          size: size * (0.6 + Math.random() * 0.8)
        });
      }
    }

    function floatText(x, y, text, color = "#fff", size = 14) {
      texts.push({ x, y, vy: -42, text, color, size, life: 0.95, maxLife: 0.95 });
    }

    function shake(mag = 6, dur = 0.16) {
      shakeMag = Math.max(shakeMag, mag);
      shakeTime = Math.max(shakeTime, dur);
    }

    function update(dt) {
      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        if (shakeTime === 0) shakeMag = 0;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = texts.length - 1; i >= 0; i--) {
        const t = texts[i];
        t.y += t.vy * dt;
        t.life -= dt;
        if (t.life <= 0) texts.splice(i, 1);
      }
    }

    function draw(ctx) {
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      for (const t of texts) {
        ctx.globalAlpha = Math.min(1, t.life / 0.35);
        ctx.font = `bold ${t.size}px monospace`;
        ctx.textAlign = "center";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 3;
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    }

    function shakeOffset() {
      if (shakeTime <= 0) return { x: 0, y: 0 };
      return {
        x: (Math.random() - 0.5) * 2 * shakeMag,
        y: (Math.random() - 0.5) * 2 * shakeMag
      };
    }

    return { burst, floatText, shake, update, draw, shakeOffset };
  }

  // --- Toast Helper ---
  let toastTimer = null;
  function toast(el, msg) {
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function fmtNum(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e4) return (n / 1e3).toFixed(1) + "K";
    return Math.floor(n).toLocaleString("en-US");
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function preloadImages(srcMap) {
    const out = {};
    const promises = Object.entries(srcMap).map(([key, url]) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { out[key] = img; resolve(); };
      img.onerror = () => { out[key] = null; resolve(); };
      img.src = url;
    }));
    return Promise.all(promises).then(() => out);
  }

  // --- SimPC v4.0.0 Cloud Bridge & Subaccount Auth Overlay ---
  const cloud = (() => {
    const pendingReqs = new Map();
    let listenerBound = false;
    let currentGameId = null;
    let currentMode = "LOCAL"; // LOCAL | CLOUD | OFFLINE | CONFLICT | EXPIRED
    let boundUsername = "";
    let boundSessionId = "";
    let syncStatus = "LOCAL";
    let statusBadgeEl = null;
    let serverOffsetMs = 0;

    function hasNativeBridge() {
      return typeof window.SimPcNativeBridge !== "undefined" &&
        typeof window.SimPcNativeBridge.postMessage === "function";
    }

    function ensureBridgeListener() {
      if (listenerBound || !hasNativeBridge()) return;
      listenerBound = true;
      const prevHandler = window.SimPcNativeBridge.onmessage;
      window.SimPcNativeBridge.onmessage = (event) => {
        if (typeof prevHandler === "function") {
          try { prevHandler(event); } catch (_) {}
        }
        try {
          const msg = JSON.parse(typeof event === "string" ? event : event.data);
          const cb = pendingReqs.get(msg.reqId);
          if (cb) {
            pendingReqs.delete(msg.reqId);
            clearTimeout(cb.timer);
            cb.resolve(msg);
          }
        } catch (_) {}
      };
    }

    function call(method, payload = {}, timeoutMs = 15000) {
      if (!hasNativeBridge()) {
        return Promise.resolve({ ok: false, code: "NO_BRIDGE", error: "Đang chạy ngoài SimPC App" });
      }
      ensureBridgeListener();
      return new Promise((resolve) => {
        const reqId = uuid();
        const timer = setTimeout(() => {
          pendingReqs.delete(reqId);
          resolve({ ok: false, code: "TIMEOUT", error: "Hết thời gian chờ kết nối SimPC Cloud" });
        }, timeoutMs);
        pendingReqs.set(reqId, { resolve, timer });
        try {
          window.SimPcNativeBridge.postMessage(JSON.stringify({ reqId, method, payload }));
        } catch (err) {
          pendingReqs.delete(reqId);
          clearTimeout(timer);
          resolve({ ok: false, code: "BRIDGE_ERR", error: String(err) });
        }
      });
    }

    function parseRaw(res) {
      if (!res || !res.ok) return { ok: false, code: res?.code || "ERR", error: res?.error || "Lỗi không xác định" };
      if (res.rawData) {
        try {
          const parsed = JSON.parse(res.rawData);
          if (parsed && parsed.serverNow) {
            const srv = Date.parse(parsed.serverNow);
            if (!Number.isNaN(srv)) serverOffsetMs = srv - Date.now();
          }
          return { ok: true, data: parsed };
        } catch (e) {
          return { ok: false, code: "PARSE_ERR", error: String(e) };
        }
      }
      return { ok: true, data: res.data || res };
    }

    async function getMasterContext() {
      return parseRaw(await call("getMasterContext"));
    }

    async function listSubAccounts() {
      return parseRaw(await call("listSubAccounts"));
    }

    async function registerSubAccount(username, password) {
      return parseRaw(await call("registerSubAccount", { username, password }));
    }

    async function loginSubAccount(username, password, forceTakeover = false) {
      const r = parseRaw(await call("loginSubAccount", { username, password, forceTakeover }));
      if (r.ok && r.data) {
        currentMode = "CLOUD";
        boundUsername = r.data.username || username;
        boundSessionId = r.data.session_id || "";
        setSyncStatus("SYNCED");
      }
      return r;
    }

    async function resetSubAccountPassword(gameAccountId, newPassword) {
      return parseRaw(await call("resetSubAccountPassword", { gameAccountId, newPassword }));
    }

    async function loadState() {
      return parseRaw(await call("loadState"));
    }

    async function runRpc(fn, args = {}) {
      if (!boundSessionId) return { ok: false, code: "OFFLINE", error: "Chế độ Offline" };
      return parseRaw(await call("runRpc", { fn, args }));
    }

    function queueSnapshot(snapshot, immediate = false) {
      if (!boundSessionId || !hasNativeBridge()) return Promise.resolve({ ok: true, localOnly: true });
      setSyncStatus(immediate ? "SYNCING" : "LOCAL");
      return call("queueSnapshot", { snapshot, immediate }).then((res) => {
        if (res && res.syncStatus) setSyncStatus(res.syncStatus);
        return res;
      });
    }

    function setSyncStatus(st) {
      syncStatus = st || "LOCAL";
      if (!statusBadgeEl) return;
      statusBadgeEl.classList.remove("cloud-synced", "cloud-syncing", "cloud-offline", "cloud-conflict");
      const labelMap = {
        SYNCED: { cls: "cloud-synced", text: boundUsername ? `☁ ${boundUsername}` : "☁ Đã đồng bộ" },
        SYNCING: { cls: "cloud-syncing", text: "⟳ Đang lưu..." },
        LOCAL: { cls: "cloud-offline", text: boundUsername ? `● ${boundUsername}` : "💾 Lưu máy" },
        OFFLINE: { cls: "cloud-offline", text: "⚡ Offline" },
        CONFLICT: { cls: "cloud-conflict", text: "⚠ Xung đột Save" },
        EXPIRED: { cls: "cloud-conflict", text: "⚠ Phiên hết hạn" }
      };
      const cfg = labelMap[syncStatus] || labelMap.LOCAL;
      statusBadgeEl.classList.add(cfg.cls);
      statusBadgeEl.textContent = cfg.text;
    }

    function detectLegacySave(gameId) {
      const legacySlots = [];
      for (let s = 1; s <= 4; s++) {
        const key = `SimPC_v3_${gameId}_slot${s}`;
        const raw = localStorage.getItem(key);
        if (raw) {
          try { legacySlots.push({ slot: s, key, data: JSON.parse(raw) }); } catch (_) {}
        }
      }
      return legacySlots;
    }

    function injectAuthOverlayDom(gameTitle) {
      let backdrop = document.getElementById("simpcAuthBackdrop");
      if (backdrop) return backdrop;
      backdrop = document.createElement("div");
      backdrop.id = "simpcAuthBackdrop";
      backdrop.className = "modal-backdrop";
      backdrop.innerHTML = `
        <div class="modal-box" style="max-width:440px">
          <div class="modal-head">
            <h3 id="simpcAuthTitle">${gameTitle} • Đăng nhập SimPC</h3>
            <span id="simpcMasterChip" class="cloud-pill">Kiểm tra...</span>
          </div>
          <div id="simpcAuthBody"></div>
        </div>
      `;
      const root = document.getElementById("gameRoot") || document.body;
      root.appendChild(backdrop);
      return backdrop;
    }

    function initSessionOverlay({ gameId, gameTitle, onCloudStateLoaded, onPlayOffline, onEvent }) {
      currentGameId = gameId;
      statusBadgeEl = document.querySelector("[data-cloud-badge]");
      setSyncStatus(hasNativeBridge() ? "SYNCING" : "OFFLINE");

      const backdrop = injectAuthOverlayDom(gameTitle);
      const bodyEl = backdrop.querySelector("#simpcAuthBody");
      const chipEl = backdrop.querySelector("#simpcMasterChip");

      let activeTab = "login"; // login | register | reset
      let cachedAccounts = [];
      let selectedAccId = "";
      let lastUsername = localStorage.getItem(`SimPC_v4_lastUser_${gameId}`) || "";

      if (statusBadgeEl) {
        statusBadgeEl.addEventListener("click", () => openOverlay());
      }

      window.addEventListener("simpc-cloud-event", async (e) => {
        const detail = e.detail || {};
        if (detail.type === "SYNCED") setSyncStatus("SYNCED");
        else if (detail.type === "SAVE_CONFLICT") {
          setSyncStatus("CONFLICT");
          showConflictModal();
        } else if (detail.type === "SESSION_EXPIRED") {
          setSyncStatus("EXPIRED");
          boundSessionId = "";
          openOverlay("Phiên đăng nhập đã bị thay thế hoặc hết hạn. Vui lòng đăng nhập lại.");
        } else if (detail.type === "MASTER_SIGNED_IN" || detail.type === "MASTER_SIGNED_OUT") {
          if (backdrop.classList.contains("open")) render();
        }
        if (typeof onEvent === "function") onEvent(detail);
      });

      function showConflictModal() {
        bodyEl.innerHTML = `
          <div class="auth-err">Dữ liệu tài khoản <b>${boundUsername}</b> vừa được cập nhật mới hơn trên thiết bị/tab khác. Hãy tải lại bản Cloud mới nhất để tránh ghi đè.</div>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button id="btnReloadCloudState" class="btn btn-blue">Tải bản mới nhất từ Cloud</button>
          </div>
        `;
        backdrop.classList.add("open");
        bodyEl.querySelector("#btnReloadCloudState").onclick = async () => {
          const res = await loadState();
          if (res.ok) {
            backdrop.classList.remove("open");
            setSyncStatus("SYNCED");
            onCloudStateLoaded(res.data, boundUsername);
          }
        };
      }

      async function showLegacyImportIfAvailable(stateData) {
        const legacy = detectLegacySave(gameId);
        const importedFlagKey = `SimPC_v4_imported_${gameId}_${boundUsername}`;
        if (!legacy.length || localStorage.getItem(importedFlagKey)) return false;
        const pick = legacy[0];
        return new Promise((resolve) => {
          bodyEl.innerHTML = `
            <div style="font-size:12px;line-height:1.45;margin-bottom:10px">
              Phát hiện dữ liệu offline cũ (<b>Slot #${pick.slot}</b>). Bạn có muốn chuyển nhân vật & tài nguyên (theo trần hợp lệ v4) lên Cloud cho nick <b>${boundUsername}</b> không? (Chỉ nhập 1 lần/nick)
            </div>
            <div id="simpcLegacyErr" class="auth-err" style="display:none"></div>
            <div style="display:flex;gap:8px;justify-content:flex-end">
              <button id="btnSkipLegacy" class="btn">Bỏ qua</button>
              <button id="btnDoLegacy" class="btn btn-green">Nhập lên Cloud</button>
            </div>
          `;
          bodyEl.querySelector("#btnSkipLegacy").onclick = () => {
            localStorage.setItem(importedFlagKey, "skipped");
            resolve(false);
          };
          bodyEl.querySelector("#btnDoLegacy").onclick = async () => {
            const btn = bodyEl.querySelector("#btnDoLegacy");
            btn.disabled = true;
            btn.textContent = "Đang nhập...";
            const impRes = await runRpc("rpc_import_legacy_save", {
              p_legacy_slot: pick.slot,
              p_payload: pick.data,
              p_operation_id: uuid()
            });
            if (impRes.ok) {
              localStorage.setItem(importedFlagKey, "done");
              resolve(true);
            } else {
              const errEl = bodyEl.querySelector("#simpcLegacyErr");
              errEl.style.display = "block";
              errEl.textContent = impRes.error || "Không thể nhập dữ liệu cũ";
              btn.disabled = false;
              btn.textContent = "Thử lại";
            }
          };
        });
      }

      async function completeCloudLogin(resData, username) {
        localStorage.setItem(`SimPC_v4_lastUser_${gameId}`, username);
        lastUsername = username;
        let state = resData.state || resData;
        const didImport = await showLegacyImportIfAvailable(state);
        if (didImport) {
          const fresh = await loadState();
          if (fresh.ok) state = fresh.data;
        }
        backdrop.classList.remove("open");
        setSyncStatus("SYNCED");
        onCloudStateLoaded(state, username);
      }

      async function render(errMsg = "", bridgeRetry = 0) {
        if (!hasNativeBridge()) {
          if (window.location.hostname === "appassets.androidplatform.net" && bridgeRetry < 4) {
            bodyEl.innerHTML = `<div style="padding:10px 0;font-size:12px;color:#94a3b8">⟳ Đang kết nối cầu nối SimPC...</div>`;
            setTimeout(() => render(errMsg, bridgeRetry + 1), 100);
            return;
          }
          chipEl.textContent = "Browser Preview";
          bodyEl.innerHTML = `
            <p style="font-size:12px;color:#cbd5e1;margin:0 0 10px">
              Đang chạy ngoài môi trường APK SimPC (không có cầu nối Native Bridge). Bạn có thể chơi bản lưu trên trình duyệt ngay bây giờ.
            </p>
            <button id="btnPlayLocalNow" class="btn btn-green" style="width:100%;padding:9px">Chơi Offline (Local)</button>
          `;
          bodyEl.querySelector("#btnPlayLocalNow").onclick = () => {
            backdrop.classList.remove("open");
            setSyncStatus("OFFLINE");
            onPlayOffline();
          };
          return;
        }

        bodyEl.innerHTML = `<div style="padding:12px 0;font-size:12px;color:#94a3b8">⟳ Đang tải thông tin tài khoản SimPC Cloud...</div>`;

        let ctxRes;
        try {
          ctxRes = await getMasterContext();
        } catch (err) {
          ctxRes = { ok: false, error: String(err) };
        }
        const ctx = ctxRes.ok ? ctxRes.data : { loggedIn: false, displayName: "Chưa đăng nhập" };
        chipEl.textContent = ctx.loggedIn ? `Master: ${ctx.displayName}` : "Chưa đăng nhập Master";

        if (!ctx.loggedIn) {
          bodyEl.innerHTML = `
            <p style="font-size:12px;color:#cbd5e1;line-height:1.45;margin:0 0 10px">
              Hãy đăng nhập <b>Tài khoản lớn SimPC</b> để đồng bộ mọi nick game lên Cloud PostgreSQL, chống mất save và mở cùng lúc nhiều nick ở nhiều tab!
            </p>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button id="btnOpenMasterAuth" class="btn btn-blue" style="padding:9px;font-size:12px">🔐 Đăng nhập / Tạo Tài khoản SimPC</button>
              <button id="btnPlayGuestOffline" class="btn" style="padding:8px">⚡ Chơi Offline tạm (Lưu trên máy)</button>
            </div>
          `;
          bodyEl.querySelector("#btnOpenMasterAuth").onclick = () => call("openMasterAuth");
          bodyEl.querySelector("#btnPlayGuestOffline").onclick = () => {
            backdrop.classList.remove("open");
            setSyncStatus("OFFLINE");
            onPlayOffline();
          };
          return;
        }

        let listRes;
        try {
          listRes = await listSubAccounts();
        } catch (err) {
          listRes = { ok: false, error: String(err) };
        }
        cachedAccounts = (listRes.ok && listRes.data && Array.isArray(listRes.data.accounts)) ? listRes.data.accounts : [];
        if (!selectedAccId && cachedAccounts.length) {
          const match = cachedAccounts.find((a) => a.username === lastUsername) || cachedAccounts[0];
          selectedAccId = match.id;
          lastUsername = match.username;
        }

        const quotaHtml = `<div style="font-size:11px;color:#94a3b8;margin-bottom:8px">Nick game của bạn: <b>${cachedAccounts.length}/${ctx.maxAccountsPerGame || 5}</b> • Chế độ: <b>${ctx.role || "PLAYER"}</b></div>`;
        const errHtml = errMsg ? `<div class="auth-err">${errMsg}</div>` : "";
        const tabsHtml = `
          <div class="auth-tabs">
            <button data-tab="login" class="btn ${activeTab === "login" ? "btn-blue" : ""}">Đăng nhập Nick</button>
            <button data-tab="register" class="btn ${activeTab === "register" ? "btn-green" : ""}">Tạo Nick Mới</button>
            ${cachedAccounts.length ? `<button data-tab="reset" class="btn ${activeTab === "reset" ? "btn-amber" : ""}">Đổi MK</button>` : ""}
          </div>
        `;

        let formHtml = "";
        if (activeTab === "login") {
          const listItems = cachedAccounts.length ? `
            <div class="sub-acc-list">
              ${cachedAccounts.map((acc) => `
                <div class="sub-acc-item ${acc.id === selectedAccId ? "selected" : ""}" data-acc-id="${acc.id}" data-acc-user="${acc.username}">
                  <div>
                    <div style="font-weight:700;font-size:12px;color:#f8fafc">${acc.username}</div>
                    <div style="font-size:10px;color:#94a3b8">${acc.status === "BANNED" ? "🚫 Đã khóa" : "✅ Sẵn sàng"}</div>
                  </div>
                  <span style="font-size:10px;color:#38bdf8">Chọn</span>
                </div>
              `).join("")}
            </div>` : `<div style="font-size:11px;color:#fbbf24;margin-bottom:8px">Bạn chưa có nick nào trong game này. Hãy bấm <b>Tạo Nick Mới</b>!</div>`;

          formHtml = `
            ${listItems}
            <input id="inpSubUser" class="auth-input" placeholder="Tên đăng nhập (4-20 ký tự a-z, 0-9, _)" value="${lastUsername}" autocomplete="username" />
            <input id="inpSubPass" type="password" class="auth-input" placeholder="Mật khẩu nick con (tối thiểu 6 ký tự)" autocomplete="current-password" />
            <div style="display:flex;gap:8px">
              <button id="btnSubLogin" class="btn btn-green" style="flex:1;padding:9px">Vào Game (Cloud)</button>
              <button id="btnSubTakeover" class="btn btn-amber" style="display:none;padding:9px">Chiếm phiên & Vào</button>
              <button id="btnSubOffline" class="btn" style="padding:9px">Offline</button>
            </div>
          `;
        } else if (activeTab === "register") {
          formHtml = `
            <input id="inpRegUser" class="auth-input" placeholder="Tên nick mới (4-20 ký tự thường, số, _)" />
            <input id="inpRegPass" type="password" class="auth-input" placeholder="Mật khẩu (tối thiểu 6 ký tự)" />
            <button id="btnSubRegister" class="btn btn-green" style="width:100%;padding:9px">Tạo Nick & Vào Game Ngay</button>
          `;
        } else {
          const opts = cachedAccounts.map((a) => `<option value="${a.id}" ${a.id === selectedAccId ? "selected" : ""}>${a.username}</option>`).join("");
          formHtml = `
            <select id="selResetAcc" class="auth-input">${opts}</select>
            <input id="inpResetPass" type="password" class="auth-input" placeholder="Mật khẩu mới (>= 6 ký tự)" />
            <button id="btnSubReset" class="btn btn-amber" style="width:100%;padding:9px">Cập nhật mật khẩu nick</button>
          `;
        }

        bodyEl.innerHTML = quotaHtml + tabsHtml + errHtml + formHtml;

        bodyEl.querySelectorAll("[data-tab]").forEach((btn) => {
          btn.onclick = () => { activeTab = btn.dataset.tab; render(); };
        });

        bodyEl.querySelectorAll(".sub-acc-item").forEach((row) => {
          row.onclick = () => {
            selectedAccId = row.dataset.accId;
            lastUsername = row.dataset.accUser;
            const uInp = bodyEl.querySelector("#inpSubUser");
            if (uInp) uInp.value = lastUsername;
            bodyEl.querySelectorAll(".sub-acc-item").forEach((r) => r.classList.toggle("selected", r === row));
          };
        });

        if (activeTab === "login") {
          const doLogin = async (forceTakeover = false) => {
            const u = (bodyEl.querySelector("#inpSubUser").value || "").trim().toLowerCase();
            const p = bodyEl.querySelector("#inpSubPass").value || "";
            if (!u || !p) { render("Vui lòng nhập đủ tên đăng nhập và mật khẩu."); return; }
            const btn = bodyEl.querySelector("#btnSubLogin");
            btn.disabled = true; btn.textContent = "Đang vào...";
            const res = await loginSubAccount(u, p, forceTakeover);
            if (res.ok) {
              await completeCloudLogin(res.data, res.data.username || u);
            } else if ((res.error || "").includes("cửa sổ/thiết bị khác") || res.code === "ACCOUNT_IN_USE") {
              btn.disabled = false; btn.textContent = "Vào Game (Cloud)";
              const tBtn = bodyEl.querySelector("#btnSubTakeover");
              tBtn.style.display = "inline-block";
              tBtn.onclick = () => doLogin(true);
              const errBox = document.createElement("div");
              errBox.className = "auth-err";
              errBox.textContent = "Nick này đang mở ở nơi khác! Bấm 'Chiếm phiên & Vào' để đá phiên cũ.";
              bodyEl.insertBefore(errBox, bodyEl.querySelector("#inpSubUser"));
            } else {
              render(res.error || "Đăng nhập thất bại.");
            }
          };
          bodyEl.querySelector("#btnSubLogin").onclick = () => doLogin(false);
          bodyEl.querySelector("#btnSubOffline").onclick = () => {
            backdrop.classList.remove("open");
            setSyncStatus("OFFLINE");
            onPlayOffline();
          };
        } else if (activeTab === "register") {
          bodyEl.querySelector("#btnSubRegister").onclick = async () => {
            const u = (bodyEl.querySelector("#inpRegUser").value || "").trim().toLowerCase();
            const p = bodyEl.querySelector("#inpRegPass").value || "";
            if (!/^[a-z0-9_]{4,20}$/.test(u)) { render("Tên đăng nhập phải dài 4-20 ký tự (a-z, 0-9, _)."); return; }
            if (p.length < 6) { render("Mật khẩu phải từ 6 ký tự trở lên."); return; }
            const btn = bodyEl.querySelector("#btnSubRegister");
            btn.disabled = true; btn.textContent = "Đang tạo...";
            const regRes = await registerSubAccount(u, p);
            if (!regRes.ok) { render(regRes.error || "Không tạo được nick."); return; }
            const logRes = await loginSubAccount(u, p, true);
            if (logRes.ok) await completeCloudLogin(logRes.data, u);
            else render(logRes.error || "Tạo nick xong nhưng lỗi đăng nhập.");
          };
        } else if (activeTab === "reset") {
          bodyEl.querySelector("#btnSubReset").onclick = async () => {
            const accId = bodyEl.querySelector("#selResetAcc").value;
            const np = bodyEl.querySelector("#inpResetPass").value || "";
            if (np.length < 6) { render("Mật khẩu mới tối thiểu 6 ký tự."); return; }
            const res = await resetSubAccountPassword(accId, np);
            if (res.ok) { activeTab = "login"; render(); }
            else render(res.error || "Đổi mật khẩu thất bại.");
          };
        }
      }

      function openOverlay(msg = "") {
        backdrop.classList.add("open");
        render(msg);
      }

      openOverlay();
      return { openOverlay, setSyncStatus };
    }

    return {
      hasNativeBridge,
      getMasterContext,
      listSubAccounts,
      registerSubAccount,
      loginSubAccount,
      resetSubAccountPassword,
      loadState,
      runRpc,
      queueSnapshot,
      setSyncStatus,
      initSessionOverlay,
      isCloudActive: () => currentMode === "CLOUD" && !!boundSessionId,
      getUsername: () => boundUsername,
      serverNowMs: () => Date.now() + serverOffsetMs
    };
  })();

  return {
    slot,
    sfx,
    setMuted: (m) => { muted = !!m; },
    isMuted: () => muted,
    save,
    load,
    clearSave,
    setupCanvas,
    createInput,
    createFx,
    toast,
    fmtNum,
    uuid,
    preloadImages,
    cloud
  };
})();

