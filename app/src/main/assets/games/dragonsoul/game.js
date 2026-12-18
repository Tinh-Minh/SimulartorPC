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

  const PLANETS = {
    earth:  { name: "Trái Đất (Kame)", badge: "#38bdf8", bonusDesc: "+15% Vàng rơi & Tiềm Năng" },
    namek:  { name: "Namek Thần Thánh", badge: "#10b981", bonusDesc: "+20% Máu tối đa & Hồi KI nhanh" },
    saiyan: { name: "Hành Tinh Saiyan", badge: "#f97316", bonusDesc: "+20% Sức Đánh & Bạo kích" }
  };

  const MAPS = [
    { id: 0, name: "Làng Aru (An toàn)",  bgTop: "#0c2d48", bgBot: "#145da0", ground: "#2e8b57", reqSm: 0,       mobHp: 120,    mobAtk: 6,    mobTn: 90,     gold: 26,   sprite: "mob_dino", mobName: "Khủng Long Con" },
    { id: 1, name: "Rừng Xanh Bất Tận",   bgTop: "#052e16", bgBot: "#166534", ground: "#15803d", reqSm: 5000,    mobHp: 580,    mobAtk: 22,   mobTn: 360,    gold: 72,   sprite: "mob_ape",  mobName: "Khi Đột Hoang" },
    { id: 2, name: "Đảo Kame Thần Quy",   bgTop: "#083344", bgBot: "#0284c7", ground: "#eab308", reqSm: 28000,   mobHp: 2100,   mobAtk: 70,   mobTn: 1250,   gold: 210,  sprite: "mob_golem",mobName: "Giáp Binh Biển" },
    { id: 3, name: "Hành Tinh Namek",     bgTop: "#064e3b", bgBot: "#047857", ground: "#10b981", reqSm: 140000,  mobHp: 8500,   mobAtk: 230,  mobTn: 4800,   gold: 580,  sprite: "mob_ape",  mobName: "Lính Fide Xanh" },
    { id: 4, name: "Núi Đá Thần Linh",    bgTop: "#3b0764", bgBot: "#6b21a8", ground: "#475569", reqSm: 650000,  mobHp: 32000,  mobAtk: 780,  mobTn: 16500,  gold: 1650, sprite: "mob_golem",mobName: "Hộ Vệ Thần" },
    { id: 5, name: "Đấu Trường Vũ Trụ",   bgTop: "#1e0924", bgBot: "#450a0a", ground: "#334155", reqSm: 2500000, mobHp: 115000, mobAtk: 2100, mobTn: 55000,  gold: 5200, sprite: "boss_cosmic", mobName: "Chiến Binh Hủy Diệt", hasBoss: true }
  ];

  const SHOP_ITEMS = [
    { id: "ao_vai",    slot: "ao",   name: "Áo Vải Thô",           hp: 180,   ki: 0,     atk: 0,    def: 8,   mult: 1.0, currency: "GOLD", price: 300 },
    { id: "ao_giap",   slot: "ao",   name: "Áo Giáp Chiến",        hp: 1800,  ki: 0,     atk: 0,    def: 65,  mult: 1.0, currency: "GOLD", price: 4500 },
    { id: "ao_than",   slot: "ao",   name: "Áo Thần Linh",         hp: 14000, ki: 2000,  atk: 0,    def: 320, mult: 1.0, currency: "GOLD", price: 45000 },
    { id: "gang_da",   slot: "gang", name: "Găng Da",              hp: 0,     ki: 0,     atk: 32,   def: 0,   mult: 1.0, currency: "GOLD", price: 400 },
    { id: "gang_vang", slot: "gang", name: "Găng Hoàng Kim",       hp: 0,     ki: 0,     atk: 320,  def: 0,   mult: 1.0, currency: "GOLD", price: 6500 },
    { id: "gang_than", slot: "gang", name: "Găng Hủy Diệt",        hp: 0,     ki: 0,     atk: 2400, def: 0,   mult: 1.0, currency: "GOLD", price: 60000 },
    { id: "rada_1",    slot: "rada", name: "Rađa Dò Chiến Lực",    hp: 250,   ki: 250,   atk: 45,   def: 15,  mult: 1.0, currency: "GOLD", price: 1200 },
    { id: "rada_vip",  slot: "rada", name: "Rađa Cấp 12 (VIP)",    hp: 4500,  ki: 4500,  atk: 650,  def: 110, mult: 1.0, currency: "GOLD", price: 24000 },
    { id: "ct_goku",   slot: "ct",   name: "Cải Trang Chiến Binh", hp: 1500,  ki: 1500,  atk: 250,  def: 40,  mult: 1.5, currency: "GEM",  price: 25 },
    { id: "ct_ssj",    slot: "ct",   name: "Cải Trang Thần Vũ Trụ",hp: 12000, ki: 12000, atk: 1800, def: 280, mult: 2.5, currency: "GEM",  price: 90 }
  ];

  const QUESTS = [
    { id: "q1", title: "Làm nóng cơ thể", desc: "Hạ 5 quái bất kỳ ở Làng Aru hoặc Rừng Xanh", targetKills: 5, rewardGold: 400, rewardGem: 5 },
    { id: "q2", title: "Thợ săn Giáp Binh", desc: "Đạt 30,000 Sức Mạnh & Hạ 15 quái", targetKills: 15, minSm: 30000, rewardGold: 2800, rewardGem: 12 },
    { id: "q3", title: "Ánh sáng Namek", desc: "Đạt 150,000 SM & Trang bị ít nhất 1 món đồ", targetKills: 25, minSm: 150000, rewardGold: 12000, rewardGem: 25 },
    { id: "q4", title: "Chinh phục Boss Vũ Trụ", desc: "Tiêu diệt Boss Hắc Ám ở Map 5", targetBoss: 1, rewardGold: 35000, rewardGem: 50 }
  ];

  const SPRITES = {};
  SimPcKit.preloadImages({
    hero_idle: "assets/hero_idle.png",
    hero_run: "assets/hero_run.png",
    hero_blast: "assets/hero_blast.png",
    hero_fly: "assets/hero_fly.png",
    mob_dino: "assets/mob_dino.png",
    mob_ape: "assets/mob_ape.png",
    mob_golem: "assets/mob_golem.png",
    boss_cosmic: "assets/boss_cosmic.png"
  }).then((imgs) => Object.assign(SPRITES, imgs));

  function makeDefaultChar() {
    return {
      created: false,
      charName: "Chiến Binh",
      planet: "earth",
      mapId: 0,
      unlockedMapMax: 0,
      x: 240, y: 240, vx: 0, vy: 0, facing: 1,
      sm: 1500, tn: 800, gold: 600, gem: 25,
      baseHp: 220, baseKi: 180, baseAtk: 24, baseDef: 6, critChance: 10,
      gear: { ao: null, gang: null, rada: null, ct: null },
      owned: [],
      stars: 0,
      beans: 3, treeBeans: 2, lastBeanAt: Date.now(),
      dragonBalls: [0, 0, 0, 0, 0, 0, 0],
      hasDisciple: false, discipleSm: 1500,
      x2BuffUntil: 0,
      auto: false,
      killsTotal: 0, bossKillsTotal: 0,
      questIndex: 0,
      tutorialStep: 0
    };
  }

  let st = makeDefaultChar();
  let mobs = [];
  let blasts = [];
  let drops = [];
  let hp = 220, ki = 180;
  let charging = false;
  let modalOpen = false;
  let gameReady = false;
  let lowPerf = false;

  // Batching reward delta for Supabase Cloud RPC
  let pendingKills = 0;
  let pendingBossKills = 0;
  let lastRewardFlushMs = Date.now();
  let lastSnapQueuedMs = Date.now();

  const cd = { punch: 0, blast: 0, beam: 0 };
  let attackAnimUntil = 0;
  const WORLD_W = 1480;
  const GROUND_Y = 318;
  const TREE_X = 110;
  const NPC_X = 215;

  function applyCloudState(data) {
    if (!data || !data.character) return;
    const c = data.character;
    st.created = !!c.created;
    st.charName = c.char_name || "Chiến Binh";
    st.planet = c.planet || "earth";
    st.mapId = Math.max(0, Math.min(5, Number(c.map_id || 0)));
    st.unlockedMapMax = Math.max(st.mapId, Number(c.unlocked_map_max || 0));
    st.x = Number(c.x || 240);
    st.y = Math.min(GROUND_Y, Math.max(70, Number(c.y || 240)));
    st.sm = Number(c.sm || 1500);
    st.tn = Number(c.tn || 0);
    st.gold = Number(c.gold || 0);
    st.gem = Number(c.gem || 0);
    st.baseHp = Number(c.base_hp || 220);
    st.baseKi = Number(c.base_ki || 180);
    st.baseAtk = Number(c.base_atk || 24);
    st.baseDef = Number(c.base_def || 6);
    st.critChance = Number(c.crit_chance || 10);
    st.stars = Number(c.stars || 0);
    st.beans = Number(c.beans || 0);
    st.treeBeans = Number(c.tree_beans || 0);
    st.hasDisciple = !!c.has_disciple;
    st.discipleSm = Number(c.disciple_sm || 1500);
    st.auto = !!c.auto_farm;
    st.x2BuffUntil = c.x2_buff_until ? Date.parse(c.x2_buff_until) : 0;
    st.gear = Object.assign({ ao: null, gang: null, rada: null, ct: null }, data.gear || {});
    st.owned = Array.isArray(data.inventory) ? data.inventory.map((it) => it.item_id) : [];
    if (Array.isArray(data.dragonBalls) && data.dragonBalls.length === 7) {
      st.dragonBalls = data.dragonBalls.map((n) => Number(n || 0));
    }
    const derived = getDerivedStats();
    hp = Math.min(derived.maxHp, hp || derived.maxHp);
    ki = Math.min(derived.maxKi, ki || derived.maxKi);
    updateTutorialBanner();
    syncHud();
  }

  function saveLocalOnly() {
    if (!SimPcKit.cloud.isCloudActive()) {
      SimPcKit.save("dragonsoul", {
        ...st,
        lastBeanAt: Date.now()
      });
    }
  }

  function queueCloudSnapshot(immediate = false) {
    if (SimPcKit.cloud.isCloudActive()) {
      SimPcKit.cloud.queueSnapshot({
        map_id: st.mapId,
        x: Math.round(st.x),
        y: Math.round(st.y),
        auto_farm: !!st.auto
      }, immediate);
    } else {
      saveLocalOnly();
    }
  }

  async function flushPendingRewards(force = false) {
    if (pendingKills <= 0 && pendingBossKills <= 0) return;
    if (!SimPcKit.cloud.isCloudActive()) {
      saveLocalOnly();
      return;
    }
    const mk = pendingKills;
    const bk = pendingBossKills;
    pendingKills = 0;
    pendingBossKills = 0;
    lastRewardFlushMs = Date.now();
    const res = await SimPcKit.cloud.runRpc("rpc_ds_claim_rewards", {
      p_map_id: st.mapId,
      p_mob_kills: mk,
      p_boss_kills: bk,
      p_operation_id: SimPcKit.uuid()
    });
    if (res.ok && res.data && res.data.state) {
      applyCloudState(res.data.state);
    } else {
      // Restore delta so next sync retries seamlessly
      pendingKills += mk;
      pendingBossKills += bk;
    }
  }

  async function runEconomyRpc(fn, args, offlineApplyFn) {
    if (SimPcKit.cloud.isCloudActive()) {
      await flushPendingRewards(true);
      const res = await SimPcKit.cloud.runRpc(fn, args);
      if (res.ok && res.data) {
        if (res.data.state) applyCloudState(res.data.state);
        return res;
      }
      showToast(res.error || "Thao tác bị từ chối trên Cloud");
      return res;
    } else {
      const out = offlineApplyFn();
      saveLocalOnly();
      syncHud();
      return out;
    }
  }

  function getDerivedStats() {
    let maxHp = st.baseHp;
    let maxKi = st.baseKi;
    let atk = st.baseAtk;
    let def = st.baseDef;
    let mult = 1.0;

    if (st.planet === "namek") maxHp = Math.floor(maxHp * 1.2);
    if (st.planet === "saiyan") atk = Math.floor(atk * 1.2);

    ["ao", "gang", "rada", "ct"].forEach((s) => {
      const it = SHOP_ITEMS.find((x) => x.id === st.gear[s]);
      if (it) { maxHp += it.hp; maxKi += it.ki; atk += it.atk; def += it.def; mult *= it.mult; }
    });

    const starBonus = 1 + st.stars * 0.14;
    const discipleBonus = st.hasDisciple ? Math.floor(st.discipleSm * 0.002) : 0;
    const isX2 = SimPcKit.cloud.serverNowMs() < st.x2BuffUntil;
    if (isX2) mult *= 2.0;
    if (st.planet === "earth") mult *= 1.15;

    return {
      maxHp: Math.floor(maxHp * starBonus),
      maxKi: Math.floor(maxKi * starBonus),
      atk: Math.floor(atk * starBonus) + discipleBonus,
      def: Math.floor(def * starBonus),
      crit: st.critChance + (st.planet === "saiyan" ? 6 : 0),
      tnsmMult: mult,
      isX2
    };
  }

  function updateTutorialBanner() {
    const el = document.getElementById("tutorialBar");
    if (!st.created || st.tutorialStep >= 5) { el.style.display = "none"; return; }
    const msgs = [
      "Bước 1/4: Dùng [WASD] di chuyển & bấm [J / 1] đánh Khủng Long Con!",
      "Bước 2/4: Mở [⚡ Chỉ số] để cộng Tiềm Năng hoặc mua Áo/Găng ở [🛒 Cửa Hàng].",
      "Bước 3/4: Bấm [🤖 AUTO] để treo máy tự đánh hoặc [E / 4] ăn Đậu Thần.",
      "Bước 4/4: Săn đủ Sức Mạnh sang Map mới & diệt Boss Vũ Trụ (Map 5) để triệu hồi Rồng!"
    ];
    el.style.display = "block";
    el.innerHTML = `${msgs[Math.min(3, st.tutorialStep)]} <button id="btnSkipTut" class="btn" style="padding:1px 5px;margin-left:4px">Ẩn</button>`;
    const skip = el.querySelector("#btnSkipTut");
    if (skip) skip.onclick = () => { st.tutorialStep = 5; updateTutorialBanner(); };
  }

  function syncHud() {
    const d = getDerivedStats();
    document.getElementById("hudTitle").textContent = `${st.charName} • ${st.stars}★`;
    document.getElementById("hpFill").style.width = `${Math.max(0, Math.min(100, (hp / d.maxHp) * 100))}%`;
    document.getElementById("hpText").textContent = `${SimPcKit.fmtNum(hp)}/${SimPcKit.fmtNum(d.maxHp)}`;
    document.getElementById("kiFill").style.width = `${Math.max(0, Math.min(100, (ki / d.maxKi) * 100))}%`;
    document.getElementById("kiText").textContent = `${SimPcKit.fmtNum(ki)}/${SimPcKit.fmtNum(d.maxKi)}`;
    document.getElementById("smText").textContent = SimPcKit.fmtNum(st.sm);
    document.getElementById("tnText").textContent = SimPcKit.fmtNum(st.tn);
    document.getElementById("tnDot").textContent = SimPcKit.fmtNum(st.tn);
    document.getElementById("goldText").textContent = SimPcKit.fmtNum(st.gold);
    document.getElementById("gemText").textContent = SimPcKit.fmtNum(st.gem);
    document.getElementById("beanCount").textContent = st.beans;
    document.getElementById("mapBadge").textContent = MAPS[st.mapId].name.split(" ")[0];

    const buffEl = document.getElementById("buffBadge");
    if (d.isX2) {
      const remSec = Math.max(0, Math.ceil((st.x2BuffUntil - SimPcKit.cloud.serverNowMs()) / 1000));
      buffEl.style.display = "inline";
      buffEl.textContent = `⚡x2 TN (${Math.floor(remSec / 60)}p${remSec % 60}s)`;
    } else {
      buffEl.style.display = "none";
    }

    document.getElementById("discipleHud").textContent = st.hasDisciple ? `🤝 Đệ: ${SimPcKit.fmtNum(st.discipleSm)}` : "";
    const autoBtn = document.getElementById("btnAuto");
    autoBtn.textContent = st.auto ? "🤖 AUTO: BẬT [Q]" : "🤖 AUTO: Tắt [Q]";
    autoBtn.classList.toggle("btn-green", st.auto);

    const dbRow = document.getElementById("dbRow");
    dbRow.innerHTML = st.dragonBalls.map((c, idx) =>
      `<span class="db-dot ${c > 0 ? "owned" : ""}" title="${idx + 1} Sao">${c > 0 ? (idx + 1) : ""}</span>`
    ).join("");
  }

  function spawnMobs() {
    mobs = [];
    const m = MAPS[st.mapId];
    if (st.mapId === 0) {
      for (let i = 0; i < 3; i++) mobs.push(makeMob(m, 520 + i * 240, false));
      return;
    }
    const count = 4;
    for (let i = 0; i < count; i++) mobs.push(makeMob(m, 340 + i * 250, false));
    if (m.hasBoss) mobs.push(makeMob(m, 1180, true));
  }

  function makeMob(m, x, isBoss) {
    const mult = isBoss ? 8 : 1;
    return {
      x, y: GROUND_Y,
      homeX: x,
      hp: m.mobHp * mult, maxHp: m.mobHp * mult,
      atk: m.mobAtk * (isBoss ? 2.5 : 1),
      tn: m.mobTn * (isBoss ? 12 : 1),
      gold: m.gold * (isBoss ? 15 : 1),
      spriteKey: isBoss ? "boss_cosmic" : m.sprite,
      isBoss,
      name: isBoss ? "BOSS Vũ Trụ Hắc Ám" : m.mobName,
      hitFlash: 0, atkTimer: 0.6 + Math.random(), respawn: 0, facing: -1
    };
  }

  function switchMap(id) {
    const target = MAPS[id];
    if (st.sm < target.reqSm) {
      showToast(`Cần ${SimPcKit.fmtNum(target.reqSm)} Sức Mạnh để vào ${target.name}!`);
      return;
    }
    flushPendingRewards(true);
    st.mapId = id;
    st.unlockedMapMax = Math.max(st.unlockedMapMax, id);
    st.x = 180; st.y = GROUND_Y;
    blasts = []; drops = [];
    spawnMobs();
    queueCloudSnapshot(true);
    syncHud();
    showToast(`Đã dịch chuyển tới ${target.name}`);
  }

  // --- Combat & Actions ---
  function dealDamage(mob, dmg, isCrit) {
    if (mob.respawn > 0) return;
    mob.hp -= dmg;
    mob.hitFlash = 0.16;
    fx.floatText(mob.x, mob.y - (mob.isBoss ? 84 : 56), (isCrit ? "💥 " : "-") + SimPcKit.fmtNum(dmg), isCrit ? "#facc15" : "#ffffff", isCrit ? 15 : 12);
    fx.burst(mob.x, mob.y - 30, isCrit ? "#facc15" : "#38bdf8", isCrit ? 14 : 7, 140, 3);
    if (mob.hp <= 0) onMobKilled(mob);
  }

  function onMobKilled(mob) {
    const d = getDerivedStats();
    const gainTn = Math.floor(mob.tn * d.tnsmMult);
    const gainSm = Math.floor(gainTn * 0.85);
    const gainGold = mob.gold + (st.planet === "earth" ? Math.ceil(mob.gold * 0.15) : 0);

    st.sm += gainSm;
    st.tn += gainTn;
    st.gold += gainGold;
    st.killsTotal++;
    if (mob.isBoss) st.bossKillsTotal++;
    if (st.hasDisciple) st.discipleSm += Math.floor(gainSm * 0.5);

    if (st.tutorialStep === 0 && st.killsTotal >= 3) {
      st.tutorialStep = 1;
      updateTutorialBanner();
      showToast("Hoàn thành bước 1! Hãy bấm [⚡ Chỉ số] hoặc [🛒 Cửa Hàng]");
    }

    pendingKills += mob.isBoss ? 0 : 1;
    if (mob.isBoss) pendingBossKills += 1;

    // Dragon ball drop chance
    const dropChance = mob.isBoss ? 0.92 : (0.04 + st.mapId * 0.015);
    if (Math.random() < dropChance) {
      const starIdx = Math.min(6, Math.floor(Math.random() * (mob.isBoss ? 7 : Math.min(7, st.mapId + 2))));
      st.dragonBalls[starIdx] = (st.dragonBalls[starIdx] || 0) + 1;
      drops.push({ x: mob.x, y: mob.y - 20, label: `Ngọc ${starIdx + 1}★`, life: 2.0 });
      showToast(`✨ Nhặt được Ngọc Rồng ${starIdx + 1} Sao!`);
    }
    fx.floatText(mob.x, mob.y - 68, `+${SimPcKit.fmtNum(gainTn)} TN  +${gainGold}V`, "#34d399", 12);
    SimPcKit.sfx.coin();

    mob.respawn = mob.isBoss ? 7.0 : 2.3;
    if (Date.now() - lastRewardFlushMs >= 30000) flushPendingRewards();
    syncHud();
  }

  function attackPunch() {
    if (cd.punch > 0 || modalOpen || !st.created) return;
    cd.punch = 0.25;
    attackAnimUntil = performance.now() + 200;
    const d = getDerivedStats();
    let hit = false;
    for (const m of mobs) {
      if (m.respawn > 0) continue;
      if (Math.abs(m.x - st.x) < 102 && Math.abs(m.y - st.y) < 88) {
        const isCrit = Math.random() * 100 < d.crit;
        dealDamage(m, Math.floor(d.atk * (isCrit ? 1.9 : 1.0)), isCrit);
        hit = true;
      }
    }
    SimPcKit.sfx.hit();
    if (!hit) fx.burst(st.x + st.facing * 40, st.y - 30, "#94a3b8", 4, 80, 2);
  }

  function attackBlast(isKame) {
    if (modalOpen || !st.created) return;
    const d = getDerivedStats();
    const cost = Math.max(8, Math.floor(d.maxKi * (isKame ? 0.16 : 0.06)));
    if (ki < cost) { showToast("Không đủ KI! Bấm [R / 5] để Tụ KI."); return; }
    if (isKame && cd.beam > 0) return;
    if (!isKame && cd.blast > 0) return;

    ki -= cost;
    attackAnimUntil = performance.now() + 260;
    cd[isKame ? "beam" : "blast"] = isKame ? 1.4 : 0.48;
    blasts.push({
      x: st.x + st.facing * 32, y: st.y - 36,
      vx: st.facing * (isKame ? 660 : 520),
      dmg: Math.floor(d.atk * (isKame ? 2.85 : 1.45)),
      r: isKame ? 24 : 11,
      color: isKame ? "#38bdf8" : "#facc15",
      life: 1.3
    });
    SimPcKit.sfx.beam();
  }

  async function useBean() {
    if (st.beans <= 0 && st.treeBeans <= 0) {
      showToast("Chưa có Đậu Thần trên cây (hãy chờ vài giây)!");
      return;
    }
    const res = await runEconomyRpc("rpc_ds_harvest_and_eat_bean", { p_action: "EAT" }, () => {
      if (st.beans <= 0 && st.treeBeans > 0) { st.beans += st.treeBeans; st.treeBeans = 0; }
      if (st.beans <= 0) return { ok: false };
      st.beans--;
      return { ok: true };
    });
    if (res.ok) {
      const d = getDerivedStats();
      hp = d.maxHp; ki = d.maxKi;
      if (res.data && typeof res.data.beans === "number") {
        st.beans = res.data.beans;
        st.treeBeans = res.data.tree_beans;
      }
      fx.burst(st.x, st.y - 26, "#4ade80", 16, 130, 4);
      SimPcKit.sfx.heal();
      showToast("💚 Đã ăn Đậu Thần! Hồi đầy 100% HP & KI!");
      if (st.tutorialStep === 2) { st.tutorialStep = 3; updateTutorialBanner(); }
      syncHud();
    }
  }

  // --- Modals (Char Creation / Map / Stats / Bag / Shop / Quests / Wish) ---
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  function openModal(title, html) {
    modalOpen = true;
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.classList.add("open");
  }
  function closeModal() {
    modalOpen = false;
    modalBackdrop.classList.remove("open");
  }
  document.getElementById("btnModalClose").onclick = () => {
    if (!st.created) { showToast("Hãy chọn hành tinh và tạo nhân vật trước!"); return; }
    closeModal();
  };

  function openCharacterCreatorModal() {
    let selectedPlanet = st.planet || "earth";
    openModal("Tạo Chiến Binh Mới • Dragon Soul", `
      <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px">Đặt tên & chọn Hành Tinh xuất phát của bạn:</div>
      <input id="dsCharName" class="auth-input" value="Chiến Binh" maxlength="18" placeholder="Tên nhân vật (2-18 ký tự)" />
      <div class="grid-3" style="margin-bottom:10px">
        ${Object.entries(PLANETS).map(([k, p]) => `
          <div class="item-card ds-planet-card" data-planet="${k}" style="cursor:pointer;border-color:${k === selectedPlanet ? p.badge : "#1e293b"}">
            <b style="color:${p.badge}">${p.name}</b>
            <div style="font-size:10px;color:#94a3b8;margin-top:3px">${p.bonusDesc}</div>
          </div>
        `).join("")}
      </div>
      <button id="btnConfirmCreateChar" class="btn btn-green" style="width:100%;padding:9px">🚀 Bắt đầu hành trình</button>
    `);
    modalBody.querySelectorAll(".ds-planet-card").forEach((c) => {
      c.onclick = () => {
        selectedPlanet = c.dataset.planet;
        modalBody.querySelectorAll(".ds-planet-card").forEach((x) => {
          x.style.borderColor = x.dataset.planet === selectedPlanet ? PLANETS[x.dataset.planet].badge : "#1e293b";
        });
      };
    });
    modalBody.querySelector("#btnConfirmCreateChar").onclick = async () => {
      const charName = (modalBody.querySelector("#dsCharName").value || "Chiến Binh").trim();
      const res = await runEconomyRpc("rpc_ds_create_character", {
        p_planet: selectedPlanet,
        p_char_name: charName
      }, () => {
        st.created = true;
        st.planet = selectedPlanet;
        st.charName = charName;
        return { ok: true };
      });
      if (res.ok) {
        st.created = true;
        const d = getDerivedStats();
        hp = d.maxHp; ki = d.maxKi;
        closeModal();
        spawnMobs();
        updateTutorialBanner();
        syncHud();
      }
    };
  }

  document.getElementById("btnMap").onclick = () => {
    openModal("Bản Đồ Vũ Trụ (6 Khu Vực)", `
      <div class="grid-2">
        ${MAPS.map((m) => {
          const locked = st.sm < m.reqSm;
          return `<div class="item-card" style="border-color:${m.id === st.mapId ? "#38bdf8" : "#1e293b"}">
            <div style="font-weight:700;color:${locked ? "#64748b" : "#f8fafc"}">${m.id + 1}. ${m.name}</div>
            <div style="font-size:10px;color:#94a3b8;margin:3px 0">${m.mobName} • TN: ${SimPcKit.fmtNum(m.mobTn)} ${m.hasBoss ? "• 👑 BOSS" : ""}</div>
            <button data-map="${m.id}" class="btn ${m.id === st.mapId ? "btn-blue" : locked ? "" : "btn-green"}" style="width:100%">
              ${m.id === st.mapId ? "Đang ở đây" : locked ? `Cần ${SimPcKit.fmtNum(m.reqSm)} SM` : "Dịch chuyển"}
            </button>
          </div>`;
        }).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-map]").forEach((b) => {
      b.onclick = () => { closeModal(); switchMap(Number(b.dataset.map)); };
    });
  };

  function openCharModal() {
    const d = getDerivedStats();
    const hpCost = Math.floor(st.baseHp * 1.2);
    const kiCost = Math.floor(st.baseKi * 1.2);
    const atkCost = Math.floor(st.baseAtk * 18);
    const defCost = Math.floor(500 + st.baseDef * 90);
    const critCost = Math.floor(1500 + st.critChance * 900);
    const starCost = 600 + st.stars * 900;

    openModal(`Chỉ Số Chiến Binh (${st.charName})`, `
      <div class="item-card" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <b>HP:</b> ${SimPcKit.fmtNum(d.maxHp)} | <b>KI:</b> ${SimPcKit.fmtNum(d.maxKi)} | <b>SĐ:</b> ${SimPcKit.fmtNum(d.atk)} | <b>Giáp:</b> ${SimPcKit.fmtNum(d.def)} | <b>Chí mạng:</b> ${d.crit}%<br>
          <span style="color:#38bdf8">Tiềm Năng hiện có: <b>${SimPcKit.fmtNum(st.tn)}</b> • Hệ số TN: x${d.tnsmMult.toFixed(2)}</span>
        </div>
        <button id="btnDsStarUp" class="btn btn-amber">★ Cường hóa (${st.stars}★ → ${st.stars + 1}★ | ${SimPcKit.fmtNum(starCost)}V)</button>
      </div>
      <div class="grid-2">
        ${[
          { k: "hp", n: "Tăng Máu Gốc (+40 HP)", c: hpCost },
          { k: "ki", n: "Tăng KI Gốc (+35 KI)", c: kiCost },
          { k: "atk", n: "Tăng Sức Đánh (+5 ATK)", c: atkCost },
          { k: "def", n: "Tăng Giáp (+3 DEF)", c: defCost },
          { k: "crit", n: "Tăng Chí Mạng (+1%, tối đa 65%)", c: critCost }
        ].map((r) => `
          <div class="item-card">
            <div style="font-weight:700">${r.n}</div>
            <div style="font-size:10px;color:#94a3b8;margin:2px 0">Tốn ~${SimPcKit.fmtNum(r.c)} TN / lần</div>
            <div style="display:flex;gap:4px">
              <button data-stat="${r.k}" data-cnt="1" class="btn btn-blue" style="flex:1">+1</button>
              <button data-stat="${r.k}" data-cnt="10" class="btn btn-green" style="flex:1">+10</button>
            </div>
          </div>
        `).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-stat]").forEach((btn) => {
      btn.onclick = async () => {
        const stat = btn.dataset.stat;
        const cnt = Number(btn.dataset.cnt);
        const res = await runEconomyRpc("rpc_ds_spend_tn", {
          p_stat: stat, p_count: cnt, p_operation_id: SimPcKit.uuid()
        }, () => {
          for (let i = 0; i < cnt; i++) {
            let cost = stat === "hp" ? Math.floor(st.baseHp * 1.2) : stat === "ki" ? Math.floor(st.baseKi * 1.2) : stat === "atk" ? Math.floor(st.baseAtk * 18) : stat === "def" ? Math.floor(500 + st.baseDef * 90) : Math.floor(1500 + st.critChance * 900);
            if (st.tn < cost || (stat === "crit" && st.critChance >= 65)) break;
            st.tn -= cost;
            if (stat === "hp") st.baseHp += 40;
            else if (stat === "ki") st.baseKi += 35;
            else if (stat === "atk") st.baseAtk += 5;
            else if (stat === "def") st.baseDef += 3;
            else st.critChance += 1;
          }
          return { ok: true };
        });
        if (res.ok) {
          if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
          SimPcKit.sfx.coin();
          openCharModal();
        }
      };
    });
    modalBody.querySelector("#btnDsStarUp").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_upgrade_star", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.gold < starCost || st.stars >= 7) return { ok: false };
        st.gold -= starCost;
        if (Math.random() * 100 < Math.max(25, 92 - st.stars * 10)) { st.stars++; showToast(`★ Cường hóa thành công lên ${st.stars}★!`); }
        else showToast("💨 Cường hóa trượt!");
        return { ok: true };
      });
      if (res.ok) openCharModal();
    };
  }
  document.getElementById("btnChar").onclick = openCharModal;

  function openBagModal() {
    openModal("Túi Đồ & Trang Bị Đang Mặc", `
      <div class="grid-2" style="margin-bottom:8px">
        ${["ao", "gang", "rada", "ct"].map((slot) => {
          const cur = SHOP_ITEMS.find((x) => x.id === st.gear[slot]);
          return `<div class="item-card"><b>Slot ${slot.toUpperCase()}:</b> ${cur ? cur.name : "<span style='color:#64748b'>Trống</span>"}</div>`;
        }).join("")}
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:6px">Vật phẩm sở hữu (${st.owned.length}):</div>
      <div class="grid-2">
        ${st.owned.length ? st.owned.map((id) => {
          const it = SHOP_ITEMS.find((x) => x.id === id);
          if (!it) return "";
          const eq = st.gear[it.slot] === it.id;
          return `<div class="item-card">
            <b>${it.name}</b>
            <div style="font-size:10px;color:#94a3b8">+${it.hp}HP +${it.atk}ATK ${it.mult > 1 ? `x${it.mult}TN` : ""}</div>
            <button data-eq="${it.id}" class="btn ${eq ? "btn-green" : "btn-blue"}" style="width:100%;margin-top:4px">${eq ? "✓ Đang mặc" : "Trang bị"}</button>
          </div>`;
        }).join("") : "<div style='color:#64748b;font-size:12px'>Chưa có trang bị nào. Hãy ghé Cửa Hàng!</div>"}
      </div>
    `);
    modalBody.querySelectorAll("[data-eq]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.eq;
        const it = SHOP_ITEMS.find((x) => x.id === id);
        await runEconomyRpc("rpc_ds_equip_item", { p_item_id: id }, () => {
          if (it) st.gear[it.slot] = it.id;
          return { ok: true };
        });
        openBagModal();
      };
    });
  }
  document.getElementById("btnBag").onclick = openBagModal;

  function openShopModal() {
    openModal("Cửa Hàng Santa & Bùa Phép", `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        <button id="btnBuyBuff" class="btn btn-amber">⚡ Bùa x2 TN (5 phút) - 10 Ngọc</button>
        <button id="btnUnlockDisciple" class="btn btn-blue" ${st.hasDisciple ? "disabled" : ""}>${st.hasDisciple ? "✓ Đã có Đệ Tử" : "🤝 Tuyển Đệ Tử - 30 Ngọc"}</button>
      </div>
      <div class="grid-2">
        ${SHOP_ITEMS.map((it) => {
          const own = st.owned.includes(it.id);
          return `<div class="item-card">
            <div style="font-weight:700">${it.name}</div>
            <div style="font-size:10px;color:#94a3b8;margin:2px 0">+${it.hp} HP | +${it.atk} ATK | +${it.def} DEF ${it.mult > 1 ? `| x${it.mult} TN` : ""}</div>
            <button data-buy="${it.id}" class="btn ${own ? "btn-green" : "btn-amber"}" style="width:100%" ${own ? "disabled" : ""}>
              ${own ? "✓ Đã sở hữu" : `Mua ${SimPcKit.fmtNum(it.price)} ${it.currency === "GEM" ? "Ngọc" : "Vàng"}`}
            </button>
          </div>`;
        }).join("")}
      </div>
    `);
    modalBody.querySelector("#btnBuyBuff").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_buy_buff", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.gem < 10) return { ok: false };
        st.gem -= 10; st.x2BuffUntil = Math.max(Date.now(), st.x2BuffUntil) + 300000;
        return { ok: true };
      });
      if (res.ok) { showToast("⚡ Bùa x2 TN đã kích hoạt trong 5 phút!"); openShopModal(); }
    };
    modalBody.querySelector("#btnUnlockDisciple").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_unlock_disciple", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.gem < 30 || st.hasDisciple) return { ok: false };
        st.gem -= 30; st.hasDisciple = true; return { ok: true };
      });
      if (res.ok) { showToast("🤝 Đã chiêu mộ Đệ Tử chiến đấu!"); openShopModal(); }
    };
    modalBody.querySelectorAll("[data-buy]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.buy;
        const it = SHOP_ITEMS.find((x) => x.id === id);
        const res = await runEconomyRpc("rpc_ds_buy_item", { p_item_id: id, p_operation_id: SimPcKit.uuid() }, () => {
          if (it.currency === "GEM" && st.gem < it.price) return { ok: false };
          if (it.currency === "GOLD" && st.gold < it.price) return { ok: false };
          if (it.currency === "GEM") st.gem -= it.price; else st.gold -= it.price;
          if (!st.owned.includes(id)) st.owned.push(id);
          st.gear[it.slot] = id;
          return { ok: true };
        });
        if (res.ok) {
          if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
          SimPcKit.sfx.coin();
          showToast(`Đã mua & trang bị ${it.name}!`);
          openShopModal();
        }
      };
    });
  }
  document.getElementById("btnShop").onclick = openShopModal;

  document.getElementById("btnQuest").onclick = () => {
    openModal("Bảng Nhiệm Vụ • Quy Lão & Trưởng Lão", `
      <div style="display:flex;flex-direction:column;gap:8px">
        ${QUESTS.map((q, idx) => {
          const done = idx < st.questIndex;
          const active = idx === st.questIndex;
          const okKills = !q.targetKills || st.killsTotal >= q.targetKills;
          const okBoss = !q.targetBoss || st.bossKillsTotal >= q.targetBoss;
          const okSm = !q.minSm || st.sm >= q.minSm;
          const ready = active && okKills && okBoss && okSm;
          return `<div class="item-card" style="border-color:${ready ? "#10b981" : active ? "#38bdf8" : "#1e293b"}">
            <div style="font-weight:700">${idx + 1}. ${q.title} ${done ? "✅" : active ? "🔥" : "🔒"}</div>
            <div style="font-size:11px;color:#94a3b8;margin:2px 0">${q.desc}</div>
            <div style="font-size:10px;color:#fbbf24">Thưởng: ${SimPcKit.fmtNum(q.rewardGold)} Vàng + ${q.rewardGem} Ngọc</div>
            ${ready ? `<button data-claim-q="${idx}" class="btn btn-green" style="margin-top:4px">Nhận thưởng (Offline/Bonus)</button>` : ""}
          </div>`;
        }).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-claim-q]").forEach((b) => {
      b.onclick = () => {
        const q = QUESTS[st.questIndex];
        if (!q) return;
        st.gold += q.rewardGold;
        st.gem += q.rewardGem;
        st.questIndex++;
        saveLocalOnly();
        syncHud();
        showToast(`🎉 Hoàn thành ${q.title}!`);
        document.getElementById("btnQuest").click();
      };
    });
  };

  document.getElementById("btnWish").onclick = () => {
    const canWish = st.dragonBalls.every((c) => c >= 1);
    openModal("Triệu Hồi Rồng Thần (7 Viên 1★-7★)", `
      <div class="item-card" style="margin-bottom:8px">
        Tình trạng Ngọc: ${st.dragonBalls.map((c, i) => `${i + 1}★(${c})`).join(" • ")}
      </div>
      <div class="grid-2">
        ${[
          { w: "tnsm", t: "🔥 +500K Sức Mạnh & Tiềm Năng" },
          { w: "gem", t: "💎 +120 Ngọc Rồng" },
          { w: "disciple", t: "🤝 Mở khóa & +150K SM Đệ Tử" },
          { w: "atk", t: "⚔️ +35% Sức Đánh Gốc +150" }
        ].map((o) => `<button data-wish="${o.w}" class="btn ${canWish ? "btn-amber" : ""}" style="padding:10px" ${canWish ? "" : "disabled"}>${o.t}</button>`).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-wish]").forEach((b) => {
      b.onclick = async () => {
        const w = b.dataset.wish;
        const res = await runEconomyRpc("rpc_ds_summon_dragon", { p_wish_code: w, p_operation_id: SimPcKit.uuid() }, () => {
          if (!st.dragonBalls.every((c) => c >= 1)) return { ok: false };
          st.dragonBalls = st.dragonBalls.map((c) => c - 1);
          if (w === "tnsm") { st.sm += 500000; st.tn += 500000; }
          else if (w === "gem") st.gem += 120;
          else if (w === "disciple") { st.hasDisciple = true; st.discipleSm += 150000; }
          else st.baseAtk = Math.floor(st.baseAtk * 1.35 + 150);
          return { ok: true };
        });
        if (res.ok) {
          fx.shake(12, 0.45);
          showToast("🐉 Rồng Thần đã ban điều ước tối thượng!");
          closeModal();
        }
      };
    });
  };

  // --- Controls ---
  document.getElementById("skPunch").onclick = attackPunch;
  document.getElementById("skBlast").onclick = () => attackBlast(false);
  document.getElementById("skBeam").onclick = () => attackBlast(true);
  document.getElementById("skJump").onclick = () => { if (st.created) st.vy = -340; };
  document.getElementById("skBean").onclick = useBean;
  const chargeBtn = document.getElementById("skCharge");
  chargeBtn.onpointerdown = () => { charging = true; };
  chargeBtn.onpointerup = () => { charging = false; };
  chargeBtn.onpointercancel = () => { charging = false; };
  document.getElementById("btnAuto").onclick = () => {
    st.auto = !st.auto;
    if (st.auto && st.tutorialStep === 2) { st.tutorialStep = 3; updateTutorialBanner(); }
    queueCloudSnapshot(false);
    syncHud();
  };
  document.getElementById("btnAudio").onclick = (e) => {
    SimPcKit.setMuted(!SimPcKit.isMuted());
    e.currentTarget.textContent = SimPcKit.isMuted() ? "🔇" : "🔊";
  };

  window.addEventListener("keydown", (e) => {
    if (!st.created || modalOpen) return;
    if (e.code === "KeyJ" || e.code === "Digit1") attackPunch();
    if (e.code === "KeyK" || e.code === "Digit2") attackBlast(false);
    if (e.code === "KeyL" || e.code === "Digit3") attackBlast(true);
    if (e.code === "Space") st.vy = -340;
    if (e.code === "KeyE" || e.code === "Digit4") useBean();
    if (e.code === "KeyR" || e.code === "Digit5") charging = true;
    if (e.code === "KeyQ") document.getElementById("btnAuto").click();
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "KeyR" || e.code === "Digit5") charging = false;
  });

  window.addEventListener("simpc-focus-changed", (e) => {
    lowPerf = !!(e.detail && e.detail.focused === false);
  });

  // --- Render Helpers with AI Sprites ---
  function drawSprite(img, x, y, w, h, facing, bob = 0) {
    ctx.save();
    ctx.translate(x, y + bob);
    if (facing < 0) ctx.scale(-1, 1);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -w / 2, -h, w, h);
    } else {
      ctx.fillStyle = "#f97316";
      ctx.fillRect(-w / 3, -h, (w * 2) / 3, h);
    }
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
    const m = MAPS[st.mapId];

    // Update Tree Beans locally every 12s
    if (Date.now() - st.lastBeanAt >= 12000 && st.treeBeans < 10) {
      st.treeBeans++; st.lastBeanAt = Date.now();
    }

    if (gameReady && st.created) {
      const d = getDerivedStats();
      cd.punch = Math.max(0, cd.punch - dt);
      cd.blast = Math.max(0, cd.blast - dt);
      cd.beam = Math.max(0, cd.beam - dt);

      const ax = input.axis();
      let moveX = ax.x;
      let wantFlyUp = ax.y < -0.45 || input.keys["Space"];

      if (st.auto && !modalOpen && Math.abs(moveX) < 0.1) {
        const alive = mobs.filter((x) => x.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
        if (alive) {
          const dx = alive.x - st.x;
          if (Math.abs(dx) > 54) moveX = Math.sign(dx);
          else {
            st.facing = Math.sign(dx) || 1;
            if (ki > d.maxKi * 0.25 && cd.blast <= 0) attackBlast(false);
            else attackPunch();
          }
        }
        if (hp < d.maxHp * 0.3 && st.beans > 0) useBean();
      }

      if (Math.abs(moveX) > 0.05) {
        st.x = Math.max(28, Math.min(WORLD_W - 28, st.x + moveX * 260 * dt));
        st.facing = Math.sign(moveX);
      }

      if (charging) {
        hp = Math.min(d.maxHp, hp + d.maxHp * 0.18 * dt);
        ki = Math.min(d.maxKi, ki + d.maxKi * 0.3 * dt);
        fx.burst(st.x, st.y - 26, "#facc15", 1, 60, 3);
      } else {
        ki = Math.min(d.maxKi, ki + d.maxKi * 0.025 * dt);
      }

      if (wantFlyUp && ki > 4) {
        st.vy = Math.max(-280, st.vy - 920 * dt);
        ki = Math.max(0, ki - 5 * dt);
      } else {
        st.vy += 880 * dt;
      }
      st.y = Math.max(70, Math.min(GROUND_Y, st.y + st.vy * dt));
      if (st.y >= GROUND_Y) st.vy = 0;

      // Update mobs & blasts
      for (const mob of mobs) {
        if (mob.respawn > 0) { mob.respawn -= dt; if (mob.respawn <= 0) mob.hp = mob.maxHp; continue; }
        mob.hitFlash = Math.max(0, mob.hitFlash - dt);
        const dx = st.x - mob.x;
        if (st.mapId > 0 && Math.abs(dx) < 260) {
          mob.facing = Math.sign(dx) || -1;
          if (Math.abs(dx) > 58) mob.x += mob.facing * 85 * dt;
          mob.atkTimer -= dt;
          if (mob.atkTimer <= 0 && Math.abs(dx) < 72 && Math.abs(st.y - mob.y) < 75) {
            mob.atkTimer = 1.25;
            const taken = Math.max(1, mob.atk - Math.floor(d.def * 0.7));
            hp -= taken;
            fx.floatText(st.x, st.y - 68, `-${SimPcKit.fmtNum(taken)}`, "#f87171", 12);
            if (hp <= 0) {
              hp = d.maxHp; ki = d.maxKi;
              st.x = 180; st.mapId = 0; spawnMobs();
              showToast("💫 Kiệt sức! Hồi sinh tại Làng Aru!");
              queueCloudSnapshot(true);
            }
          }
        }
      }

      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.x += b.vx * dt; b.life -= dt;
        let hit = false;
        for (const mob of mobs) {
          if (mob.respawn > 0) continue;
          if (Math.hypot(mob.x - b.x, (mob.y - 32) - b.y) < b.r + (mob.isBoss ? 44 : 28)) {
            const isCrit = Math.random() * 100 < d.crit;
            dealDamage(mob, Math.floor(b.dmg * (isCrit ? 1.85 : 1)), isCrit);
            hit = true;
            break;
          }
        }
        if (hit || b.life <= 0) blasts.splice(i, 1);
      }

      if (Date.now() - lastSnapQueuedMs >= 15000) {
        lastSnapQueuedMs = Date.now();
        queueCloudSnapshot(false);
      }
      if (Math.random() < 0.25) syncHud();
    }

    fx.update(dt);

    // Draw World
    const grad = ctx.createLinearGradient(0, 0, 0, vh);
    grad.addColorStop(0, m.bgTop);
    grad.addColorStop(1, m.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh);

    const camX = Math.max(0, Math.min(WORLD_W - vw, st.x - vw * 0.42));
    const sh = fx.shakeOffset();
    ctx.save();
    ctx.translate(-camX + sh.x, vh - GROUND_Y - 56 + sh.y);

    // Distant silhouette mountains
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    for (let mx = 0; mx < WORLD_W; mx += 180) {
      ctx.beginPath();
      ctx.moveTo(mx, GROUND_Y);
      ctx.lineTo(mx + 90, GROUND_Y - 115 - (mx % 50));
      ctx.lineTo(mx + 200, GROUND_Y);
      ctx.fill();
    }

    // Ground platform
    ctx.fillStyle = m.ground;
    ctx.fillRect(0, GROUND_Y, WORLD_W, 180);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(0, GROUND_Y, WORLD_W, 4);

    // Cây Đậu Thần & NPC Quy Lão on Map 0
    if (st.mapId === 0) {
      ctx.fillStyle = "#78350f";
      ctx.fillRect(TREE_X - 8, GROUND_Y - 70, 16, 70);
      ctx.fillStyle = "#22c55e";
      ctx.beginPath(); ctx.arc(TREE_X, GROUND_Y - 82, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Đậu Thần (${st.treeBeans}/10)`, TREE_X, GROUND_Y - 122);

      ctx.fillStyle = "#f97316";
      ctx.fillRect(NPC_X - 12, GROUND_Y - 46, 24, 46);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText("👴 Quy Lão [📜]", NPC_X, GROUND_Y - 56);
    }

    // Draw Mobs
    for (const mob of mobs) {
      if (mob.respawn > 0) continue;
      const w = mob.isBoss ? 104 : 64;
      const h = mob.isBoss ? 104 : 64;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(mob.x, mob.y + 2, w * 0.34, 7, 0, 0, Math.PI * 2); ctx.fill();
      if (mob.hitFlash > 0) ctx.filter = "brightness(1.8)";
      drawSprite(SPRITES[mob.spriteKey], mob.x, mob.y + 4, w, h, mob.facing, Math.sin(now * 0.006 + mob.homeX) * 2.5);
      ctx.filter = "none";

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(mob.x - 28, mob.y - h - 10, 56, 6);
      ctx.fillStyle = mob.isBoss ? "#c084fc" : "#ef4444";
      ctx.fillRect(mob.x - 28, mob.y - h - 10, 56 * Math.max(0, mob.hp / mob.maxHp), 6);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(mob.name, mob.x, mob.y - h - 16);
    }

    // Draw Hero (with AI state sprite + SSJ Aura!)
    if (st.created) {
      const flying = st.y < GROUND_Y - 8;
      const moving = Math.abs(input.axis().x) > 0.1 || st.auto;
      const attacking = now < attackAnimUntil;
      const hImg = attacking ? SPRITES.hero_blast : flying ? SPRITES.hero_fly : moving ? SPRITES.hero_run : SPRITES.hero_idle;

      if (charging || st.sm >= 100000) {
        ctx.save();
        ctx.strokeStyle = charging ? "rgba(250,204,21,0.75)" : "rgba(56,189,248,0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(st.x, st.y - 34, 28 + Math.sin(now * 0.02) * 4, 42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath(); ctx.ellipse(st.x, GROUND_Y + 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      drawSprite(hImg, st.x, st.y + 4, 68, 68, st.facing, Math.sin(now * 0.008) * 2);
    }

    // Blasts
    for (const b of blasts) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }

    fx.draw(ctx);
    ctx.restore();
  }

  // --- Bootstrap Cloud or Offline Session ---
  SimPcKit.cloud.initSessionOverlay({
    gameId: "dragonsoul",
    gameTitle: "Dragon Soul",
    onCloudStateLoaded: (data) => {
      st = makeDefaultChar();
      applyCloudState(data);
      gameReady = true;
      if (!st.created) openCharacterCreatorModal();
      else { spawnMobs(); syncHud(); }
    },
    onPlayOffline: () => {
      const saved = SimPcKit.load("dragonsoul", null);
      st = Object.assign(makeDefaultChar(), saved || {});
      gameReady = true;
      if (!st.created) openCharacterCreatorModal();
      else {
        const d = getDerivedStats();
        hp = d.maxHp; ki = d.maxKi;
        spawnMobs(); syncHud(); updateTutorialBanner();
      }
    }
  });

  window.addEventListener("beforeunload", () => { flushPendingRewards(true); queueCloudSnapshot(true); });
  requestAnimationFrame(loop);
})();
