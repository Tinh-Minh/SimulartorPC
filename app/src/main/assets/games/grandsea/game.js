(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const fx = SimPcKit.createFx();
  const input = SimPcKit.createInput(
    document.getElementById("touchPad"),
    document.getElementById("touchKnob")
  );
  const toastEl = document.getElementById("toastBanner");
  function showToast(m) { SimPcKit.toast(toastEl, m); }

  const FRUITS = [
    { id: "rubber", name: "Trái Cao Su",    rarity: "Phổ Thông",   color: "#f472b6", logia: false, mult: 1.18, skills: ["Đấm Dài", "Liên Hoàn"] },
    { id: "flame",  name: "Trái Lửa",       rarity: "Hiếm",        color: "#f97316", logia: true,  mult: 1.25, skills: ["Hỏa Quyền", "Cột Lửa"] },
    { id: "ice",    name: "Trái Băng",      rarity: "Hiếm",        color: "#38bdf8", logia: true,  mult: 1.28, skills: ["Mũi Băng", "Kỷ Băng Hà"] },
    { id: "dark",   name: "Trái Bóng Tối",  rarity: "Hiếm",        color: "#64748b", logia: true,  mult: 1.32, skills: ["Xoáy Đen", "Hắc Ám"] },
    { id: "light",  name: "Trái Ánh Sáng",  rarity: "Sử Thi",      color: "#facc15", logia: true,  mult: 1.42, skills: ["Tia Laser", "Quang Tốc"] },
    { id: "rumble", name: "Trái Sấm",       rarity: "Sử Thi",      color: "#22d3ee", logia: true,  mult: 1.48, skills: ["Tia Sét", "Bão Lôi"] },
    { id: "quake",  name: "Trái Chấn Động", rarity: "Huyền Thoại", color: "#e2e8f0", logia: false, mult: 1.56, skills: ["Sóng Chấn", "Sóng Thần"] },
    { id: "magma",  name: "Trái Dung Nham", rarity: "Huyền Thoại", color: "#ef4444", logia: true,  mult: 1.62, skills: ["Đấm Nham", "Núi Lửa"] },
    { id: "dragon", name: "Trái Rồng",      rarity: "Thần Thoại",  color: "#10b981", logia: false, mult: 1.80, skills: ["Hơi Rồng", "Hóa Rồng"] }
  ];

  const SWORDS = [
    { id: "fists",   name: "Quyền Cước",        price: 0,     bonus: 0,   color: "#cbd5e1" },
    { id: "cutlass", name: "Kiếm Cutlass",      price: 450,   bonus: 14,  color: "#94a3b8" },
    { id: "katana",  name: "Tam Phong Kiếm",    price: 1800,  bonus: 36,  color: "#38bdf8" },
    { id: "bisento", name: "Bá Đao Hoàng Kim",  price: 6500,  bonus: 82,  color: "#fbbf24" },
    { id: "yoru",    name: "Hắc Dạ Kiếm",       price: 18000, bonus: 185, color: "#10b981" }
  ];

  const ISLANDS = [
    { id: 0, name: "Đảo Khởi Đầu",        minLv: 1,  x: 520,  y: 520,  r: 300, sand: "#fde68a", grass: "#22c55e", mobName: "Cướp Biển",       mobLv: 2,  bossName: "Thuyền Trưởng Sắt", bossLv: 15,  reqXp: 90,   beli: 220 },
    { id: 1, name: "Rừng Khỉ Cổ Thụ",     minLv: 15, x: 1550, y: 480,  r: 330, sand: "#fcd34d", grass: "#15803d", mobName: "Khỉ Chiến",       mobLv: 18, bossName: "Vua Khỉ Gorilla",   bossLv: 35,  reqXp: 280,  beli: 650 },
    { id: 2, name: "Làng Tuyết Băng",     minLv: 35, x: 2450, y: 650,  r: 330, sand: "#cbd5e1", grass: "#e0f2fe", mobName: "Chiến Binh Băng", mobLv: 38, bossName: "Đô Đốc Băng",       bossLv: 60,  reqXp: 680,  beli: 1500 },
    { id: 3, name: "Pháo Đài Thiết Giáp", minLv: 60, x: 860,  y: 1580, r: 350, sand: "#94a3b8", grass: "#475569", mobName: "Lính Thiết Giáp", mobLv: 64, bossName: "Phó Đô Đốc",        bossLv: 90,  reqXp: 1500, beli: 3200 },
    { id: 4, name: "Đảo Núi Lửa",         minLv: 90, x: 2200, y: 1620, r: 370, sand: "#78350f", grass: "#7f1d1d", mobName: "Hỏa Quỷ",         mobLv: 95, bossName: "Chúa Tể Dung Nham", bossLv: 120, reqXp: 3800, beli: 7500 }
  ];

  const SPRITES = {};
  SimPcKit.preloadImages({
    pirate: "assets/pirate.png",
    boat: "assets/boat.png",
    fruits_trio: "assets/fruits_trio.png",
    boss_magma: "assets/boss_magma.png"
  }).then((imgs) => Object.assign(SPRITES, imgs));

  const WORLD_W = 3000;
  const WORLD_H = 2200;

  function defaultState() {
    return {
      created: false,
      charName: "Thuyền Trưởng",
      x: 520, y: 540, facing: 1,
      level: 1, xp: 0, beli: 500, statPoints: 3,
      stats: { melee: 5, defense: 5, sword: 3, fruit: 6 },
      fruitId: "flame",
      ownedFruits: ["flame"],
      swordId: "fists",
      ownedSwords: ["fists"],
      quest: null,
      auto: false,
      boatMode: false,
      tutorialStep: 0
    };
  }

  let st = defaultState();
  let hp = 150;
  let enemies = [];
  let blasts = [];
  let modalOpen = false;
  let gameReady = false;
  let lowPerf = false;

  // Batch rewards for current island
  let rewardBucket = { islandId: 0, mobKills: 0, bossKills: 0 };
  let lastRewardFlush = Date.now();
  let lastSnapQueued = Date.now();
  const cd = { sword: 0, f1: 0, f2: 0, dash: 0 };

  function xpToNext(lv) { return 80 + lv * lv * 14; }
  function getMaxHp() { return 100 + st.stats.defense * 18 + st.level * 12; }
  function getCurFruit() { return FRUITS.find((f) => f.id === st.fruitId) || FRUITS[1]; }
  function getCurSword() { return SWORDS.find((s) => s.id === st.swordId) || SWORDS[0]; }

  function applyCloudState(data) {
    if (!data || !data.character) return;
    const c = data.character;
    st.created = !!c.created;
    st.charName = c.char_name || "Thuyền Trưởng";
    st.x = Number(c.x || 520);
    st.y = Number(c.y || 540);
    st.level = Number(c.level || 1);
    st.xp = Number(c.xp || 0);
    st.beli = Number(c.beli || 0);
    st.statPoints = Number(c.stat_points || 0);
    st.stats = {
      melee: Number(c.melee || 5),
      defense: Number(c.defense || 5),
      sword: Number(c.sword || 3),
      fruit: Number(c.fruit || 6)
    };
    st.fruitId = c.equipped_fruit_id || "flame";
    st.swordId = c.equipped_sword_id || "fists";
    st.ownedFruits = Array.isArray(data.ownedFruits) && data.ownedFruits.length ? data.ownedFruits : ["flame"];
    st.ownedSwords = Array.isArray(data.ownedSwords) ? data.ownedSwords.map((x) => x.sword_id) : ["fists"];
    if (!st.ownedSwords.includes("fists")) st.ownedSwords.unshift("fists");

    if (data.quest && data.quest.status === "ACTIVE") {
      st.quest = {
        islandId: Number(data.quest.island_id),
        targetBoss: !!data.quest.target_boss,
        needed: Number(data.quest.needed),
        progress: Number(data.quest.progress),
        rewardXp: Number(data.quest.reward_xp),
        rewardBeli: Number(data.quest.reward_beli),
        label: data.quest.label
      };
    } else {
      st.quest = null;
    }
    hp = Math.min(getMaxHp(), hp || getMaxHp());
    updateTutorialBanner();
    syncHud();
  }

  function saveLocalOnly() {
    if (!SimPcKit.cloud.isCloudActive()) SimPcKit.save("grandsea", st);
  }

  function queueCloudSnapshot(immediate = false) {
    if (SimPcKit.cloud.isCloudActive()) {
      SimPcKit.cloud.queueSnapshot({ x: Math.round(st.x), y: Math.round(st.y) }, immediate);
    } else {
      saveLocalOnly();
    }
  }

  async function flushRewards(force = false) {
    if (rewardBucket.mobKills <= 0 && rewardBucket.bossKills <= 0) return;
    if (!SimPcKit.cloud.isCloudActive()) { saveLocalOnly(); return; }
    const { islandId, mobKills, bossKills } = rewardBucket;
    rewardBucket = { islandId, mobKills: 0, bossKills: 0 };
    lastRewardFlush = Date.now();
    const res = await SimPcKit.cloud.runRpc("rpc_gs_claim_rewards", {
      p_island_id: islandId,
      p_mob_kills: mobKills,
      p_boss_kills: bossKills,
      p_operation_id: SimPcKit.uuid()
    });
    if (res.ok && res.data && res.data.state) applyCloudState(res.data.state);
    else {
      rewardBucket.mobKills += mobKills;
      rewardBucket.bossKills += bossKills;
    }
  }

  async function runEconomyRpc(fn, args, offlineFn) {
    if (SimPcKit.cloud.isCloudActive()) {
      await flushRewards(true);
      const res = await SimPcKit.cloud.runRpc(fn, args);
      if (res.ok && res.data) {
        if (res.data.state) applyCloudState(res.data.state);
        return res;
      }
      showToast(res.error || "Giao dịch thất bại trên Cloud");
      return res;
    }
    const out = offlineFn();
    saveLocalOnly();
    syncHud();
    return out;
  }

  function currentIsland() {
    let best = ISLANDS[0], bestD = 9e9;
    for (const isl of ISLANDS) {
      const d = Math.hypot(st.x - isl.x, st.y - isl.y);
      if (d < bestD) { bestD = d; best = isl; }
    }
    return best;
  }

  function isOnLand(x, y) {
    return ISLANDS.some((isl) => Math.hypot(x - isl.x, y - isl.y) <= isl.r);
  }

  function spawnWorldEnemies() {
    enemies = [];
    for (const isl of ISLANDS) {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.5;
        const ex = isl.x + Math.cos(ang) * (isl.r * 0.55);
        const ey = isl.y + Math.sin(ang) * (isl.r * 0.55);
        enemies.push({
          islandId: isl.id, isBoss: false,
          name: `${isl.mobName} Lv.${isl.mobLv}`,
          lv: isl.mobLv, x: ex, y: ey, homeX: ex, homeY: ey,
          hp: 55 + isl.mobLv * 24, maxHp: 55 + isl.mobLv * 24,
          atk: 4 + isl.mobLv * 2.1,
          xp: 18 + isl.mobLv * 7, beli: 18 + isl.mobLv * 5,
          respawn: 0, atkCd: 0.7, hitFlash: 0, facing: -1
        });
      }
      enemies.push({
        islandId: isl.id, isBoss: true,
        name: `👑 ${isl.bossName} Lv.${isl.bossLv}`,
        lv: isl.bossLv, x: isl.x, y: isl.y - isl.r * 0.48, homeX: isl.x, homeY: isl.y - isl.r * 0.48,
        hp: 260 + isl.bossLv * 78, maxHp: 260 + isl.bossLv * 78,
        atk: 12 + isl.bossLv * 4.5,
        xp: 110 + isl.bossLv * 28, beli: 140 + isl.bossLv * 24,
        respawn: 0, atkCd: 0.9, hitFlash: 0, facing: -1
      });
    }
  }

  function updateTutorialBanner() {
    const el = document.getElementById("tutorialBar");
    if (!st.created || st.tutorialStep >= 4) { el.style.display = "none"; return; }
    const msgs = [
      "Bước 1/4: Bấm [📜 Nhiệm Vụ] để nhận nhiệm vụ đánh Cướp Biển ở Đảo Khởi Đầu!",
      "Bước 2/4: Dùng [J / K / L] tiêu diệt quái, lên cấp & cộng [⚡ Cộng Điểm].",
      "Bước 3/4: Thử [🍎 Random Trái] để quay Trái Ác Quỷ miễn nhiễm sát thương thường (Logia)!",
      "Bước 4/4: Bấm [B / 4] gọi Thuyền ra khơi chinh phục Đảo Núi Lửa!"
    ];
    el.style.display = "block";
    el.innerHTML = `${msgs[Math.min(3, st.tutorialStep)]} <button id="btnSkipGsTut" class="btn" style="padding:1px 5px;margin-left:4px">Ẩn</button>`;
    el.querySelector("#btnSkipGsTut").onclick = () => { st.tutorialStep = 4; updateTutorialBanner(); };
  }

  function syncHud() {
    const f = getCurFruit();
    const maxHp = getMaxHp();
    const needXp = xpToNext(st.level);
    document.getElementById("hudTitle").textContent = `${st.charName} • Lv.${st.level}`;
    document.getElementById("hpFill").style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    document.getElementById("hpText").textContent = `${Math.ceil(hp)}/${maxHp}`;
    document.getElementById("xpFill").style.width = `${Math.max(0, Math.min(100, (st.xp / needXp) * 100))}%`;
    document.getElementById("xpText").textContent = `${Math.floor(st.xp)}/${needXp}`;
    document.getElementById("beliText").textContent = SimPcKit.fmtNum(st.beli);
    document.getElementById("ptsText").textContent = st.statPoints;
    document.getElementById("ptsDot").textContent = st.statPoints;

    const pill = document.getElementById("fruitPill");
    pill.textContent = `${f.name}${f.logia ? " (Logia)" : ""}`;
    pill.style.background = f.color;
    document.getElementById("skF1Name").textContent = f.skills[0];
    document.getElementById("skF2Name").textContent = f.skills[1];

    const qHud = document.getElementById("questHud");
    qHud.textContent = st.quest
      ? `📜 ${st.quest.label}: ${st.quest.progress}/${st.quest.needed}`
      : `📜 Chưa có nhiệm vụ (Bấm [📜 Nhiệm Vụ])`;

    const autoBtn = document.getElementById("btnAuto");
    autoBtn.textContent = st.auto ? "🤖 AUTO: BẬT [Q]" : "🤖 AUTO [Q]";
    autoBtn.classList.toggle("btn-green", st.auto);
  }

  function grantProgress(xpGain, beliGain, enemy) {
    st.xp += xpGain;
    st.beli += beliGain;
    while (st.xp >= xpToNext(st.level)) {
      st.xp -= xpToNext(st.level);
      st.level++;
      st.statPoints += 3;
      hp = getMaxHp();
      fx.floatText(st.x, st.y - 54, `🎉 LÊN CẤP ${st.level}! +3 Điểm`, "#facc15", 15);
      SimPcKit.sfx.levelUp();
    }
    if (st.quest && enemy.islandId === st.quest.islandId && enemy.isBoss === st.quest.targetBoss) {
      st.quest.progress++;
      if (st.quest.progress >= st.quest.needed) {
        st.xp += st.quest.rewardXp;
        st.beli += st.quest.rewardBeli;
        showToast(`✅ Hoàn thành ${st.quest.label}! +${st.quest.rewardBeli} Beli`);
        st.quest = null;
        if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
      }
    }
    rewardBucket.islandId = enemy.islandId;
    if (enemy.isBoss) rewardBucket.bossKills++;
    else rewardBucket.mobKills++;
    if (Date.now() - lastRewardFlush >= 30000) flushRewards();
    syncHud();
  }

  function hitEnemy(en, dmg) {
    if (en.respawn > 0) return;
    en.hp -= dmg;
    en.hitFlash = 0.16;
    fx.floatText(en.x, en.y - 42, `-${SimPcKit.fmtNum(dmg)}`, "#fef08a", 13);
    fx.burst(en.x, en.y - 16, getCurFruit().color, 8, 130, 3);
    if (en.hp <= 0) {
      en.respawn = en.isBoss ? 8.0 : 2.5;
      grantProgress(en.xp, en.beli, en);
      SimPcKit.sfx.coin();
    }
  }

  function slashAttack() {
    if (cd.sword > 0 || modalOpen || !st.created) return;
    cd.sword = 0.28;
    const sw = getCurSword();
    const dmg = Math.floor((14 + st.stats.melee * 2.1 + st.stats.sword * 2.8 + sw.bonus * 2.4));
    for (const en of enemies) {
      if (en.respawn > 0) continue;
      if (Math.hypot(en.x - st.x, en.y - st.y) < 98) hitEnemy(en, dmg);
    }
    SimPcKit.sfx.hit();
    fx.burst(st.x + st.facing * 36, st.y - 12, sw.color, 6, 110, 3);
  }

  function fruitSkill(tier) {
    if (modalOpen || !st.created) return;
    if (tier === 1 && cd.f1 > 0) return;
    if (tier === 2 && cd.f2 > 0) return;
    cd[tier === 1 ? "f1" : "f2"] = tier === 1 ? 0.65 : 1.75;
    const f = getCurFruit();
    const base = 22 + st.stats.fruit * (tier === 1 ? 3.5 : 5.8);
    const dmg = Math.floor(base * f.mult);
    blasts.push({
      x: st.x + st.facing * 26, y: st.y - 12,
      vx: st.facing * (tier === 1 ? 480 : 620),
      vy: 0,
      r: tier === 1 ? 16 : 28,
      color: f.color, dmg, life: 1.0
    });
    SimPcKit.sfx.beam();
  }

  function dashSoru() {
    if (cd.dash > 0 || modalOpen || !st.created) return;
    cd.dash = 1.1;
    st.x = Math.max(40, Math.min(WORLD_W - 40, st.x + st.facing * 145));
    fx.burst(st.x, st.y, "#e2e8f0", 10, 120, 3);
  }

  // --- Modals ---
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  function openModal(t, html) { modalOpen = true; modalTitle.textContent = t; modalBody.innerHTML = html; modalBackdrop.classList.add("open"); }
  function closeModal() { modalOpen = false; modalBackdrop.classList.remove("open"); }
  document.getElementById("btnModalClose").onclick = () => {
    if (!st.created) { showToast("Hãy đặt tên Hải Tặc trước!"); return; }
    closeModal();
  };

  function openCharCreator() {
    openModal("Ra Khơi • Tạo Nhân Vật Hải Tặc", `
      <p style="font-size:12px;color:#cbd5e1;margin:0 0 8px">Đặt tên Thuyền Trưởng để lưu tiến trình, Trái Ác Quỷ & Beli trên Cloud:</p>
      <input id="gsCharName" class="auth-input" value="Thuyền Trưởng" maxlength="18" />
      <button id="btnGsCreate" class="btn btn-green" style="width:100%;padding:9px">⛵ Khởi hành từ Đảo Khởi Đầu</button>
    `);
    modalBody.querySelector("#btnGsCreate").onclick = async () => {
      const name = (modalBody.querySelector("#gsCharName").value || "Thuyền Trưởng").trim();
      const res = await runEconomyRpc("rpc_gs_create_character", { p_char_name: name }, () => {
        st.created = true; st.charName = name; return { ok: true };
      });
      if (res.ok) {
        st.created = true; st.charName = name; hp = getMaxHp();
        closeModal(); updateTutorialBanner(); syncHud();
      }
    };
  }

  function openStatsModal() {
    openModal(`Cộng Chỉ Số (Điểm còn: ${st.statPoints})`, `
      <div class="grid-2">
        ${[
          { k: "melee", n: "Quyền Cước (Melee)", v: st.stats.melee },
          { k: "defense", n: "Phòng Thủ (+Max HP)", v: st.stats.defense },
          { k: "sword", n: "Kiếm Thuật (Sword)", v: st.stats.sword },
          { k: "fruit", n: "Trái Ác Quỷ (Fruit)", v: st.stats.fruit }
        ].map((r) => `
          <div class="item-card">
            <b>${r.n}: ${r.v}</b>
            <div style="display:flex;gap:6px;margin-top:6px">
              <button data-st="${r.k}" data-amt="1" class="btn btn-blue" style="flex:1">+1</button>
              <button data-st="${r.k}" data-amt="5" class="btn btn-green" style="flex:1">+5</button>
            </div>
          </div>
        `).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-st]").forEach((b) => {
      b.onclick = async () => {
        const k = b.dataset.st, amt = Number(b.dataset.amt);
        const res = await runEconomyRpc("rpc_gs_add_stat", {
          p_stat: k, p_amount: amt, p_operation_id: SimPcKit.uuid()
        }, () => {
          const n = Math.min(amt, st.statPoints);
          if (n <= 0) return { ok: false };
          st.statPoints -= n; st.stats[k] += n; return { ok: true };
        });
        if (res.ok) openStatsModal();
      };
    });
  }
  document.getElementById("btnStats").onclick = openStatsModal;

  function openFruitModal() {
    openModal("Kho & Quay Trái Ác Quỷ (Server-RNG • 800 Beli)", `
      <div class="item-card" style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <img src="assets/fruits_trio.png" style="width:52px;height:52px;object-fit:contain" />
        <div style="flex:1">
          <b>Quay Ngẫu Nhiên Trái Ác Quỷ</b>
          <div style="font-size:10.5px;color:#94a3b8">Tỉ lệ Logia/Thần Thoại quay trên máy chủ. Miễn nhiễm quái dưới cấp!</div>
          <button id="btnRollFruit" class="btn btn-amber" style="margin-top:5px">🎲 Quay Trái (800 Beli)</button>
        </div>
      </div>
      <div class="grid-3">
        ${st.ownedFruits.map((fid) => {
          const f = FRUITS.find((x) => x.id === fid);
          if (!f) return "";
          const eq = st.fruitId === fid;
          return `<div class="item-card" style="border-color:${eq ? f.color : "#1e293b"}">
            <b style="color:${f.color}">${f.name}</b>
            <div style="font-size:10px;color:#94a3b8">${f.rarity} • x${f.mult}</div>
            <button data-eq-f="${fid}" class="btn ${eq ? "btn-green" : "btn-blue"}" style="width:100%;margin-top:4px">${eq ? "Đang ăn" : "Sử dụng"}</button>
          </div>`;
        }).join("")}
      </div>
    `);
    modalBody.querySelector("#btnRollFruit").onclick = async () => {
      const res = await runEconomyRpc("rpc_gs_roll_fruit", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.beli < 800) return { ok: false };
        st.beli -= 800;
        const pick = FRUITS[Math.floor(Math.random() * FRUITS.length)];
        if (!st.ownedFruits.includes(pick.id)) st.ownedFruits.push(pick.id);
        st.fruitId = pick.id;
        return { ok: true, data: { rolled: pick } };
      });
      if (res.ok) {
        if (st.tutorialStep === 2) { st.tutorialStep = 3; updateTutorialBanner(); }
        showToast(`🍎 Trúng ${res.data?.rolled?.name || getCurFruit().name}!`);
        openFruitModal();
      }
    };
    modalBody.querySelectorAll("[data-eq-f]").forEach((b) => {
      b.onclick = async () => {
        const fid = b.dataset.eqF;
        await runEconomyRpc("rpc_gs_equip_fruit", { p_fruit_id: fid }, () => { st.fruitId = fid; return { ok: true }; });
        openFruitModal();
      };
    });
  }
  document.getElementById("btnFruit").onclick = openFruitModal;

  function openSwordModal() {
    openModal("Cửa Hàng Kiếm & Hải Trình (5 Đảo)", `
      <div class="grid-2" style="margin-bottom:8px">
        ${SWORDS.map((sw) => {
          const own = st.ownedSwords.includes(sw.id);
          const eq = st.swordId === sw.id;
          return `<div class="item-card">
            <b style="color:${sw.color}">${sw.name}</b> (+${sw.bonus} ST)
            <button data-sw="${sw.id}" class="btn ${eq ? "btn-green" : own ? "btn-blue" : "btn-amber"}" style="width:100%;margin-top:4px">
              ${eq ? "✓ Đang cầm" : own ? "Trang bị" : `Mua ${SimPcKit.fmtNum(sw.price)} Beli`}
            </button>
          </div>`;
        }).join("")}
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:4px">Tọa độ các Đảo (tự lái thuyền hoặc dịch chuyển nhanh khi đủ Lv):</div>
      <div class="grid-2">
        ${ISLANDS.map((i) => `<button data-tp-i="${i.id}" class="btn">${i.name} (Lv.${i.minLv}+)</button>`).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-sw]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.sw;
        const sw = SWORDS.find((x) => x.id === id);
        const res = await runEconomyRpc("rpc_gs_buy_or_equip_sword", {
          p_sword_id: id, p_operation_id: SimPcKit.uuid()
        }, () => {
          if (!st.ownedSwords.includes(id)) {
            if (st.beli < sw.price) return { ok: false };
            st.beli -= sw.price; st.ownedSwords.push(id);
          }
          st.swordId = id;
          return { ok: true };
        });
        if (res.ok) openSwordModal();
      };
    });
    modalBody.querySelectorAll("[data-tp-i]").forEach((b) => {
      b.onclick = () => {
        const isl = ISLANDS[Number(b.dataset.tpI)];
        st.x = isl.x; st.y = isl.y + 40;
        queueCloudSnapshot(true);
        closeModal();
        showToast(`⚓ Đã cập bến ${isl.name}`);
      };
    });
  }
  document.getElementById("btnSword").onclick = openSwordModal;

  document.getElementById("btnQuest").onclick = () => {
    const isl = currentIsland();
    openModal(`NPC Giao Nhiệm Vụ • ${isl.name}`, `
      <div class="item-card" style="margin-bottom:8px">
        ${st.quest ? `Đang làm: <b>${st.quest.label}</b> (${st.quest.progress}/${st.quest.needed})` : "Chưa có nhiệm vụ đang nhận."}
      </div>
      <div class="grid-2">
        <button id="btnQMob" class="btn btn-green" style="padding:10px">
          ⚔️ Diệt 5 ${isl.mobName}<br><small>+${isl.reqXp} XP • +${isl.beli} Beli</small>
        </button>
        <button id="btnQBoss" class="btn btn-amber" style="padding:10px">
          👑 Hạ 1 ${isl.bossName}<br><small>+${isl.reqXp * 3} XP • +${isl.beli * 3} Beli</small>
        </button>
      </div>
    `);
    const accept = async (isBoss) => {
      const res = await runEconomyRpc("rpc_gs_quest_accept", {
        p_island_id: isl.id, p_target_boss: isBoss
      }, () => {
        st.quest = {
          islandId: isl.id, targetBoss: isBoss,
          needed: isBoss ? 1 : 5, progress: 0,
          rewardXp: isBoss ? isl.reqXp * 3 : isl.reqXp,
          rewardBeli: isBoss ? isl.beli * 3 : isl.beli,
          label: isBoss ? `Hạ ${isl.bossName}` : `Diệt 5 ${isl.mobName}`
        };
        return { ok: true };
      });
      if (res.ok) {
        if (st.tutorialStep === 0) { st.tutorialStep = 1; updateTutorialBanner(); }
        showToast("📜 Đã nhận nhiệm vụ mới!");
        closeModal();
        syncHud();
      }
    };
    modalBody.querySelector("#btnQMob").onclick = () => accept(false);
    modalBody.querySelector("#btnQBoss").onclick = () => accept(true);
  };

  // --- Controls ---
  document.getElementById("skSword").onclick = slashAttack;
  document.getElementById("skF1").onclick = () => fruitSkill(1);
  document.getElementById("skF2").onclick = () => fruitSkill(2);
  document.getElementById("skDash").onclick = dashSoru;
  document.getElementById("skBoat").onclick = () => {
    st.boatMode = !st.boatMode;
    if (st.boatMode && st.tutorialStep === 3) { st.tutorialStep = 4; updateTutorialBanner(); }
    showToast(st.boatMode ? "⛵ Đã hạ thủy Thuyền Hải Tặc!" : "🏃 Đã cất thuyền.");
  };
  document.getElementById("btnAuto").onclick = () => { st.auto = !st.auto; syncHud(); };
  document.getElementById("btnAudio").onclick = (e) => {
    SimPcKit.setMuted(!SimPcKit.isMuted());
    e.currentTarget.textContent = SimPcKit.isMuted() ? "🔇" : "🔊";
  };

  window.addEventListener("keydown", (e) => {
    if (!st.created || modalOpen) return;
    if (e.code === "KeyJ" || e.code === "Digit1") slashAttack();
    if (e.code === "KeyK" || e.code === "Digit2") fruitSkill(1);
    if (e.code === "KeyL" || e.code === "Digit3") fruitSkill(2);
    if (e.code === "Space") dashSoru();
    if (e.code === "KeyB" || e.code === "Digit4") document.getElementById("skBoat").click();
    if (e.code === "KeyQ") document.getElementById("btnAuto").click();
  });
  window.addEventListener("simpc-focus-changed", (e) => { lowPerf = !!(e.detail && e.detail.focused === false); });

  function drawSprite(img, x, y, size, facing) {
    ctx.save();
    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -size / 2, -size * 0.72, size, size);
    else { ctx.fillStyle = "#38bdf8"; ctx.fillRect(-size / 3, -size / 2, size * 0.66, size * 0.8); }
    ctx.restore();
  }

  const canvasMetric = SimPcKit.setupCanvas(canvas);
  let lastTs = performance.now();
  let frameSkip = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (lowPerf && (++frameSkip % 3 !== 0)) return;

    const vw = canvasMetric.w;
    const vh = canvasMetric.h;
    ctx.setTransform(canvasMetric.dpr, 0, 0, canvasMetric.dpr, 0, 0);
    cd.sword = Math.max(0, cd.sword - dt);
    cd.f1 = Math.max(0, cd.f1 - dt);
    cd.f2 = Math.max(0, cd.f2 - dt);
    cd.dash = Math.max(0, cd.dash - dt);

    if (gameReady && st.created) {
      const ax = input.axis();
      let mx = ax.x, my = ax.y;

      if (st.auto && !modalOpen && Math.abs(mx) < 0.1 && Math.abs(my) < 0.1) {
        const isl = st.quest ? ISLANDS[st.quest.islandId] : currentIsland();
        const target = enemies.filter((e) => e.islandId === isl.id && e.respawn <= 0 && (!st.quest || e.isBoss === st.quest.targetBoss))
          .sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0];
        if (target) {
          const dx = target.x - st.x, dy = target.y - st.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 64) { mx = dx / dist; my = dy / dist; }
          else {
            st.facing = Math.sign(dx) || 1;
            if (cd.f1 <= 0) fruitSkill(1);
            else slashAttack();
          }
        }
      }

      const onWater = !isOnLand(st.x, st.y);
      const speed = (onWater && !st.boatMode) ? 145 : (st.boatMode && onWater ? 340 : 250);
      if (Math.hypot(mx, my) > 0.05) {
        st.x = Math.max(40, Math.min(WORLD_W - 40, st.x + mx * speed * dt));
        st.y = Math.max(40, Math.min(WORLD_H - 40, st.y + my * speed * dt));
        if (Math.abs(mx) > 0.1) st.facing = Math.sign(mx);
      }

      const f = getCurFruit();
      for (const en of enemies) {
        if (en.respawn > 0) { en.respawn -= dt; if (en.respawn <= 0) en.hp = en.maxHp; continue; }
        en.hitFlash = Math.max(0, en.hitFlash - dt);
        const d = Math.hypot(st.x - en.x, st.y - en.y);
        if (d < 220) {
          en.facing = Math.sign(st.x - en.x) || 1;
          if (d > 54) {
            en.x += ((st.x - en.x) / d) * 78 * dt;
            en.y += ((st.y - en.y) / d) * 78 * dt;
          } else {
            en.atkCd -= dt;
            if (en.atkCd <= 0) {
              en.atkCd = 1.25;
              if (f.logia && !en.isBoss && st.level > en.lv + 2) {
                fx.floatText(st.x, st.y - 44, "Logia Miễn Nhiễm!", "#38bdf8", 11);
              } else {
                hp -= en.atk;
                if (hp <= 0) {
                  hp = getMaxHp();
                  st.x = ISLANDS[0].x; st.y = ISLANDS[0].y + 40;
                  showToast("☠️ Rơi xuống biển! Hồi sinh tại Đảo Khởi Đầu!");
                  queueCloudSnapshot(true);
                }
              }
            }
          }
        }
      }

      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.x += b.vx * dt; b.life -= dt;
        let hit = false;
        for (const en of enemies) {
          if (en.respawn > 0) continue;
          if (Math.hypot(en.x - b.x, en.y - b.y) < b.r + (en.isBoss ? 38 : 26)) {
            hitEnemy(en, b.dmg); hit = true; break;
          }
        }
        if (hit || b.life <= 0) blasts.splice(i, 1);
      }

      if (Date.now() - lastSnapQueued >= 15000) {
        lastSnapQueued = Date.now();
        queueCloudSnapshot(false);
      }
      if (Math.random() < 0.2) syncHud();
    }

    fx.update(dt);

    // Draw Ocean
    ctx.fillStyle = "#0369a1";
    ctx.fillRect(0, 0, vw, vh);

    const camX = Math.max(0, Math.min(WORLD_W - vw, st.x - vw / 2));
    const camY = Math.max(0, Math.min(WORLD_H - vh, st.y - vh / 2));
    ctx.save();
    ctx.translate(-camX, -camY);

    // Animated sea wave lines
    ctx.strokeStyle = "rgba(186,230,253,0.18)";
    ctx.lineWidth = 2;
    const step = 120;
    const sx0 = Math.floor(camX / step) * step;
    const sy0 = Math.floor(camY / step) * step;
    for (let x = sx0; x < camX + vw + step; x += step) {
      for (let y = sy0; y < camY + vh + step; y += step) {
        const wave = Math.sin(now * 0.002 + x * 0.02 + y * 0.02) * 8;
        ctx.beginPath();
        ctx.moveTo(x + wave, y);
        ctx.quadraticCurveTo(x + 25 + wave, y - 8, x + 50 + wave, y);
        ctx.stroke();
      }
    }

    // Draw Islands
    for (const isl of ISLANDS) {
      ctx.fillStyle = "rgba(56,189,248,0.22)";
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r + 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isl.sand;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isl.grass;
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r * 0.84, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${isl.name} (Lv.${isl.minLv}+)`, isl.x, isl.y - isl.r + 26);
    }

    // Draw Enemies
    for (const en of enemies) {
      if (en.respawn > 0) continue;
      if (en.x < camX - 90 || en.x > camX + vw + 90 || en.y < camY - 90 || en.y > camY + vh + 90) continue;
      const sz = en.isBoss ? 86 : 54;
      if (en.hitFlash > 0) ctx.filter = "brightness(1.8)";
      drawSprite(en.isBoss ? SPRITES.boss_magma : SPRITES.pirate, en.x, en.y, sz, en.facing);
      ctx.filter = "none";

      ctx.fillStyle = "#0f172a"; ctx.fillRect(en.x - 24, en.y - sz * 0.78 - 10, 48, 5);
      ctx.fillStyle = en.isBoss ? "#f59e0b" : "#ef4444";
      ctx.fillRect(en.x - 24, en.y - sz * 0.78 - 10, 48 * Math.max(0, en.hp / en.maxHp), 5);
      ctx.fillStyle = "#f8fafc"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(en.name, en.x, en.y - sz * 0.78 - 14);
    }

    // Draw Player / Boat
    if (st.created) {
      const onWater = !isOnLand(st.x, st.y);
      if (st.boatMode || onWater) {
        drawSprite(SPRITES.boat, st.x, st.y + 8, 72, st.facing);
      }
      drawSprite(SPRITES.pirate, st.x, st.y - (st.boatMode || onWater ? 14 : 0), 62, st.facing);
    }

    // Blasts
    for (const b of blasts) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }

    fx.draw(ctx);
    ctx.restore();
  }

  SimPcKit.cloud.initSessionOverlay({
    gameId: "grandsea",
    gameTitle: "Grand Sea",
    onCloudStateLoaded: (data) => {
      st = defaultState();
      applyCloudState(data);
      gameReady = true;
      if (!st.created) openCharCreator();
      else { spawnWorldEnemies(); syncHud(); }
    },
    onPlayOffline: () => {
      const saved = SimPcKit.load("grandsea", null);
      st = Object.assign(defaultState(), saved || {});
      gameReady = true;
      if (!st.created) openCharCreator();
      else { hp = getMaxHp(); spawnWorldEnemies(); syncHud(); updateTutorialBanner(); }
    }
  });

  window.addEventListener("beforeunload", () => { flushRewards(true); queueCloudSnapshot(true); });
  requestAnimationFrame(loop);
})();
