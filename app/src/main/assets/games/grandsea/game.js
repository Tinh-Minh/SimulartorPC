(function () {
  const Kit = window.SimPcKit;
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const view = Kit.setupCanvas(canvas);
  const input = Kit.createInput(document.getElementById("touchPad"), document.getElementById("touchKnob"));
  const fx = Kit.createFx();
  const toastEl = document.getElementById("toast");

  const WORLD_W = 3000, WORLD_H = 2200;

  // --- 5 Handcrafted Islands ---
  const ISLANDS = [
    { id: 0, name: "Đảo Khởi Đầu", minLv: 1, x: 520, y: 520, r: 300, sand: "#e6c781", ground: "#3b8c3f", mobName: "Cướp Biển", mobLv: 2, mobHp: 110, mobAtk: 9, bossName: "Thuyền Trưởng Sắt", bossLv: 15, bossHp: 680, bossAtk: 22, rewardXp: 90, rewardBeli: 220 },
    { id: 1, name: "Rừng Khỉ Cổ Thụ", minLv: 15, x: 1550, y: 480, r: 330, sand: "#d9b974", ground: "#236b32", mobName: "Khỉ Chiến", mobLv: 18, mobHp: 340, mobAtk: 19, bossName: "Vua Khỉ Gorilla", bossLv: 35, bossHp: 1800, bossAtk: 42, rewardXp: 280, rewardBeli: 650 },
    { id: 2, name: "Làng Tuyết Băng", minLv: 35, x: 2450, y: 650, r: 330, sand: "#cbd5e1", ground: "#e0f2fe", mobName: "Chiến Binh Băng", mobLv: 38, mobHp: 780, mobAtk: 34, bossName: "Đô Đốc Băng", bossLv: 60, bossHp: 4200, bossAtk: 68, rewardXp: 680, rewardBeli: 1500 },
    { id: 3, name: "Pháo Đài Hải Quân", minLv: 60, x: 860, y: 1580, r: 350, sand: "#94a3b8", ground: "#475569", mobName: "Lính Hải Quân", mobLv: 64, mobHp: 1650, mobAtk: 56, bossName: "Phó Đô Đốc", bossLv: 90, bossHp: 9000, bossAtk: 105, rewardXp: 1500, rewardBeli: 3200 },
    { id: 4, name: "Đảo Núi Lửa", minLv: 90, x: 2200, y: 1620, r: 370, sand: "#44403c", ground: "#7f1d1d", mobName: "Hỏa Quỷ", mobLv: 95, mobHp: 3400, mobAtk: 92, bossName: "Tứ Hoàng Dung Nham", bossLv: 120, bossHp: 22000, bossAtk: 165, rewardXp: 3800, rewardBeli: 7500 }
  ];

  // --- 9 Original Devil Fruits (Authentic Z/X/C/V Kits) ---
  const FRUITS = [
    { id: "flame", name: "Trái Lửa (Flame)", rarity: "Hiếm", color: "#f97316", logia: true, mult: 1.25, skills: ["Hỏa Quyền", "Cột Lửa", "Cầu Lửa", "Mặt Trời Lửa"] },
    { id: "ice", name: "Trái Băng (Ice)", rarity: "Hiếm", color: "#38bdf8", logia: true, mult: 1.28, skills: ["Mũi Băng", "Đóng Băng", "Chim Băng", "Kỷ Băng Hà"] },
    { id: "rubber", name: "Trái Cao Su (Rubber)", rarity: "Phổ Thông", color: "#f472b6", logia: false, mult: 1.18, skills: ["Đấm Dài", "Liên Hoàn", "Cú Đập Lớn", "Gear Hỏa"] },
    { id: "dark", name: "Trái Bóng Tối (Dark)", rarity: "Hiếm", color: "#64748b", logia: true, mult: 1.32, skills: ["Xoáy Đen", "Hố Hút", "Bóng Trảm", "Hắc Ám"] },
    { id: "light", name: "Trái Ánh Sáng (Light)", rarity: "Sử Thi", color: "#facc15", logia: true, mult: 1.42, skills: ["Tia Laser", "Mưa Quang", "Kiếm Sáng", "Quang Tốc"] },
    { id: "rumble", name: "Trái Sấm (Rumble)", rarity: "Sử Thi", color: "#22d3ee", logia: true, mult: 1.48, skills: ["Tia Sét", "Bão Lôi", "Sấm Đánh", "Lôi Thần"] },
    { id: "quake", name: "Trái Chấn Động (Quake)", rarity: "Huyền Thoại", color: "#e2e8f0", logia: false, mult: 1.56, skills: ["Nứt Không", "Sóng Chấn", "Địa Chấn", "Sóng Thần"] },
    { id: "magma", name: "Trái Dung Nham (Magma)", rarity: "Huyền Thoại", color: "#ef4444", logia: true, mult: 1.62, skills: ["Đấm Nham", "Sông Lửa", "Chó Nham", "Núi Lửa"] },
    { id: "dragon", name: "Trái Rồng (Dragon)", rarity: "Thần Thoại", color: "#10b981", logia: false, mult: 1.80, skills: ["Hơi Rồng", "Lốc Rồng", "Thiên Thạch", "Hóa Rồng"] }
  ];

  const SWORDS = [
    { id: "fists", name: "Quyền Cước", price: 0, bonus: 0, color: "#cbd5e1" },
    { id: "cutlass", name: "Kiếm Cutlass", price: 450, bonus: 14, color: "#94a3b8" },
    { id: "katana", name: "Tam Kiếm Katana", price: 1800, bonus: 36, color: "#38bdf8" },
    { id: "bisento", name: "Đại Đao Bisento", price: 6500, bonus: 82, color: "#fbbf24" },
    { id: "yoru", name: "Hắc Kiếm Yoru", price: 18000, bonus: 185, color: "#10b981" }
  ];

  function getFruit(id) { return FRUITS.find((f) => f.id === id) || null; }
  function getSword(id) { return SWORDS.find((s) => s.id === id) || SWORDS[0]; }

  // --- Player Persistent State ---
  const S = Kit.load("grandsea", {
    x: 520, y: 710,
    level: 1, xp: 0, maxXp: 100,
    beli: 500,
    statPoints: 3,
    stats: { melee: 5, defense: 5, sword: 3, fruit: 5 },
    fruitId: "flame",
    fruitMastery: 1,
    ownedFruits: ["flame"],
    swordId: "fists",
    ownedSwords: ["fists"],
    quest: null // { islandId, targetBoss, needed, progress, rewardXp, rewardBeli, label }
  });

  function maxHp() { return 100 + S.stats.defense * 18 + S.level * 12; }
  function maxEn() { return 100 + S.stats.melee * 10 + S.level * 6; }

  let hp = maxHp(), en = maxEn();
  let facingX = 1, facingY = 0;
  let autoFarm = false;
  const cds = { m1: 0, z: 0, x: 0, c: 0, v: 0 };
  const projectiles = [];
  const aoeWaves = [];
  const wildFruits = [];

  // --- Populate Mobs & Bosses on all 5 Islands ---
  const enemies = [];
  function initEnemies() {
    ISLANDS.forEach((isl) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const sx = isl.x + Math.cos(a) * (isl.r * 0.56);
        const sy = isl.y + Math.sin(a) * (isl.r * 0.56);
        enemies.push({
          islandId: isl.id, isBoss: false, name: isl.mobName, level: isl.mobLv,
          homeX: sx, homeY: sy, x: sx, y: sy,
          hp: isl.mobHp, maxHp: isl.mobHp, atk: isl.mobAtk,
          deadTimer: 0, atkCd: 0, stun: 0
        });
      }
      enemies.push({
        islandId: isl.id, isBoss: true, name: isl.bossName, level: isl.bossLv,
        homeX: isl.x, homeY: isl.y - isl.r * 0.56, x: isl.x, y: isl.y - isl.r * 0.56,
        hp: isl.bossHp, maxHp: isl.bossHp, atk: isl.bossAtk,
        deadTimer: 0, atkCd: 0, stun: 0
      });
    });
  }
  initEnemies();

  function spawnWildFruit() {
    if (wildFruits.length >= 3) return;
    const isl = ISLANDS[Math.floor(Math.random() * ISLANDS.length)];
    const fr = FRUITS[Math.floor(Math.random() * FRUITS.length)];
    const a = Math.random() * Math.PI * 2;
    wildFruits.push({
      fruitId: fr.id,
      x: isl.x + Math.cos(a) * (isl.r * 0.45),
      y: isl.y + Math.sin(a) * (isl.r * 0.45)
    });
  }
  spawnWildFruit(); spawnWildFruit();

  function currentIsland() {
    for (const isl of ISLANDS) {
      if (Math.hypot(S.x - isl.x, S.y - isl.y) <= isl.r + 18) return isl;
    }
    return null;
  }

  function nearestIsland() {
    let best = ISLANDS[0], bestD = Infinity;
    for (const isl of ISLANDS) {
      const d = Math.hypot(S.x - isl.x, S.y - isl.y);
      if (d < bestD) { best = isl; bestD = d; }
    }
    return best;
  }

  // --- Combat & Skills ---
  function damageEnemy(e, rawDmg, color, stunSec = 0) {
    if (e.deadTimer > 0) return;
    const crit = Math.random() < 0.16;
    const dmg = Math.max(5, Math.floor(rawDmg * (crit ? 1.55 : 1) * (0.9 + Math.random() * 0.2)));
    e.hp -= dmg;
    if (stunSec > 0) e.stun = Math.max(e.stun, stunSec);
    fx.floatText(e.x, e.y - 24, crit ? `★${dmg}!` : `${dmg}`, crit ? "#fde047" : color, crit ? 15 : 12);
    fx.burst(e.x, e.y, color, crit ? 14 : 8, 120);
    if (crit) Kit.sfx.crit(); else Kit.sfx.hit();

    if (e.hp <= 0) {
      e.hp = 0;
      e.deadTimer = e.isBoss ? 14 : 5;
      const xpGain = e.isBoss ? e.level * 22 : e.level * 9;
      const beliGain = e.isBoss ? e.level * 48 : e.level * 14;
      gainXpAndBeli(xpGain, beliGain);
      S.fruitMastery = Math.min(300, S.fruitMastery + (e.isBoss ? 5 : 1));
      fx.floatText(e.x, e.y - 40, `+$${beliGain} • +${xpGain}XP`, "#10b981", 12);
      if (e.isBoss) { fx.shake(10, 0.3); Kit.sfx.levelUp(); }

      if (S.quest && S.quest.islandId === e.islandId && S.quest.targetBoss === e.isBoss) {
        S.quest.progress++;
        if (S.quest.progress >= S.quest.needed) {
          gainXpAndBeli(S.quest.rewardXp, S.quest.rewardBeli);
          Kit.sfx.levelUp();
          Kit.toast(toastEl, `Hoàn thành nhiệm vụ! +${S.quest.rewardXp} XP, +$${S.quest.rewardBeli}!`);
          S.quest = null;
        }
        updateQuestBanner();
      }
      Kit.save("grandsea", S);
    }
  }

  function gainXpAndBeli(xp, beli) {
    S.beli += beli;
    S.xp += xp;
    while (S.xp >= S.maxXp) {
      S.xp -= S.maxXp;
      S.level++;
      S.maxXp = Math.floor(100 + S.level * 55);
      S.statPoints += 3;
      hp = maxHp(); en = maxEn();
      Kit.sfx.levelUp();
      fx.floatText(S.x, S.y - 44, `LEVEL UP! Lv.${S.level}`, "#fde047", 16);
      fx.burst(S.x, S.y, "#fde047", 24, 180);
    }
    updateHud();
  }

  function findAimTarget(range = 360) {
    let best = null, bestD = range;
    for (const e of enemies) {
      if (e.deadTimer > 0) continue;
      const d = Math.hypot(e.x - S.x, e.y - S.y);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }

  function doBasicAttack() {
    if (cds.m1 > 0) return;
    cds.m1 = 0.28;
    const sw = getSword(S.swordId);
    const dmg = 16 + S.stats.melee * 2.2 + (sw.bonus + S.stats.sword * 2.6);
    const tgt = findAimTarget(95);
    if (tgt) {
      const dx = tgt.x - S.x, dy = tgt.y - S.y, d = Math.hypot(dx, dy) || 1;
      facingX = dx / d; facingY = dy / d;
    }
    aoeWaves.push({ x: S.x + facingX * 36, y: S.y + facingY * 36, r: 10, maxR: 52, color: sw.color, life: 0.16, maxLife: 0.16 });
    let hitAny = false;
    for (const e of enemies) {
      if (e.deadTimer > 0) continue;
      if (Math.hypot(e.x - (S.x + facingX * 32), e.y - (S.y + facingY * 32)) < 68) {
        damageEnemy(e, dmg, sw.color);
        hitAny = true;
      }
    }
    if (!hitAny) Kit.sfx.hit();
  }

  function castFruitSkill(key) {
    const fr = getFruit(S.fruitId);
    if (!fr) { Kit.toast(toastEl, "Bạn chưa ăn Trái Ác Quỷ! Bấm 'Trái/Kiếm' để quay trái."); return; }
    if (cds[key] > 0) return;
    const cost = key === "z" ? 14 : key === "x" ? 22 : key === "c" ? 30 : 42;
    if (en < cost) { Kit.toast(toastEl, "Không đủ Năng Lượng!"); return; }
    en -= cost;

    const tgt = findAimTarget(420);
    if (tgt) {
      const dx = tgt.x - S.x, dy = tgt.y - S.y, d = Math.hypot(dx, dy) || 1;
      facingX = dx / d; facingY = dy / d;
    }

    const base = (24 + S.stats.fruit * 4.2 + S.fruitMastery * 0.7) * fr.mult;
    Kit.sfx.beam();

    if (key === "z") {
      cds.z = 2.0;
      projectiles.push({ x: S.x, y: S.y, vx: facingX * 480, vy: facingY * 480, r: 15, dmg: base * 1.15, color: fr.color, life: 0.9, pierce: false, stun: 0.35 });
    } else if (key === "x") {
      cds.x = 4.2;
      fx.shake(5, 0.18);
      const tx = tgt ? tgt.x : S.x + facingX * 120;
      const ty = tgt ? tgt.y : S.y + facingY * 120;
      aoeWaves.push({ x: tx, y: ty, r: 14, maxR: 115, color: fr.color, life: 0.38, maxLife: 0.38 });
      for (const e of enemies) {
        if (e.deadTimer <= 0 && Math.hypot(e.x - tx, e.y - ty) <= 120) damageEnemy(e, base * 1.55, fr.color, 0.9);
      }
    } else if (key === "c") {
      cds.c = 6.5;
      for (let i = -2; i <= 2; i++) {
        const ang = Math.atan2(facingY, facingX) + i * 0.19;
        projectiles.push({ x: S.x, y: S.y, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, r: 13, dmg: base * 1.05, color: fr.color, life: 0.85, pierce: true, stun: 0.25 });
      }
    } else if (key === "v") {
      cds.v = 11.0;
      fx.shake(12, 0.35);
      // Light/Dragon dash + huge ultimate blast!
      if (fr.id === "light" || fr.id === "dragon") {
        S.x = Math.max(80, Math.min(WORLD_W - 80, S.x + facingX * 140));
        S.y = Math.max(80, Math.min(WORLD_H - 80, S.y + facingY * 140));
      }
      aoeWaves.push({ x: S.x, y: S.y, r: 22, maxR: 210, color: fr.color, life: 0.55, maxLife: 0.55 });
      fx.burst(S.x, S.y, fr.color, 34, 240, 6);
      for (const e of enemies) {
        if (e.deadTimer <= 0 && Math.hypot(e.x - S.x, e.y - S.y) <= 215) damageEnemy(e, base * 2.55, fr.color, 1.5);
      }
    }
  }

  // --- UI Modals ---
  const modal = document.getElementById("modal");
  function openModal(title, html) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = html;
    modal.classList.add("open");
  }
  document.getElementById("btnCloseModal").onclick = () => modal.classList.remove("open");

  document.getElementById("btnQuest").onclick = () => {
    const isl = nearestIsland();
    window.__gsAccept = (islId, isBoss) => {
      const t = ISLANDS[islId];
      S.quest = {
        islandId: t.id, targetBoss: isBoss,
        needed: isBoss ? 1 : 5, progress: 0,
        rewardXp: isBoss ? t.rewardXp * 3 : t.rewardXp,
        rewardBeli: isBoss ? t.rewardBeli * 3 : t.rewardBeli,
        label: isBoss ? `Hạ Boss ${t.bossName}` : `Diệt 5 ${t.mobName}`
      };
      Kit.save("grandsea", S);
      updateQuestBanner();
      modal.classList.remove("open");
      Kit.toast(toastEl, `Đã nhận: ${S.quest.label}!`);
    };
    window.__gsTp = (islId) => {
      const t = ISLANDS[islId];
      S.x = t.x; S.y = t.y + t.r * 0.45;
      modal.classList.remove("open");
      Kit.toast(toastEl, `Đã cập bến ${t.name}!`);
    };
    const html = ISLANDS.map((t) => `
      <div class="item-card" style="margin-bottom:6px;border-color:${t.id === isl.id ? "#38bdf8" : "#1e293b"}">
        <div class="hud-row" style="justify-content:space-between;">
          <strong>${t.name} (Lv.${t.minLv}+)</strong>
          <button class="btn btn-blue" onclick="window.__gsTp(${t.id})">Đến đảo</button>
        </div>
        <div class="hud-row" style="margin-top:5px;">
          <button class="btn btn-amber" onclick="window.__gsAccept(${t.id}, false)">Diệt 5 ${t.mobName} (+$${t.rewardBeli})</button>
          <button class="btn btn-red" onclick="window.__gsAccept(${t.id}, true)">Boss ${t.bossName} (+$${t.rewardBeli * 3})</button>
        </div>
      </div>`).join("");
    openModal("Nhiệm Vụ & Dịch Chuyển 5 Hòn Đảo", html);
  };

  document.getElementById("btnStats").onclick = () => {
    window.__gsAddStat = (key, amt) => {
      const n = Math.min(amt, S.statPoints);
      if (n <= 0) return;
      S.stats[key] += n; S.statPoints -= n;
      hp = maxHp(); en = maxEn();
      Kit.sfx.coin(); Kit.save("grandsea", S); updateHud();
      document.getElementById("btnStats").click();
    };
    const rows = [
      ["melee", "Cận Chiến (Năng lượng & Đấm)"],
      ["defense", "Phòng Thủ (Tăng HP tối đa)"],
      ["sword", "Kiếm (Sát thương Kiếm)"],
      ["fruit", "Trái Ác Quỷ (Sát thương Z/X/C/V)"]
    ];
    const html = `<div style="margin-bottom:8px;color:#fbbf24;font-family:monospace;">Điểm tiềm năng hiện có: <b>${S.statPoints}</b></div>` +
      rows.map(([k, label]) => `
        <div class="item-card" style="margin-bottom:6px;">
          <div class="hud-row" style="justify-content:space-between;">
            <span><b>${label}</b>: <span style="color:#38bdf8;font-family:monospace;">${S.stats[k]}</span></span>
            <span class="hud-row">
              <button class="btn btn-green" onclick="window.__gsAddStat('${k}',1)">+1</button>
              <button class="btn btn-blue" onclick="window.__gsAddStat('${k}',5)">+5</button>
              <button class="btn btn-amber" onclick="window.__gsAddStat('${k}',20)">+20</button>
            </span>
          </div>
        </div>`).join("");
    openModal("Bảng Chỉ Số Nhân Vật (Blox Stats)", html);
  };

  document.getElementById("btnFruitShop").onclick = () => {
    window.__gsRollFruit = () => {
      const cost = 400;
      if (S.beli < cost) { Kit.toast(toastEl, "Cần $400 Beli để quay Trái Ác Quỷ!"); return; }
      S.beli -= cost;
      const fr = FRUITS[Math.floor(Math.random() * FRUITS.length)];
      S.fruitId = fr.id;
      if (!S.ownedFruits.includes(fr.id)) S.ownedFruits.push(fr.id);
      Kit.sfx.levelUp(); Kit.save("grandsea", S); updateHud();
      Kit.toast(toastEl, `Trúng ${fr.name} (${fr.rarity})!`);
      document.getElementById("btnFruitShop").click();
    };
    window.__gsEquipFruit = (id) => { S.fruitId = id; Kit.save("grandsea", S); updateHud(); document.getElementById("btnFruitShop").click(); };
    window.__gsBuySword = (id) => {
      const sw = getSword(id);
      if (S.ownedSwords.includes(id)) { S.swordId = id; Kit.save("grandsea", S); document.getElementById("btnFruitShop").click(); return; }
      if (S.beli < sw.price) { Kit.toast(toastEl, `Cần $${sw.price} Beli!`); return; }
      S.beli -= sw.price; S.ownedSwords.push(id); S.swordId = id;
      Kit.sfx.coin(); Kit.save("grandsea", S); updateHud();
      document.getElementById("btnFruitShop").click();
    };
    const html = `
      <div class="item-card" style="margin-bottom:8px;border-color:#10b981;">
        <div class="hud-row" style="justify-content:space-between;">
          <div><strong>Quay Trái Ác Quỷ Ngẫu Nhiên (Gacha)</strong><div style="color:#94a3b8;font-size:10px;">9 trái: Lửa, Băng, Sấm, Ánh Sáng, Chấn Động, Dung Nham, Rồng...</div></div>
          <button class="btn btn-green" onclick="window.__gsRollFruit()">Quay ($400)</button>
        </div>
      </div>
      <div style="font-size:11px;font-weight:700;margin-bottom:4px;color:#38bdf8;">Trái Ác Quỷ đã sở hữu (${S.ownedFruits.length}/${FRUITS.length}):</div>
      <div class="grid-3" style="margin-bottom:10px;">${FRUITS.filter((f) => S.ownedFruits.includes(f.id)).map((f) => `
        <button class="btn ${S.fruitId === f.id ? "btn-active" : ""}" style="border-color:${f.color}" onclick="window.__gsEquipFruit('${f.id}')">${f.name.split(" (")[0]}</button>`).join("")}</div>
      <div style="font-size:11px;font-weight:700;margin-bottom:4px;color:#fbbf24;">Cửa Hàng Kiếm:</div>
      <div class="grid-2">${SWORDS.map((sw) => {
        const own = S.ownedSwords.includes(sw.id);
        return `<div class="item-card">
          <strong>${sw.name}</strong> <span style="color:#10b981;">+${sw.bonus} SĐ</span>
          <div style="margin-top:4px;"><button class="btn ${S.swordId === sw.id ? "btn-green" : "btn-amber"}" onclick="window.__gsBuySword('${sw.id}')">${S.swordId === sw.id ? "Đang cầm" : own ? "Trang bị" : "Mua $" + sw.price}</button></div>
        </div>`;
      }).join("")}</div>`;
    openModal("Cửa Hàng Trái Ác Quỷ & Kiếm", html);
  };

  document.getElementById("btnAuto").onclick = () => {
    autoFarm = !autoFarm;
    const b = document.getElementById("btnAuto");
    b.textContent = autoFarm ? "Auto: BẬT" : "Auto: Tắt";
    b.className = "btn" + (autoFarm ? " btn-green" : "");
  };

  document.getElementById("skM1").onclick = doBasicAttack;
  document.getElementById("skZ").onclick = () => castFruitSkill("z");
  document.getElementById("skX").onclick = () => castFruitSkill("x");
  document.getElementById("skC").onclick = () => castFruitSkill("c");
  document.getElementById("skV").onclick = () => castFruitSkill("v");

  window.addEventListener("keydown", (e) => {
    if (modal.classList.contains("open")) return;
    if (e.code === "KeyQ" || e.code === "Space") doBasicAttack();
    else if (e.code === "KeyZ") castFruitSkill("z");
    else if (e.code === "KeyX") castFruitSkill("x");
    else if (e.code === "KeyC") castFruitSkill("c");
    else if (e.code === "KeyV") castFruitSkill("v");
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (modal.classList.contains("open")) return;
    const rect = canvas.getBoundingClientRect();
    const wx = (e.clientX - rect.left) + camX;
    const wy = (e.clientY - rect.top) + camY;
    const dx = wx - S.x, dy = wy - S.y, d = Math.hypot(dx, dy) || 1;
    facingX = dx / d; facingY = dy / d;
    doBasicAttack();
  });

  function updateQuestBanner() {
    const el = document.getElementById("questBanner");
    if (!S.quest) {
      el.innerHTML = "Chưa có nhiệm vụ • Bấm <b>Nhiệm vụ</b> để nhận!";
    } else {
      el.innerHTML = `<b>${S.quest.label}</b>: <span style="color:#fbbf24;">${S.quest.progress}/${S.quest.needed}</span> (+$${S.quest.rewardBeli})`;
    }
  }

  function updateHud() {
    const fr = getFruit(S.fruitId);
    document.getElementById("tvLv").textContent = `Lv.${S.level}`;
    document.getElementById("tvBeli").textContent = `$${Kit.fmtNum(S.beli)}`;
    document.getElementById("hpFill").style.width = `${Math.max(0, (hp / maxHp()) * 100)}%`;
    document.getElementById("enFill").style.width = `${Math.max(0, (en / maxEn()) * 100)}%`;
    document.getElementById("tvFruit").textContent = fr ? `${fr.name.split(" (")[0]} (M.${S.fruitMastery})` : "Chưa có Trái";
    const isl = currentIsland();
    document.getElementById("tvIsland").textContent = isl ? isl.name : "Ngoài Biển (Đi Thuyền)";
    if (fr) {
      document.getElementById("lblZ").textContent = fr.skills[0];
      document.getElementById("lblX").textContent = fr.skills[1];
      document.getElementById("lblC").textContent = fr.skills[2];
      document.getElementById("lblV").textContent = fr.skills[3];
    }
  }
  updateQuestBanner();
  updateHud();

  // --- Main Game Loop ---
  let camX = 0, camY = 0, lastT = performance.now(), fruitTimer = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const t = now / 1000;

    for (const k in cds) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - dt);
    hp = Math.min(maxHp(), hp + maxHp() * 0.025 * dt);
    en = Math.min(maxEn(), en + maxEn() * 0.08 * dt);

    // Movement (Manual or Auto-Farm AI)
    const mv = input.axis();
    const onWater = !currentIsland();
    const speed = onWater ? 250 : 190;

    if (Math.hypot(mv.x, mv.y) > 0.05) {
      facingX = mv.x; facingY = mv.y;
      S.x = Math.max(40, Math.min(WORLD_W - 40, S.x + mv.x * speed * dt));
      S.y = Math.max(40, Math.min(WORLD_H - 40, S.y + mv.y * speed * dt));
    } else if (autoFarm) {
      const targetIsl = S.quest ? ISLANDS[S.quest.islandId] : nearestIsland();
      let tgt = enemies.find((e) => e.deadTimer <= 0 && e.islandId === targetIsl.id && (!S.quest || e.isBoss === S.quest.targetBoss))
        || findAimTarget(900);
      if (tgt) {
        const dx = tgt.x - S.x, dy = tgt.y - S.y, d = Math.hypot(dx, dy) || 1;
        facingX = dx / d; facingY = dy / d;
        if (d > 75) {
          S.x += facingX * speed * dt;
          S.y += facingY * speed * dt;
        } else {
          doBasicAttack();
        }
        if (d < 220) {
          if (cds.v <= 0 && en >= 42) castFruitSkill("v");
          else if (cds.c <= 0 && en >= 30) castFruitSkill("c");
          else if (cds.x <= 0 && en >= 22) castFruitSkill("x");
          else if (cds.z <= 0 && en >= 14) castFruitSkill("z");
        }
      }
    }

    // Wild Devil Fruit pickup under trees
    fruitTimer += dt;
    if (fruitTimer > 25) { fruitTimer = 0; spawnWildFruit(); }
    for (let i = wildFruits.length - 1; i >= 0; i--) {
      const wf = wildFruits[i];
      if (Math.hypot(wf.x - S.x, wf.y - S.y) < 34) {
        const fr = getFruit(wf.fruitId);
        if (fr) {
          if (!S.ownedFruits.includes(fr.id)) S.ownedFruits.push(fr.id);
          S.fruitId = fr.id;
          Kit.sfx.levelUp();
          Kit.toast(toastEl, `Nhặt được ${fr.name} hoang dã ngoài đảo!`);
          fx.burst(wf.x, wf.y, fr.color, 20);
          Kit.save("grandsea", S);
        }
        wildFruits.splice(i, 1);
      }
    }

    // Projectiles update
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (Math.random() < 0.5) fx.burst(p.x, p.y, p.color, 1, 30, 4);
      let remove = p.life <= 0;
      for (const e of enemies) {
        if (e.deadTimer <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < p.r + (e.isBoss ? 26 : 18)) {
          damageEnemy(e, p.dmg, p.color, p.stun);
          if (!p.pierce) { remove = true; break; }
        }
      }
      if (remove) projectiles.splice(i, 1);
    }

    // AoE Waves update
    for (let i = aoeWaves.length - 1; i >= 0; i--) {
      const a = aoeWaves[i];
      a.life -= dt;
      a.r = a.maxR * (1 - a.life / a.maxLife);
      if (a.life <= 0) aoeWaves.splice(i, 1);
    }

    // Enemies AI & Logia Dodge Immunity
    const activeFruit = getFruit(S.fruitId);
    for (const e of enemies) {
      if (e.deadTimer > 0) {
        e.deadTimer -= dt;
        if (e.deadTimer <= 0) { e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; }
        continue;
      }
      if (e.stun > 0) { e.stun -= dt; continue; }
      if (e.atkCd > 0) e.atkCd -= dt;
      const dist = Math.hypot(S.x - e.x, S.y - e.y);
      const aggroRange = e.hp < e.maxHp ? 280 : (e.isBoss ? 125 : 145);
      if (dist < aggroRange) {
        if (dist > 34) {
          e.x += ((S.x - e.x) / dist) * (e.isBoss ? 92 : 74) * dt;
          e.y += ((S.y - e.y) / dist) * (e.isBoss ? 92 : 74) * dt;
        } else if (e.atkCd <= 0) {
          e.atkCd = e.isBoss ? 1.15 : 1.45;
          const logiaDodge = activeFruit && activeFruit.logia && !e.isBoss && S.level >= e.level + 3;
          if (logiaDodge) {
            fx.floatText(S.x, S.y - 26, "LOGIA NÉ!", activeFruit.color, 11);
          } else {
            hp = Math.max(0, hp - e.atk);
            fx.floatText(S.x, S.y - 24, `-${e.atk}`, "#f87171", 12);
            if (hp <= 0) {
              hp = maxHp(); en = maxEn();
              const isl = nearestIsland();
              S.x = isl.x; S.y = isl.y + isl.r * 0.6;
              Kit.toast(toastEl, "Hồi sinh tại cảng đảo!");
            }
          }
        }
      }
    }

    fx.update(dt);
    updateHud();

    const sh = fx.shakeOffset();
    camX = Math.max(0, Math.min(WORLD_W - view.w, S.x - view.w / 2)) + sh.x;
    camY = Math.max(0, Math.min(WORLD_H - view.h, S.y - view.h / 2)) + sh.y;

    ctx.save();
    ctx.scale(view.dpr, view.dpr);

    // Animated Ocean Background
    ctx.fillStyle = "#063761";
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    const waveStep = 72;
    const ox = -(camX % waveStep), oy = -(camY % waveStep);
    for (let y = oy - waveStep; y < view.h + waveStep; y += waveStep) {
      for (let x = ox - waveStep; x < view.w + waveStep; x += waveStep) {
        ctx.fillRect(x + Math.sin(t * 2 + y * 0.02) * 8, y, 28, 3);
      }
    }

    ctx.save();
    ctx.translate(-camX, -camY);

    // Draw 5 Islands
    for (const isl of ISLANDS) {
      // Shallow reef ring
      ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r + 22, 0, Math.PI * 2); ctx.fill();
      // Beach sand
      ctx.fillStyle = isl.sand;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2); ctx.fill();
      // Inner terrain
      ctx.fillStyle = isl.ground;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r - 24, 0, Math.PI * 2); ctx.fill();
      // Decorative trees / pillars
      for (let k = 0; k < 6; k++) {
        const ang = k * 1.05 + isl.id;
        const tx = isl.x + Math.cos(ang) * (isl.r * 0.72);
        const ty = isl.y + Math.sin(ang) * (isl.r * 0.72);
        ctx.fillStyle = "#78350f"; ctx.fillRect(tx - 4, ty, 8, 16);
        ctx.fillStyle = isl.id === 2 ? "#bae6fd" : isl.id === 4 ? "#f97316" : "#15803d";
        ctx.beginPath(); ctx.arc(tx, ty - 4, 15, 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#f8fafc";
      ctx.strokeStyle = "#000"; ctx.lineWidth = 3;
      ctx.strokeText(`${isl.name} (Lv.${isl.minLv}+)`, isl.x, isl.y + isl.r - 36);
      ctx.fillText(`${isl.name} (Lv.${isl.minLv}+)`, isl.x, isl.y + isl.r - 36);
    }

    // Draw Wild Devil Fruits glowing under trees
    for (const wf of wildFruits) {
      const fr = getFruit(wf.fruitId);
      if (!fr) continue;
      ctx.fillStyle = fr.color;
      ctx.beginPath(); ctx.arc(wf.x, wf.y + Math.sin(t * 5) * 3, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#10b981"; ctx.fillRect(wf.x - 2, wf.y - 16, 4, 6);
    }

    // Draw AoE waves
    for (const a of aoeWaves) {
      ctx.globalAlpha = Math.max(0, a.life / a.maxLife) * 0.65;
      ctx.fillStyle = a.color;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Draw Enemies & Bosses
    for (const e of enemies) {
      if (e.deadTimer > 0) continue;
      const sz = e.isBoss ? 22 : 14;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(e.x, e.y + sz, sz, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.isBoss ? "#dc2626" : "#64748b";
      ctx.strokeStyle = e.isBoss ? "#fde047" : "#0f172a"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(e.x - sz, e.y - sz, sz * 2, sz * 2, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(e.x - 6, e.y - 5, 4, 4); ctx.fillRect(e.x + 2, e.y - 5, 4, 4);
      // HP bar
      const bw = e.isBoss ? 56 : 36;
      ctx.fillStyle = "#0f172a"; ctx.fillRect(e.x - bw / 2, e.y - sz - 14, bw, 6);
      ctx.fillStyle = e.isBoss ? "#f59e0b" : "#ef4444";
      ctx.fillRect(e.x - bw / 2, e.y - sz - 14, bw * (e.hp / e.maxHp), 6);
      ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
      ctx.fillStyle = e.isBoss ? "#fde047" : "#f8fafc";
      ctx.fillText(`${e.name} Lv.${e.level}`, e.x, e.y - sz - 18);
    }

    // Draw Projectiles
    for (const p of projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
    }

    // Draw Pirate Boat if sailing on Ocean!
    if (onWater) {
      ctx.save();
      ctx.translate(S.x, S.y + 8);
      ctx.fillStyle = "#92400e";
      ctx.beginPath(); ctx.ellipse(0, 4, 28, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(18, -6); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Draw Player (Blocky Pirate Avatar with Straw Hat + Fruit Aura + Sword!)
    if (activeFruit) {
      ctx.strokeStyle = activeFruit.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.25;
      ctx.beginPath(); ctx.arc(S.x, S.y, 20 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#1d4ed8"; ctx.fillRect(S.x - 9, S.y + 2, 18, 12);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(S.x - 10, S.y - 11, 20, 14);
    ctx.fillStyle = "#fed7aa"; ctx.fillRect(S.x - 8, S.y - 22, 16, 12);
    // Iconic Straw Hat
    ctx.fillStyle = "#facc15"; ctx.fillRect(S.x - 14, S.y - 24, 28, 4);
    ctx.fillRect(S.x - 9, S.y - 30, 18, 7);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(S.x - 9, S.y - 25, 18, 2);
    // Sword in hand
    const sw = getSword(S.swordId);
    if (sw.id !== "fists") {
      ctx.strokeStyle = sw.color; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(S.x + facingX * 10, S.y); ctx.lineTo(S.x + facingX * 32, S.y + facingY * 22); ctx.stroke();
    }

    fx.draw(ctx);
    ctx.restore();

    // Crisp Corner Minimap showing all 5 Islands!
    const mmW = 94, mmH = 70, mmX = view.w - mmW - 8, mmY = 56;
    ctx.fillStyle = "rgba(6, 18, 36, 0.82)";
    ctx.fillRect(mmX, mmY, mmW, mmH);
    ctx.strokeStyle = "#334155"; ctx.lineWidth = 1; ctx.strokeRect(mmX, mmY, mmW, mmH);
    for (const isl of ISLANDS) {
      ctx.fillStyle = isl.ground;
      ctx.beginPath();
      ctx.arc(mmX + (isl.x / WORLD_W) * mmW, mmY + (isl.y / WORLD_H) * mmH, (isl.r / WORLD_W) * mmW, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fde047";
    ctx.fillRect(mmX + (S.x / WORLD_W) * mmW - 2, mmY + (S.y / WORLD_H) * mmH - 2, 4, 4);

    ctx.restore();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

