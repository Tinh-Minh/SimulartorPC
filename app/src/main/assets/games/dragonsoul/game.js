(function () {
  const Kit = window.SimPcKit;
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const view = Kit.setupCanvas(canvas);
  const input = Kit.createInput(document.getElementById("touchPad"), document.getElementById("touchKnob"));
  const fx = Kit.createFx();
  const toastEl = document.getElementById("toast");

  const MAP_W = 1480;
  const GROUND_Y = 330;

  // --- 3 Classic NRO Planets ---
  const PLANETS = {
    earth: { name: "Trái Đất", suit: "#f97316", skin: "#fed7aa", beamColor: "#38bdf8", skills: ["Đấm Dragon", "Kamejoko", "Thái Dương", "Kênh Khi"] },
    namek: { name: "Namek", suit: "#e2e8f0", skin: "#4ade80", beamColor: "#facc15", skills: ["Đấm Demon", "Masenko", "Trị Thương", "Liên Hoàn"] },
    saiyan: { name: "Xayda", suit: "#1e3a8a", skin: "#fed7aa", beamColor: "#a78bfa", skills: ["Đấm Galick", "Atomic", "Tái Tạo", "Siêu Xayda"] }
  };

  // --- 6 Connected Classic NRO Maps ---
  const MAPS = [
    { id: 0, name: "Làng Aru", sky1: "#1d4ed8", sky2: "#7dd3fc", hill: "#22c55e", ground: "#15803d", hasBeanTree: true, mob: { name: "Khủng Long", hp: 140, atk: 8, sm: 95, gold: 45, color: "#10b981" }, boss: null },
    { id: 1, name: "Đồi Hoa Cúc", sky1: "#2563eb", sky2: "#93c5fd", hill: "#4ade80", ground: "#16a34a", hasBeanTree: false, mob: { name: "Lợn Lòi", hp: 420, atk: 22, sm: 290, gold: 120, color: "#d97706" }, boss: null },
    { id: 2, name: "Rừng Nấm", sky1: "#0f766e", sky2: "#5eead4", hill: "#166534", ground: "#14532d", hasBeanTree: false, mob: { name: "Khỉ Đột", hp: 1400, atk: 58, sm: 950, gold: 320, color: "#a855f7" }, boss: null },
    { id: 3, name: "Thung Lũng Tre", sky1: "#155e75", sky2: "#67e8f9", hill: "#047857", ground: "#065f46", hasBeanTree: false, mob: { name: "Quỷ Đá", hp: 4800, atk: 145, sm: 3200, gold: 880, color: "#64748b" }, boss: { name: "Siêu Broly", hp: 28000, atk: 340, sm: 18000, gold: 4500, gem: 8, color: "#22c55e" } },
    { id: 4, name: "Đảo Kame", sky1: "#0284c7", sky2: "#bae6fd", hill: "#fbbf24", ground: "#d97706", hasBeanTree: true, mob: { name: "Rùa Chiến", hp: 14500, atk: 320, sm: 9500, gold: 2200, color: "#0ea5e9" }, boss: { name: "Fide Đại Đế", hp: 95000, atk: 760, sm: 58000, gold: 12000, gem: 18, color: "#c084fc" } },
    { id: 5, name: "Hành Tinh Vegeta", sky1: "#450a0a", sky2: "#991b1b", hill: "#7f1d1d", ground: "#451a03", hasBeanTree: false, mob: { name: "Lính Fide", hp: 46000, atk: 780, sm: 32000, gold: 6500, color: "#ef4444" }, boss: { name: "Xên Bọ Hung", hp: 320000, atk: 1850, sm: 210000, gold: 38000, gem: 40, color: "#10b981" } }
  ];

  // --- Authentic NRO Gear & Costumes ---
  const SHOP_ITEMS = [
    { id: "ao_vai", slot: "ao", name: "Áo Vải Thô", hp: 180, ki: 0, atk: 0, def: 8, price: 300 },
    { id: "ao_giap", slot: "ao", name: "Áo Giáp Xayda", hp: 1800, ki: 0, atk: 0, def: 65, price: 4500 },
    { id: "ao_than", slot: "ao", name: "Áo Thần Linh", hp: 14000, ki: 2000, atk: 0, def: 320, price: 45000 },
    { id: "gang_da", slot: "gang", name: "Găng Da", hp: 0, ki: 0, atk: 32, def: 0, price: 400 },
    { id: "gang_vang", slot: "gang", name: "Găng Hoàng Kim", hp: 0, ki: 0, atk: 320, def: 0, price: 6500 },
    { id: "gang_than", slot: "gang", name: "Găng Hủy Diệt", hp: 0, ki: 0, atk: 2400, def: 0, price: 60000 },
    { id: "rada_1", slot: "rada", name: "Rađa Dò Chiến Lực", hp: 250, ki: 250, atk: 45, def: 15, price: 1200 },
    { id: "rada_vip", slot: "rada", name: "Rađa Cấp 12 (VIP)", hp: 4500, ki: 4500, atk: 650, def: 110, price: 24000 },
    { id: "ct_goku", slot: "ct", name: "Cải Trang Chiến Binh (x1.5 TNSM)", hp: 1500, ki: 1500, atk: 250, def: 40, price: 25, gem: true },
    { id: "ct_ssj", slot: "ct", name: "Cải Trang Thần Vũ Trụ (x2.5 TNSM)", hp: 12000, ki: 12000, atk: 1800, def: 280, price: 90, gem: true }
  ];

  // --- Independent Multi-Slot Save State (?slot=1..4) ---
  const S = Kit.load("dragonsoul", {
    created: false,
    planet: "earth",
    mapId: 0,
    x: 240, y: GROUND_Y,
    sm: 1500,
    tn: 800,
    gold: 600,
    gem: 25,
    baseHp: 220,
    baseKi: 160,
    baseAtk: 24,
    baseDef: 5,
    critChance: 6,
    beans: 6,
    treeBeans: 4,
    gear: { ao: null, gang: null, rada: null, ct: null },
    stars: 0,
    x2BuffSec: 0,
    dragonBalls: [0, 0, 0, 0, 0, 0, 0], // 1★..7★
    hasDisciple: false,
    discipleSm: 2000,
    autoFarm: false
  });

  function totalStats() {
    let hp = S.baseHp, ki = S.baseKi, atk = S.baseAtk, def = S.baseDef, tnsmMult = 1.0;
    for (const k of ["ao", "gang", "rada", "ct"]) {
      const item = SHOP_ITEMS.find((i) => i.id === S.gear[k]);
      if (item) {
        hp += item.hp; ki += item.ki; atk += item.atk; def += item.def;
        if (item.id === "ct_goku") tnsmMult *= 1.5;
        if (item.id === "ct_ssj") tnsmMult *= 2.5;
      }
    }
    const starBonus = 1 + S.stars * 0.14;
    hp = Math.floor(hp * starBonus);
    atk = Math.floor(atk * starBonus);
    if (transformTimer > 0) { hp = Math.floor(hp * 2); atk = Math.floor(atk * 2); }
    if (S.x2BuffSec > 0) tnsmMult *= 2.0;
    return { maxHp: hp, maxKi: ki, atk, def, crit: S.critChance, tnsmMult };
  }

  let transformTimer = 0;
  let shenronTimer = 0;
  let curHp = totalStats().maxHp;
  let curKi = totalStats().maxKi;
  let vy = 0, facing = 1;
  let disciple = { x: S.x - 45, y: S.y - 30, atkCd: 0 };
  const cds = { s1: 0, s2: 0, s3: 0, s4: 0 };
  const beams = [];
  const drops = [];
  let mobs = [];

  // Show planet chooser for brand-new account slot
  if (!S.created) {
    document.getElementById("planetTitle").textContent = `Chọn Hành Tinh cho Acc #${Kit.slot}`;
    document.getElementById("planetModal").classList.add("open");
  }
  window.__nroPickPlanet = (p) => {
    S.planet = p;
    S.created = true;
    curHp = totalStats().maxHp;
    curKi = totalStats().maxKi;
    Kit.save("dragonsoul", S);
    document.getElementById("planetModal").classList.remove("open");
    Kit.sfx.levelUp();
    updateHud();
    Kit.toast(toastEl, `Chào mừng chiến binh ${PLANETS[p].name} (Acc #${Kit.slot})!`);
  };

  function loadMap(mapId, spawnRight = false) {
    S.mapId = Math.max(0, Math.min(MAPS.length - 1, mapId));
    const m = MAPS[S.mapId];
    S.x = spawnRight ? MAP_W - 140 : 140;
    S.y = GROUND_Y;
    disciple.x = S.x - 40; disciple.y = S.y - 26;
    beams.length = 0; drops.length = 0;
    mobs = [];
    for (let i = 0; i < 5; i++) {
      const mx = 340 + i * 200;
      mobs.push({
        isBoss: false, name: m.mob.name, hp: m.mob.hp, maxHp: m.mob.hp,
        atk: m.mob.atk, sm: m.mob.sm, gold: m.mob.gold, gem: 0, color: m.mob.color,
        x: mx, y: GROUND_Y, homeX: mx, dir: i % 2 ? 1 : -1, dead: 0, atkCd: 0, stun: 0
      });
    }
    if (m.boss) {
      mobs.push({
        isBoss: true, name: m.boss.name, hp: m.boss.hp, maxHp: m.boss.hp,
        atk: m.boss.atk, sm: m.boss.sm, gold: m.boss.gold, gem: m.boss.gem || 5, color: m.boss.color,
        x: 980, y: GROUND_Y, homeX: 980, dir: -1, dead: 0, atkCd: 0, stun: 0
      });
    }
    Kit.save("dragonsoul", S);
    updateHud();
    Kit.toast(toastEl, `Đã đến: ${m.name}`);
  }
  loadMap(S.mapId);

  // --- Combat & Authentic NRO SM/TN Gain ---
  function findNearestMob(maxDist = 600) {
    let best = null, bestD = maxDist;
    for (const mb of mobs) {
      if (mb.dead > 0) continue;
      const d = Math.hypot(mb.x - S.x, mb.y - S.y);
      if (d < bestD) { best = mb; bestD = d; }
    }
    return best;
  }

  function hitMob(mb, rawDmg, color, stunSec = 0, byDisciple = false) {
    if (mb.dead > 0) return;
    const st = totalStats();
    const isCrit = Math.random() * 100 < st.crit;
    const dmg = Math.max(4, Math.floor(rawDmg * (isCrit ? 2.0 : 1.0) * (0.9 + Math.random() * 0.2)));
    mb.hp -= dmg;
    if (stunSec > 0) mb.stun = Math.max(mb.stun, stunSec);

    // Classic NRO: EVERY hit grants Sức Mạnh & Tiềm Năng!
    const smGain = Math.max(8, Math.floor((mb.sm * 0.22) * st.tnsmMult));
    S.sm += smGain;
    S.tn += smGain;
    if (byDisciple) S.discipleSm += Math.floor(smGain * 0.6);

    fx.floatText(mb.x, mb.y - 36, isCrit ? `★${Kit.fmtNum(dmg)}` : Kit.fmtNum(dmg), isCrit ? "#fde047" : "#f8fafc", isCrit ? 15 : 12);
    fx.floatText(S.x, S.y - 48, `+${Kit.fmtNum(smGain)} TNSM`, "#4ade80", 10);
    fx.burst(mb.x, mb.y - 16, color, isCrit ? 12 : 7, 110);
    if (isCrit) Kit.sfx.crit(); else Kit.sfx.hit();

    if (mb.hp <= 0) {
      mb.hp = 0;
      mb.dead = mb.isBoss ? 14 : 4.2;
      drops.push({ type: "gold", amount: mb.gold, x: mb.x - 10, y: GROUND_Y - 6, life: 22 });
      if (mb.gem > 0 || Math.random() < 0.14) {
        drops.push({ type: "gem", amount: mb.gem || 1, x: mb.x + 12, y: GROUND_Y - 6, life: 22 });
      }
      // Dragon Ball drop chance (higher on Bosses & higher maps!)
      const dbChance = mb.isBoss ? 0.85 : 0.14;
      if (Math.random() < dbChance) {
        const star = mb.isBoss ? Math.floor(Math.random() * 7) : Math.floor(Math.random() * Math.min(7, S.mapId + 3));
        drops.push({ type: "db", star, x: mb.x, y: GROUND_Y - 12, life: 28 });
      }
      if (mb.isBoss) {
        fx.shake(10, 0.3);
        Kit.sfx.levelUp();
        Kit.toast(toastEl, `Hạ Boss ${mb.name}! Rơi Vàng, Ngọc Xanh & Ngọc Rồng!`);
      }
      Kit.save("dragonsoul", S);
    }
  }

  function eatBean() {
    if (S.beans <= 0) {
      if (S.treeBeans > 0) { S.beans += S.treeBeans; S.treeBeans = 0; }
      else { Kit.toast(toastEl, "Hết Đậu Thần! Chờ Cây Đậu kết hạt hoặc mua thêm."); return; }
    }
    const st = totalStats();
    S.beans--;
    curHp = st.maxHp;
    curKi = st.maxKi;
    Kit.sfx.heal();
    fx.burst(S.x, S.y - 18, "#10b981", 16, 130);
    fx.floatText(S.x, S.y - 42, "ĐẬU THẦN FULL HP/KI!", "#4ade80", 12);
    Kit.save("dragonsoul", S);
    updateHud();
  }

  function castSkill(num) {
    const st = totalStats();
    const pl = PLANETS[S.planet] || PLANETS.earth;
    const tgt = findNearestMob(460);
    if (tgt) facing = tgt.x >= S.x ? 1 : -1;

    if (num === 1) {
      if (cds.s1 > 0) return;
      cds.s1 = 0.28;
      if (tgt && Math.hypot(tgt.x - S.x, tgt.y - S.y) < 95) {
        hitMob(tgt, st.atk * 1.15, "#fbbf24");
      } else {
        // Quick dash punch forward
        S.x = Math.max(40, Math.min(MAP_W - 40, S.x + facing * 36));
        Kit.sfx.hit();
      }
    } else if (num === 2) {
      if (cds.s2 > 0) return;
      const cost = Math.max(12, Math.floor(st.maxKi * 0.09));
      if (curKi < cost) { Kit.toast(toastEl, "Hết KI! Bấm E ăn Đậu Thần."); return; }
      curKi -= cost; cds.s2 = 1.2;
      Kit.sfx.beam();
      const tx = tgt ? tgt.x : S.x + facing * 300;
      const ty = tgt ? tgt.y - 18 : S.y - 18;
      const dx = tx - S.x, dy = ty - (S.y - 18), d = Math.hypot(dx, dy) || 1;
      beams.push({ x: S.x + facing * 18, y: S.y - 18, vx: (dx / d) * 560, vy: (dy / d) * 560, dmg: st.atk * 2.1, r: 14, color: pl.beamColor, life: 1.0, pierce: false });
    } else if (num === 3) {
      if (cds.s3 > 0) return;
      cds.s3 = 7.0;
      if (S.planet === "earth") {
        // Thái Dương Hạ San — flash stuns all nearby mobs!
        fx.shake(7, 0.2); fx.burst(S.x, S.y - 20, "#fef08a", 24, 220);
        mobs.forEach((m) => { if (m.dead <= 0 && Math.abs(m.x - S.x) < 280) m.stun = 3.5; });
        fx.floatText(S.x, S.y - 46, "THÁI DƯƠNG HẠ SAN!", "#fef08a", 13);
        Kit.sfx.beam();
      } else {
        // Namek Trị Thương / Xayda Tái Tạo Năng Lượng
        curHp = Math.min(st.maxHp, curHp + Math.floor(st.maxHp * 0.55));
        curKi = Math.min(st.maxKi, curKi + Math.floor(st.maxKi * 0.55));
        Kit.sfx.heal();
        fx.burst(S.x, S.y - 16, "#4ade80", 18);
        fx.floatText(S.x, S.y - 46, S.planet === "namek" ? "TRỊ THƯƠNG!" : "TÁI TẠO NĂNG LƯỢNG!", "#4ade80", 12);
      }
    } else if (num === 4) {
      if (cds.s4 > 0) return;
      const cost = Math.max(25, Math.floor(st.maxKi * 0.22));
      if (curKi < cost) { Kit.toast(toastEl, "Không đủ KI cho Tuyệt kỹ!"); return; }
      curKi -= cost; cds.s4 = 10.5;
      Kit.sfx.beam(); fx.shake(11, 0.35);

      if (S.planet === "saiyan") {
        transformTimer = 25;
        const nextSt = totalStats();
        curHp = nextSt.maxHp;
        fx.burst(S.x, S.y - 20, "#fde047", 30, 220, 6);
        fx.floatText(S.x, S.y - 54, "SIÊU XAYDA x2 SĐ & HP!", "#fde047", 14);
      } else if (S.planet === "namek") {
        for (let i = -2; i <= 2; i++) {
          beams.push({ x: S.x + facing * 16, y: S.y - 20, vx: facing * 520, vy: i * 55, dmg: st.atk * 1.9, r: 12, color: "#facc15", life: 0.9, pierce: true });
        }
        fx.floatText(S.x, S.y - 50, "LIÊN HOÀN CHƯỞNG!", "#facc15", 13);
      } else {
        // Quả Cầu Kênh Khi
        const tx = tgt ? tgt.x : S.x + facing * 260;
        const dx = tx - S.x, dy = (GROUND_Y - 20) - (S.y - 50), d = Math.hypot(dx, dy) || 1;
        beams.push({ x: S.x, y: S.y - 50, vx: (dx / d) * 380, vy: (dy / d) * 380, dmg: st.atk * 4.5, r: 30, color: "#38bdf8", life: 1.4, pierce: true });
        fx.floatText(S.x, S.y - 60, "QUẢ CẦU KÊNH KHI!", "#38bdf8", 14);
      }
    }
  }

  // --- Modals (Chỉ số TN, Hành trang/Shop/Ép sao, Bản đồ, Gọi Rồng Thần) ---
  const modal = document.getElementById("modal");
  function openModal(title, html) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = html;
    modal.classList.add("open");
  }
  document.getElementById("btnCloseModal").onclick = () => modal.classList.remove("open");

  document.getElementById("btnStats").onclick = () => {
    window.__nroAdd = (stat, count) => {
      for (let i = 0; i < count; i++) {
        const cost = stat === "hp" ? Math.floor(S.baseHp * 1.2) : stat === "ki" ? Math.floor(S.baseKi * 1.2) : stat === "atk" ? Math.floor(S.baseAtk * 18) : stat === "def" ? Math.floor(500 + S.baseDef * 90) : Math.floor(1500 + S.critChance * 900);
        if (S.tn < cost) break;
        S.tn -= cost;
        if (stat === "hp") S.baseHp += 40;
        else if (stat === "ki") S.baseKi += 35;
        else if (stat === "atk") S.baseAtk += 5;
        else if (stat === "def") S.baseDef += 3;
        else if (stat === "crit" && S.critChance < 65) S.critChance += 1;
      }
      Kit.sfx.coin(); Kit.save("dragonsoul", S); updateHud();
      document.getElementById("btnStats").click();
    };
    const st = totalStats();
    const rows = [
      ["hp", "HP Gốc", S.baseHp, Math.floor(S.baseHp * 1.2)],
      ["ki", "KI Gốc", S.baseKi, Math.floor(S.baseKi * 1.2)],
      ["atk", "Sức Đánh Gốc", S.baseAtk, Math.floor(S.baseAtk * 18)],
      ["def", "Giáp", S.baseDef, Math.floor(500 + S.baseDef * 90)],
      ["crit", "Chí Mạng (%)", S.critChance + "%", Math.floor(1500 + S.critChance * 900)]
    ];
    const html = `<div style="margin-bottom:8px;font-family:monospace;font-size:11px;color:#fde047;">Tiềm Năng hiện có: <b>${Kit.fmtNum(S.tn)}</b> • Tổng SĐ: <b style="color:#f87171;">${Kit.fmtNum(st.atk)}</b> • Tổng HP: <b style="color:#4ade80;">${Kit.fmtNum(st.maxHp)}</b></div>` +
      rows.map(([k, lbl, val, cost]) => `
        <div class="item-card" style="margin-bottom:5px;">
          <div class="hud-row" style="justify-content:space-between;">
            <div><b>${lbl}:</b> <span style="color:#38bdf8;font-family:monospace;">${val}</span> <span style="font-size:10px;color:#94a3b8;">(${Kit.fmtNum(cost)} TN)</span></div>
            <div class="hud-row">
              <button class="btn btn-green" onclick="window.__nroAdd('${k}',1)">+1</button>
              <button class="btn btn-blue" onclick="window.__nroAdd('${k}',10)">+10</button>
              <button class="btn btn-amber" onclick="window.__nroAdd('${k}',50)">+50</button>
            </div>
          </div>
        </div>`).join("");
    openModal(`Cộng Chỉ Số Tiềm Năng (Acc #${Kit.slot})`, html);
  };

  document.getElementById("btnBag").onclick = () => {
    window.__nroBuy = (id) => {
      const it = SHOP_ITEMS.find((x) => x.id === id);
      if (!it) return;
      if (it.gem) {
        if (S.gem < it.price) { Kit.toast(toastEl, `Cần ${it.price} Ngọc Xanh!`); return; }
        S.gem -= it.price;
      } else {
        if (S.gold < it.price) { Kit.toast(toastEl, `Cần ${Kit.fmtNum(it.price)} Vàng!`); return; }
        S.gold -= it.price;
      }
      S.gear[it.slot] = it.id;
      Kit.sfx.levelUp(); Kit.save("dragonsoul", S); updateHud();
      Kit.toast(toastEl, `Đã trang bị ${it.name}!`);
      document.getElementById("btnBag").click();
    };
    window.__nroUpgradeStar = () => {
      if (S.stars >= 7) { Kit.toast(toastEl, "Đã đạt tối đa 7 Sao Pha Lê!"); return; }
      const cost = (S.stars + 1) * 1800;
      if (S.gold < cost) { Kit.toast(toastEl, `Cần ${Kit.fmtNum(cost)} Vàng để ép sao!`); return; }
      S.gold -= cost; S.stars++;
      Kit.sfx.levelUp(); Kit.save("dragonsoul", S); updateHud();
      Kit.toast(toastEl, `Ép thành công +${S.stars}★ Pha Lê (+${S.stars * 14}% HP & SĐ)!`);
      document.getElementById("btnBag").click();
    };
    window.__nroBuyDisciple = () => {
      if (S.hasDisciple) return;
      if (S.gem < 20) { Kit.toast(toastEl, "Cần 20 Ngọc Xanh (hoặc ước Rồng Thần) để mở Đệ Tử!"); return; }
      S.gem -= 20; S.hasDisciple = true;
      Kit.sfx.levelUp(); Kit.save("dragonsoul", S); updateHud();
      Kit.toast(toastEl, "Đã thu phục Đệ Tử! Đệ tử sẽ tự động bay đánh quái giúp bạn.");
      document.getElementById("btnBag").click();
    };
    window.__nroBuyBua = () => {
      if (S.gem < 5) { Kit.toast(toastEl, "Cần 5 Ngọc Xanh!"); return; }
      S.gem -= 5; S.x2BuffSec += 300;
      Kit.sfx.heal(); Kit.save("dragonsoul", S); updateHud();
      Kit.toast(toastEl, "Đã kích hoạt Bùa Trí Tuệ x2 TNSM (5 phút)!");
      document.getElementById("btnBag").click();
    };
    const html = `
      <div class="hud-row" style="margin-bottom:8px;justify-content:space-between;">
        <button class="btn btn-amber" onclick="window.__nroUpgradeStar()">Ép Sao Pha Lê (${S.stars}/7★ • ${Kit.fmtNum((S.stars + 1) * 1800)}V)</button>
        <button class="btn btn-blue" onclick="window.__nroBuyBua()">Bùa x2 TNSM (5 Ngọc)</button>
        ${!S.hasDisciple ? `<button class="btn btn-green" onclick="window.__nroBuyDisciple()">Mở Đệ Tử (20 Ngọc)</button>` : `<span style="color:#4ade80;font-size:11px;">★ Đệ Tử SM: ${Kit.fmtNum(S.discipleSm)}</span>`}
      </div>
      <div class="grid-2">${SHOP_ITEMS.map((it) => {
        const eq = S.gear[it.slot] === it.id;
        return `<div class="item-card" style="border-color:${eq ? "#10b981" : "#1e293b"}">
          <strong>${it.name}</strong>
          <div style="font-size:10px;color:#94a3b8;margin:3px 0;">${it.hp ? "+" + it.hp + " HP " : ""}${it.atk ? "+" + it.atk + " SĐ " : ""}${it.def ? "+" + it.def + " Giáp" : ""}</div>
          <button class="btn ${eq ? "btn-green" : it.gem ? "btn-blue" : "btn-amber"}" onclick="window.__nroBuy('${it.id}')">${eq ? "Đang mặc" : Kit.fmtNum(it.price) + (it.gem ? " Ngọc" : " Vàng")}</button>
        </div>`;
      }).join("")}</div>`;
    openModal("Hành Trang, Cải Trang, Ép Sao & Đệ Tử", html);
  };

  document.getElementById("btnMap").onclick = () => {
    window.__nroGoMap = (id) => { loadMap(id, false); modal.classList.remove("open"); };
    const html = `<div class="grid-2">` + MAPS.map((m) => `
      <div class="item-card" style="border-color:${m.id === S.mapId ? "#10b981" : "#1e293b"}">
        <strong>${m.name}</strong>
        <div style="font-size:10px;color:#94a3b8;margin:3px 0;">Quái: ${m.mob.name} (${Kit.fmtNum(m.mob.hp)} HP)${m.boss ? " • Boss: " + m.boss.name : ""}</div>
        <button class="btn ${m.id === S.mapId ? "btn-green" : "btn-blue"}" onclick="window.__nroGoMap(${m.id})">${m.id === S.mapId ? "Đang ở đây" : "Dịch chuyển"}</button>
      </div>`).join("") + `</div>`;
    openModal("Bản Đồ 6 Khu Vực (Ngọc Rồng)", html);
  };

  document.getElementById("btnShenron").onclick = () => {
    const hasAll7 = S.dragonBalls.every((n) => n >= 1);
    window.__nroWish = (wish) => {
      if (!S.dragonBalls.every((n) => n >= 1)) return;
      S.dragonBalls = S.dragonBalls.map((n) => n - 1);
      shenronTimer = 8;
      Kit.sfx.levelUp(); fx.shake(12, 0.4);
      if (wish === "tnsm") { S.sm += 500000; S.tn += 500000; Kit.toast(toastEl, "Rồng Thần ban +500.000 Sức Mạnh & Tiềm Năng!"); }
      else if (wish === "gem") { S.gem += 120; Kit.toast(toastEl, "Rồng Thần ban +120 Ngọc Xanh!"); }
      else if (wish === "disciple") { S.hasDisciple = true; S.discipleSm += 150000; Kit.toast(toastEl, "Rồng Thần ban Đệ Tử cực mạnh!"); }
      else if (wish === "atk") { S.baseAtk = Math.floor(S.baseAtk * 1.35 + 150); Kit.toast(toastEl, "Rồng Thần tăng mạnh Sức Đánh gốc vĩnh viễn!"); }
      Kit.save("dragonsoul", S); updateHud(); modal.classList.remove("open");
    };
    const orbs = S.dragonBalls.map((c, idx) => `<div class="item-card" style="text-align:center;border-color:${c > 0 ? "#f59e0b" : "#1e293b"}"><b style="color:#fbbf24;">${idx + 1}★</b><div>x${c}</div></div>`).join("");
    const wishes = hasAll7 ? `
      <div class="grid-2" style="margin-top:8px;">
        <button class="btn btn-amber" onclick="window.__nroWish('tnsm')">Ước +500.000 TNSM</button>
        <button class="btn btn-green" onclick="window.__nroWish('gem')">Ước +120 Ngọc Xanh</button>
        <button class="btn btn-blue" onclick="window.__nroWish('disciple')">Ước Đệ Tử Mạnh</button>
        <button class="btn btn-red" onclick="window.__nroWish('atk')">Ước Tăng 35% SĐ Gốc</button>
      </div>` : `<div style="margin-top:8px;font-size:11px;color:#94a3b8;">Đánh quái &amp; Boss (Broly, Fide, Xên) để gom đủ 7 viên Ngọc Rồng (1★ → 7★) rồi gọi Rồng Thần!</div>`;
    openModal("7 Viên Ngọc Rồng & Gọi Rồng Thần", `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${orbs}</div>${wishes}`);
  };

  function toggleAuto() {
    S.autoFarm = !S.autoFarm;
    Kit.save("dragonsoul", S);
    updateHud();
  }
  document.getElementById("btnAuto").onclick = toggleAuto;
  document.getElementById("skBean").onclick = eatBean;
  document.getElementById("sk1").onclick = () => castSkill(1);
  document.getElementById("sk2").onclick = () => castSkill(2);
  document.getElementById("sk3").onclick = () => castSkill(3);
  document.getElementById("sk4").onclick = () => castSkill(4);

  window.addEventListener("keydown", (e) => {
    if (modal.classList.contains("open") || !S.created) return;
    if (e.code === "KeyE") eatBean();
    else if (e.code === "KeyF") toggleAuto();
    else if (e.code === "Digit1" || e.code === "KeyJ") castSkill(1);
    else if (e.code === "Digit2" || e.code === "KeyK") castSkill(2);
    else if (e.code === "Digit3" || e.code === "KeyL") castSkill(3);
    else if (e.code === "Digit4" || e.code === "KeyU") castSkill(4);
  });

  function updateHud() {
    const st = totalStats();
    const pl = PLANETS[S.planet] || PLANETS.earth;
    document.getElementById("tvName").textContent = `Acc #${Kit.slot}`;
    document.getElementById("tvPlanet").textContent = pl.name;
    document.getElementById("tvMap").textContent = MAPS[S.mapId].name;
    document.getElementById("hpFill").style.width = `${Math.max(0, Math.min(100, (curHp / st.maxHp) * 100))}%`;
    document.getElementById("kiFill").style.width = `${Math.max(0, Math.min(100, (curKi / st.maxKi) * 100))}%`;
    document.getElementById("tvHpText").textContent = `${Kit.fmtNum(curHp)}/${Kit.fmtNum(st.maxHp)}`;
    document.getElementById("tvKiText").textContent = `${Kit.fmtNum(curKi)}/${Kit.fmtNum(st.maxKi)}`;
    document.getElementById("tvSm").textContent = `SM: ${Kit.fmtNum(S.sm)}`;
    document.getElementById("tvTn").textContent = `TN: ${Kit.fmtNum(S.tn)}`;
    document.getElementById("tvGold").textContent = `V: ${Kit.fmtNum(S.gold)}`;
    document.getElementById("tvGem").textContent = `N: ${S.gem}`;
    document.getElementById("lblBean").textContent = `Đậu (${S.beans})`;
    document.getElementById("lblSk1").textContent = pl.skills[0];
    document.getElementById("lblSk2").textContent = pl.skills[1];
    document.getElementById("lblSk3").textContent = pl.skills[2];
    document.getElementById("lblSk4").textContent = pl.skills[3];

    const autoBtn = document.getElementById("btnAuto");
    autoBtn.textContent = S.autoFarm ? "AUTO: BẬT" : "AUTO: Tắt";
    autoBtn.className = "btn" + (S.autoFarm ? " btn-green" : "");

    const dbRow = document.getElementById("dbRow");
    dbRow.innerHTML = S.dragonBalls.map((c, idx) => `<div class="db-orb ${c > 0 ? "got" : ""}">${idx + 1}</div>`).join("");
  }
  updateHud();

  // --- Draw Handcrafted NRO Fighter ---
  function drawFighter(x, y, planet, dir, isSuper, t, isDisciple = false) {
    const pl = PLANETS[planet] || PLANETS.earth;
    const sc = isDisciple ? 0.72 : 1.0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * sc, sc);

    // Super Saiyan / Ki Aura
    if (isSuper || S.x2BuffSec > 0) {
      ctx.strokeStyle = isSuper ? "#fde047" : "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.65 + Math.sin(t * 14) * 0.25;
      ctx.beginPath(); ctx.ellipse(0, -20, 20 + Math.sin(t * 10) * 3, 28, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Shadow on ground
    if (GROUND_Y - y < 120) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath(); ctx.ellipse(0, (GROUND_Y - y) / sc + 4, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Saiyan monkey tail
    if (planet === "saiyan") {
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-7, -10); ctx.quadraticCurveTo(-20, -14, -16, -24); ctx.stroke();
    }

    // Legs & Boots
    ctx.fillStyle = pl.suit; ctx.fillRect(-7, -12, 6, 11); ctx.fillRect(1, -12, 6, 11);
    ctx.fillStyle = "#1e293b"; ctx.fillRect(-8, -4, 7, 4); ctx.fillRect(1, -4, 7, 4);

    // Gi / Battle Armor
    ctx.fillStyle = pl.suit; ctx.fillRect(-9, -26, 18, 15);
    ctx.fillStyle = planet === "earth" ? "#1d4ed8" : planet === "namek" ? "#7e22ce" : "#facc15";
    ctx.fillRect(-9, -15, 18, 4); // belt

    // Head
    ctx.fillStyle = pl.skin;
    ctx.beginPath(); ctx.arc(0, -34, 9.5, 0, Math.PI * 2); ctx.fill();

    // Hair / Namek Antennae
    if (planet === "namek") {
      ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -42); ctx.lineTo(8, -49); ctx.moveTo(-2, -42); ctx.lineTo(-5, -49); ctx.stroke();
    } else {
      ctx.fillStyle = isSuper ? "#facc15" : "#0f172a";
      ctx.beginPath();
      ctx.moveTo(-10, -36); ctx.lineTo(-14, -46); ctx.lineTo(-4, -42);
      ctx.lineTo(0, -52); ctx.lineTo(5, -42); ctx.lineTo(13, -46); ctx.lineTo(9, -36);
      ctx.closePath(); ctx.fill();
    }

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(2, -36, 3, 3);
    ctx.restore();
  }

  // --- Main Loop ---
  let lastT = performance.now(), beanGrowTimer = 0, saveTimer = 0, camX = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const t = now / 1000;
    const st = totalStats();
    const curMap = MAPS[S.mapId];

    for (const k in cds) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - dt);
    if (transformTimer > 0) transformTimer = Math.max(0, transformTimer - dt);
    if (shenronTimer > 0) shenronTimer = Math.max(0, shenronTimer - dt);
    if (S.x2BuffSec > 0) S.x2BuffSec = Math.max(0, S.x2BuffSec - dt);

    // Passive KI regen & Senzu Bean Tree growth
    curKi = Math.min(st.maxKi, curKi + st.maxKi * 0.04 * dt);
    curHp = Math.min(st.maxHp, curHp + st.maxHp * 0.015 * dt);
    beanGrowTimer += dt;
    if (beanGrowTimer >= 12) {
      beanGrowTimer = 0;
      if (S.treeBeans < 10) S.treeBeans++;
      if (S.autoFarm && S.treeBeans > 0) { S.beans += S.treeBeans; S.treeBeans = 0; }
    }

    if (S.created) {
      const mv = input.axis();
      const speed = 225;
      if (Math.abs(mv.x) > 0.08 || Math.abs(mv.y) > 0.08) {
        if (Math.abs(mv.x) > 0.08) facing = mv.x > 0 ? 1 : -1;
        S.x += mv.x * speed * dt;
        // Flying up/down just like NRO!
        if (mv.y < -0.25 && curKi > 4) {
          S.y = Math.max(95, S.y + mv.y * speed * dt);
          vy = 0;
          curKi = Math.max(0, curKi - 6 * dt);
        } else if (mv.y > 0.25) {
          S.y = Math.min(GROUND_Y, S.y + mv.y * speed * dt);
        }
      } else if (S.autoFarm) {
        // Auto-eat Senzu Bean when HP or KI low!
        if ((curHp < st.maxHp * 0.35 || curKi < st.maxKi * 0.20) && (S.beans > 0 || S.treeBeans > 0)) {
          eatBean();
        }
        // Auto-collect drops first
        const nearDrop = drops[0];
        if (nearDrop) {
          const dx = nearDrop.x - S.x;
          facing = dx >= 0 ? 1 : -1;
          S.x += Math.sign(dx) * speed * dt;
        } else {
          const tgt = findNearestMob(1200);
          if (tgt) {
            const dx = tgt.x - S.x;
            facing = dx >= 0 ? 1 : -1;
            if (Math.abs(dx) > 72) S.x += Math.sign(dx) * speed * dt;
            else castSkill(1);
            if (Math.abs(dx) < 340) {
              if (cds.s4 <= 0 && curKi > st.maxKi * 0.28) castSkill(4);
              else if (cds.s2 <= 0 && curKi > st.maxKi * 0.15) castSkill(2);
              else if (cds.s3 <= 0 && curHp < st.maxHp * 0.6) castSkill(3);
            }
          }
        }
      }

      // Gravity back to ground when not actively flying up
      if (input.axis().y >= -0.25 && S.y < GROUND_Y) {
        vy += 520 * dt;
        S.y = Math.min(GROUND_Y, S.y + vy * dt);
        if (S.y >= GROUND_Y) vy = 0;
      }

      // Map edge teleport portals (classic NRO left/right transfer!)
      if (S.x < 35) {
        if (S.mapId > 0) loadMap(S.mapId - 1, true); else S.x = 35;
      } else if (S.x > MAP_W - 35) {
        if (S.mapId < MAPS.length - 1) loadMap(S.mapId + 1, false); else S.x = MAP_W - 35;
      }

      // Harvest Bean Tree when walking near it
      if (curMap.hasBeanTree && Math.abs(S.x - 195) < 55 && S.treeBeans > 0) {
        S.beans += S.treeBeans; S.treeBeans = 0;
        Kit.sfx.coin();
        fx.floatText(195, GROUND_Y - 70, "+Thu hoạch Đậu Thần!", "#4ade80", 12);
      }

      // Disciple companion AI (follows & shoots beams at mobs!)
      if (S.hasDisciple) {
        const targetX = S.x - facing * 46;
        disciple.x += (targetX - disciple.x) * Math.min(1, dt * 5);
        disciple.y += (S.y - 26 - disciple.y) * Math.min(1, dt * 5);
        disciple.atkCd = Math.max(0, disciple.atkCd - dt);
        const dtgt = findNearestMob(260);
        if (dtgt && disciple.atkCd <= 0) {
          disciple.atkCd = 1.15;
          const dAtk = Math.max(18, Math.floor(st.atk * 0.45 + Math.sqrt(S.discipleSm) * 0.35));
          beams.push({ x: disciple.x, y: disciple.y - 12, vx: (dtgt.x >= disciple.x ? 1 : -1) * 480, vy: 0, dmg: dAtk, r: 9, color: "#4ade80", life: 0.7, pierce: false, byDisciple: true });
        }
      }
    }

    // Update Beams
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let rm = b.life <= 0;
      for (const mb of mobs) {
        if (mb.dead <= 0 && Math.hypot(mb.x - b.x, (mb.y - 18) - b.y) < b.r + (mb.isBoss ? 26 : 18)) {
          hitMob(mb, b.dmg, b.color, 0, !!b.byDisciple);
          if (!b.pierce) { rm = true; break; }
        }
      }
      if (rm) beams.splice(i, 1);
    }

    // Update Drops pickup
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life -= dt;
      if (Math.abs(d.x - S.x) < 42 && Math.abs(d.y - S.y) < 55) {
        if (d.type === "gold") { S.gold += d.amount; fx.floatText(d.x, d.y - 20, `+${Kit.fmtNum(d.amount)} Vàng`, "#fbbf24", 11); Kit.sfx.coin(); }
        else if (d.type === "gem") { S.gem += d.amount; fx.floatText(d.x, d.y - 20, `+${d.amount} Ngọc Xanh`, "#34d399", 12); Kit.sfx.coin(); }
        else if (d.type === "db") {
          S.dragonBalls[d.star]++;
          Kit.sfx.levelUp();
          fx.floatText(d.x, d.y - 28, `★ NGỌC RỒNG ${d.star + 1} SAO!`, "#fde047", 14);
          Kit.toast(toastEl, `Nhặt được Ngọc Rồng ${d.star + 1} Sao!`);
        }
        drops.splice(i, 1);
        Kit.save("dragonsoul", S);
        continue;
      }
      if (d.life <= 0) drops.splice(i, 1);
    }

    // Update Mobs
    for (const mb of mobs) {
      if (mb.dead > 0) {
        mb.dead -= dt;
        if (mb.dead <= 0) { mb.hp = mb.maxHp; mb.x = mb.homeX; }
        continue;
      }
      if (mb.stun > 0) { mb.stun -= dt; continue; }
      if (mb.atkCd > 0) mb.atkCd -= dt;
      const dx = S.x - mb.x;
      if (Math.abs(dx) < 220) {
        mb.dir = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > 46) mb.x += mb.dir * (mb.isBoss ? 86 : 64) * dt;
        else if (mb.atkCd <= 0 && Math.abs(S.y - mb.y) < 60) {
          mb.atkCd = mb.isBoss ? 1.1 : 1.5;
          const dmg = Math.max(1, mb.atk - st.def);
          curHp = Math.max(0, curHp - dmg);
          fx.floatText(S.x, S.y - 36, `-${dmg}`, "#ef4444", 11);
          if (curHp <= 0) {
            curHp = st.maxHp; curKi = st.maxKi;
            S.x = 140; S.y = GROUND_Y;
            Kit.toast(toastEl, "Hồi sinh tại đầu bản đồ! Nhớ ăn Đậu Thần (phím E).");
          }
        }
      } else {
        mb.x += mb.dir * 32 * dt;
        if (Math.abs(mb.x - mb.homeX) > 90) mb.dir *= -1;
      }
    }

    fx.update(dt);
    saveTimer += dt;
    if (saveTimer > 3.5) { saveTimer = 0; Kit.save("dragonsoul", S); }
    updateHud();

    // --- Render 2D Side-Scrolling NRO World (Auto-Fits ANY Window Height!) ---
    const scaleY = view.h / 420;
    const worldViewW = view.w / scaleY;
    const sh = fx.shakeOffset();
    camX = Math.max(0, Math.min(MAP_W - worldViewW, S.x - worldViewW / 2)) + sh.x;

    ctx.save();
    ctx.scale(view.dpr * scaleY, view.dpr * scaleY);

    // Sky (turns dark green-black when Shenron summoned!)
    const grad = ctx.createLinearGradient(0, 0, 0, 420);
    if (shenronTimer > 0) {
      grad.addColorStop(0, "#020617"); grad.addColorStop(1, "#064e3b");
    } else {
      grad.addColorStop(0, curMap.sky1); grad.addColorStop(1, curMap.sky2);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldViewW, 420);

    // Shenron Dragon in sky when summoned!
    if (shenronTimer > 0) {
      ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 18; ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const sx = worldViewW * 0.25 + i * 38;
        const sy = 110 + Math.sin(t * 4 + i * 0.9) * 26;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(worldViewW * 0.25 - 6, 106, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Parallax iconic NRO round hills & clouds
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 220 - camX * 0.2) % (worldViewW + 240) + worldViewW + 240) % (worldViewW + 240) - 80;
      ctx.beginPath(); ctx.ellipse(cx, 72 + (i % 3) * 26, 48, 16, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = curMap.hill;
    for (let i = 0; i < 9; i++) {
      const hx = i * 210 - (camX * 0.45) % 210;
      ctx.beginPath(); ctx.arc(hx, GROUND_Y + 25, 110, Math.PI, 0); ctx.fill();
    }

    ctx.save();
    ctx.translate(-camX, sh.y);

    // Ground grass strip + soil
    ctx.fillStyle = curMap.ground; ctx.fillRect(0, GROUND_Y, MAP_W, 95);
    ctx.fillStyle = "#4ade80"; ctx.fillRect(0, GROUND_Y, MAP_W, 7);

    // Left & Right Map Transfer Portals (cột sáng chuyển map!)
    const drawPortal = (px, label) => {
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.fillRect(px - 18, GROUND_Y - 115, 36, 115);
      ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 2; ctx.strokeRect(px - 18, GROUND_Y - 115, 36, 115);
      ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#f8fafc";
      ctx.fillText(label, px, GROUND_Y - 122);
    };
    if (S.mapId > 0) drawPortal(34, `◀ ${MAPS[S.mapId - 1].name}`);
    if (S.mapId < MAPS.length - 1) drawPortal(MAP_W - 34, `${MAPS[S.mapId + 1].name} ▶`);

    // Senzu Bean Tree (Cây Đậu Thần) on Làng Aru & Đảo Kame
    if (curMap.hasBeanTree) {
      ctx.fillStyle = "#78350f"; ctx.fillRect(186, GROUND_Y - 62, 18, 62);
      ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.arc(195, GROUND_Y - 74, 34, 0, Math.PI * 2); ctx.fill();
      for (let b = 0; b < S.treeBeans; b++) {
        ctx.fillStyle = "#a3e635";
        ctx.beginPath(); ctx.arc(176 + (b % 5) * 9, GROUND_Y - 82 + Math.floor(b / 5) * 14, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = "bold 9.5px monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#fef08a";
      ctx.fillText(`Cây Đậu (${S.treeBeans})`, 195, GROUND_Y - 114);
    }

    // Drops on ground
    for (const d of drops) {
      if (d.type === "gold") {
        ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(d.x, d.y, 6, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === "gem") {
        ctx.fillStyle = "#34d399"; ctx.fillRect(d.x - 5, d.y - 6, 10, 10);
      } else if (d.type === "db") {
        ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(d.x, d.y - 4 + Math.sin(t * 6) * 3, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#991b1b"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center";
        ctx.fillText(`${d.star + 1}★`, d.x, d.y - 1);
      }
    }

    // Mobs & Bosses
    for (const mb of mobs) {
      if (mb.dead > 0) continue;
      const r = mb.isBoss ? 25 : 16;
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(mb.x, GROUND_Y + 3, r, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mb.color; ctx.strokeStyle = mb.isBoss ? "#fde047" : "#0f172a"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(mb.x - r, mb.y - r * 2, r * 2, r * 2, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(mb.x + mb.dir * 4 - 5, mb.y - r * 1.4, 4, 4); ctx.fillRect(mb.x + mb.dir * 4 + 3, mb.y - r * 1.4, 4, 4);
      if (mb.stun > 0) {
        ctx.fillStyle = "#fef08a"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
        ctx.fillText("CHOÁNG!", mb.x, mb.y - r * 2 - 22);
      }
      const bw = mb.isBoss ? 64 : 40;
      ctx.fillStyle = "#0f172a"; ctx.fillRect(mb.x - bw / 2, mb.y - r * 2 - 12, bw, 5);
      ctx.fillStyle = mb.isBoss ? "#f59e0b" : "#ef4444"; ctx.fillRect(mb.x - bw / 2, mb.y - r * 2 - 12, bw * (mb.hp / mb.maxHp), 5);
      ctx.font = "bold 9.5px monospace"; ctx.textAlign = "center"; ctx.fillStyle = mb.isBoss ? "#fde047" : "#fff";
      ctx.fillText(`${mb.name} (${Kit.fmtNum(mb.hp)})`, mb.x, mb.y - r * 2 - 15);
    }

    // Energy Beams / Kamejoko
    for (const b of beams) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }

    // Disciple + Player Fighter
    if (S.hasDisciple) {
      drawFighter(disciple.x, disciple.y, S.planet, facing, false, t, true);
      ctx.font = "bold 9px monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#4ade80";
      ctx.fillText("Đệ Tử", disciple.x, disciple.y - 44);
    }
    drawFighter(S.x, S.y, S.planet, facing, transformTimer > 0, t, false);

    fx.draw(ctx);
    ctx.restore();
    ctx.restore();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

