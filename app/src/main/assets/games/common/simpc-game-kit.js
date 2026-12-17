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
    fmtNum
  };
})();

