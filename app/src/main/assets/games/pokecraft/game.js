(function () {
  const Kit = window.SimPcKit;
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const view = Kit.setupCanvas(canvas);
  const input = Kit.createInput(document.getElementById("touchPad"), document.getElementById("touchKnob"));
  const fx = Kit.createFx();
  const toastEl = document.getElementById("toast");

  // --- World Constants ---
  const MAP_W = 54, MAP_H = 54, TILE = 36;
  const BLOCK = {
    GRASS: 0, TALL_GRASS: 1, WATER: 2, SAND: 3, TREE: 4,
    STONE: 5, ORE_GOLD: 6, ORE_DIAMOND: 7, WOOD_PLANK: 8,
    COBBLE: 9, SNOW: 10, LAVA: 11, CAMPFIRE: 12
  };
  const SOLID_BLOCKS = new Set([BLOCK.WATER, BLOCK.TREE, BLOCK.STONE, BLOCK.ORE_GOLD, BLOCK.ORE_DIAMOND, BLOCK.WOOD_PLANK, BLOCK.COBBLE, BLOCK.LAVA]);

  // --- 7 Elemental Types & Type Chart ---
  const TYPES = {
    FIRE: { name: "Lửa", color: "#f97316", strong: ["GRASS", "ICE"] },
    WATER: { name: "Nước", color: "#38bdf8", strong: ["FIRE"] },
    GRASS: { name: "Cỏ", color: "#22c55e", strong: ["WATER"] },
    ELEC: { name: "Điện", color: "#facc15", strong: ["WATER"] },
    ICE: { name: "Băng", color: "#67e8f9", strong: ["DRAGON", "GRASS"] },
    DRAGON: { name: "Rồng", color: "#a78bfa", strong: ["DRAGON", "DARK"] },
    DARK: { name: "Bóng Tối", color: "#94a3b8", strong: ["ELEC", "ICE"] }
  };

  // --- 20 Handcrafted Original Monster Species (with Procedural Sprite Recipes & Evolutions) ---
  const SPECIES = [
    { id: 1, name: "Pyrokit", type: "FIRE", baseHp: 58, baseAtk: 17, color: "#f97316", accent: "#fde047", shape: "fox", evoAt: 8, evoTo: 2, biome: "meadow", skills: ["Cào Lửa", "Cầu Lửa", "Hỏa Bạo", "Gầm Lửa"] },
    { id: 2, name: "Blazefang", type: "FIRE", baseHp: 96, baseAtk: 29, color: "#ea580c", accent: "#fef08a", shape: "dragon", biome: "volcano", skills: ["Nanh Lửa", "Bão Hỏa", "Núi Lửa Phun", "Cháy Rực"] },
    { id: 3, name: "Aquafin", type: "WATER", baseHp: 64, baseAtk: 15, color: "#0ea5e9", accent: "#bae6fd", shape: "fin", evoAt: 8, evoTo: 4, biome: "beach", skills: ["Phun Nước", "Sóng Xoáy", "Thủy Long", "Hồi Thủy"] },
    { id: 4, name: "Tidalord", type: "WATER", baseHp: 108, baseAtk: 27, color: "#0284c7", accent: "#67e8f9", shape: "serpent", biome: "beach", skills: ["Sóng Thần", "Đại Hồng Thủy", "Vòi Rồng", "Hồi Phục"] },
    { id: 5, name: "Leafling", type: "GRASS", baseHp: 62, baseAtk: 15, color: "#22c55e", accent: "#bef264", shape: "sprout", evoAt: 8, evoTo: 6, biome: "meadow", skills: ["Lá Dao", "Dây Leo", "Bão Lá", "Quang Hợp"] },
    { id: 6, name: "Sylvanox", type: "GRASS", baseHp: 104, baseAtk: 28, color: "#15803d", accent: "#86efac", shape: "golem", biome: "forest", skills: ["Mộc Kiếm", "Rừng Già", "Năng Lượng Xanh", "Hồi Sinh"] },
    { id: 7, name: "Voltpup", type: "ELEC", baseHp: 54, baseAtk: 19, color: "#eab308", accent: "#fef9c3", shape: "fox", evoAt: 9, evoTo: 8, biome: "meadow", skills: ["Tia Sét", "Điện Giật", "Lôi Đình", "Tăng Tốc"] },
    { id: 8, name: "Stormfang", type: "ELEC", baseHp: 92, baseAtk: 32, color: "#ca8a04", accent: "#38bdf8", shape: "bird", biome: "mountain", skills: ["Sấm Sét", "Bão Điện", "Thiên Lôi", "Xung Điện"] },
    { id: 9, name: "Frostcub", type: "ICE", baseHp: 66, baseAtk: 16, color: "#38bdf8", accent: "#ecfeff", shape: "bear", evoAt: 9, evoTo: 10, biome: "snow", skills: ["Hơi Băng", "Mảnh Tuyết", "Đóng Băng", "Giáp Băng"] },
    { id: 10, name: "Glacieron", type: "ICE", baseHp: 115, baseAtk: 30, color: "#06b6d4", accent: "#cffafe", shape: "golem", biome: "snow", skills: ["Băng Cực", "Bão Tuyết", "Ngọn Giáo Băng", "Tường Băng"] },
    { id: 11, name: "Umbrakit", type: "DARK", baseHp: 60, baseAtk: 18, color: "#475569", accent: "#f43f5e", shape: "cat", evoAt: 10, evoTo: 12, biome: "forest", skills: ["Bóng Đêm", "Móng Vuốt Ám", "Hố Đen", "Hút Hồn"] },
    { id: 12, name: "Nightveil", type: "DARK", baseHp: 100, baseAtk: 33, color: "#1e293b", accent: "#fb7185", shape: "bird", biome: "mountain", skills: ["Trảm Bóng", "Ác Mộng", "Nguyệt Thực", "Hấp Thụ"] },
    { id: 13, name: "Drakeling", type: "DRAGON", baseHp: 70, baseAtk: 21, color: "#8b5cf6", accent: "#fde047", shape: "dragon", evoAt: 12, evoTo: 14, biome: "mountain", skills: ["Vuốt Rồng", "Hơi Thở Rồng", "Long Nộ", "Uy Áp"] },
    { id: 14, name: "Astradrake", type: "DRAGON", baseHp: 130, baseAtk: 38, color: "#6d28d9", accent: "#38bdf8", shape: "dragon", biome: "volcano", skills: ["Thiên Thạch", "Long Quyền", "Bão Vũ Trụ", "Thần Long"] },
    { id: 15, name: "Pebbleon", type: "GRASS", baseHp: 78, baseAtk: 14, color: "#78716c", accent: "#4ade80", shape: "golem", biome: "mountain", skills: ["Ném Đá", "Động Đất", "Khiên Đá", "Cường Hóa"] },
    { id: 16, name: "Coralix", type: "WATER", baseHp: 74, baseAtk: 20, color: "#fb7185", accent: "#38bdf8", shape: "fin", biome: "beach", skills: ["San Hô", "Sóng Hồng", "Thủy Pháo", "Hồi Phục"] },
    { id: 17, name: "Emberwing", type: "FIRE", baseHp: 72, baseAtk: 23, color: "#ef4444", accent: "#fbbf24", shape: "bird", biome: "volcano", skills: ["Cánh Lửa", "Lông Vũ Cháy", "Phượng Hoàng", "Bùng Cháy"] },
    { id: 18, name: "Sparkbug", type: "ELEC", baseHp: 56, baseAtk: 20, color: "#a3e635", accent: "#facc15", shape: "sprout", biome: "forest", skills: ["Chích Điện", "Tia Chớp", "Lưới Điện", "Tia Sáng"] },
    { id: 19, name: "Solardragon", type: "DRAGON", baseHp: 165, baseAtk: 45, color: "#f59e0b", accent: "#fef08a", shape: "dragon", legendary: true, biome: "volcano", skills: ["Nhật Thực", "Thái Dương Pháo", "Hỏa Long Thần", "Bất Diệt"] },
    { id: 20, name: "Cryophoenix", type: "ICE", baseHp: 155, baseAtk: 44, color: "#22d3ee", accent: "#f8fafc", shape: "bird", legendary: true, biome: "snow", skills: ["Cánh Tuyết Thần", "Kỷ Băng Hà", "Bão Tinh Thể", "Tái Sinh"] }
  ];

  function getSpecies(id) { return SPECIES.find((s) => s.id === id) || SPECIES[0]; }

  function makeMonster(speciesId, level) {
    const sp = getSpecies(speciesId);
    const maxHp = Math.floor(sp.baseHp + level * 9);
    return {
      uid: Math.random().toString(36).slice(2, 9),
      speciesId: sp.id,
      level,
      xp: 0,
      maxXp: level * 45,
      hp: maxHp,
      maxHp,
      atk: Math.floor(sp.baseAtk + level * 2.6)
    };
  }

  // --- Procedural Handcrafted Pixel-Art Monster Drawer ---
  function drawMonsterSprite(c, speciesId, cx, cy, scale, t, flipX = false) {
    const sp = getSpecies(speciesId);
    c.save();
    c.translate(cx, cy + Math.sin(t * 4) * 2.5);
    if (flipX) c.scale(-1, 1);
    c.scale(scale, scale);

    // Shadow
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath(); c.ellipse(0, 14, 12, 4, 0, 0, Math.PI * 2); c.fill();

    // Legendary aura
    if (sp.legendary) {
      c.strokeStyle = sp.accent;
      c.lineWidth = 1.6;
      c.globalAlpha = 0.55 + Math.sin(t * 6) * 0.25;
      c.beginPath(); c.arc(0, 0, 17 + Math.sin(t * 5) * 2, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
    }

    // Wings / Tail by shape
    c.fillStyle = sp.accent;
    if (sp.shape === "dragon" || sp.shape === "bird") {
      const flap = Math.sin(t * 7) * 4;
      c.beginPath(); c.moveTo(-6, -2); c.lineTo(-19, -12 + flap); c.lineTo(-14, 4); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(6, -2); c.lineTo(19, -12 + flap); c.lineTo(14, 4); c.closePath(); c.fill();
    } else if (sp.shape === "fox" || sp.shape === "cat") {
      c.beginPath(); c.moveTo(-8, 5); c.quadraticCurveTo(-18, -2, -13, -10); c.quadraticCurveTo(-8, -4, -6, 6); c.fill();
    } else if (sp.shape === "fin" || sp.shape === "serpent") {
      c.beginPath(); c.moveTo(-10, 4); c.lineTo(-18, -4); c.lineTo(-16, 10); c.closePath(); c.fill();
    }

    // Main blocky-chibi body with outline
    c.fillStyle = sp.color;
    c.strokeStyle = "#0b1120";
    c.lineWidth = 2;
    if (sp.shape === "golem" || sp.shape === "bear") {
      c.beginPath(); c.roundRect(-12, -11, 24, 23, 6); c.fill(); c.stroke();
    } else if (sp.shape === "serpent") {
      c.beginPath(); c.roundRect(-9, -14, 18, 26, 8); c.fill(); c.stroke();
    } else {
      c.beginPath(); c.roundRect(-10, -10, 20, 20, 7); c.fill(); c.stroke();
    }

    // Ears / Horns / Crest
    c.fillStyle = sp.accent;
    if (sp.shape === "fox" || sp.shape === "cat") {
      c.beginPath(); c.moveTo(-8, -9); c.lineTo(-10, -18); c.lineTo(-2, -10); c.fill();
      c.beginPath(); c.moveTo(8, -9); c.lineTo(10, -18); c.lineTo(2, -10); c.fill();
    } else if (sp.shape === "dragon") {
      c.beginPath(); c.moveTo(-6, -10); c.lineTo(-10, -19); c.lineTo(-1, -10); c.fill();
      c.beginPath(); c.moveTo(6, -10); c.lineTo(10, -19); c.lineTo(1, -10); c.fill();
    } else if (sp.shape === "sprout") {
      c.beginPath(); c.ellipse(-4, -14, 5, 3, -0.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(4, -14, 5, 3, 0.5, 0, Math.PI * 2); c.fill();
    } else if (sp.shape === "bird") {
      c.fillStyle = "#fbbf24";
      c.beginPath(); c.moveTo(8, -2); c.lineTo(15, 1); c.lineTo(8, 4); c.closePath(); c.fill();
    }

    // Belly highlight
    c.fillStyle = "rgba(255,255,255,0.22)";
    c.beginPath(); c.roundRect(-6, 1, 12, 7, 3); c.fill();

    // Expressive eyes
    c.fillStyle = "#ffffff";
    c.fillRect(-5, -5, 4, 4);
    c.fillRect(3, -5, 4, 4);
    c.fillStyle = "#0b1120";
    c.fillRect(-3, -4, 2, 3);
    c.fillRect(5, -4, 2, 3);

    c.restore();
  }

  // --- Save State & World Generation ---
  const defaultState = {
    px: 27 * TILE, py: 27 * TILE,
    facingX: 1, facingY: 0,
    gold: 120,
    inv: { wood: 10, stone: 8, goldOre: 2, diamond: 0, ball: 8, greatBall: 2, masterBall: 1, potion: 4, plank: 12, cobble: 8 },
    selectedSlot: 0,
    party: [makeMonster(1, 5), makeMonster(3, 4)],
    storage: [],
    caughtSpecies: [1, 3],
    modifiedTiles: {}
  };
  const S = Kit.load("pokecraft", defaultState);
  if (!S.party || S.party.length === 0) S.party = [makeMonster(1, 5)];

  // Deterministic procedural biome map
  const map = new Uint8Array(MAP_W * MAP_H);
  function hash2(x, y) {
    let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function getBiomeAt(tx, ty) {
    if (tx < 14 && ty < 14) return "snow";
    if (tx > 39 && ty < 14) return "volcano";
    if (ty > 39) return "beach";
    if (tx < 16 && ty >= 14) return "forest";
    if (tx > 37 && ty >= 14) return "mountain";
    return "meadow";
  }
  function initMap() {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const b = getBiomeAt(x, y);
        const r = hash2(x, y);
        let tile = BLOCK.GRASS;
        if (b === "snow") tile = r < 0.14 ? BLOCK.STONE : (r < 0.28 ? BLOCK.TALL_GRASS : BLOCK.SNOW);
        else if (b === "volcano") tile = r < 0.14 ? BLOCK.LAVA : (r < 0.25 ? BLOCK.ORE_DIAMOND : (r < 0.42 ? BLOCK.STONE : BLOCK.COBBLE));
        else if (b === "beach") tile = y > 48 ? BLOCK.WATER : (r < 0.12 ? BLOCK.WATER : BLOCK.SAND);
        else if (b === "forest") tile = r < 0.26 ? BLOCK.TREE : (r < 0.50 ? BLOCK.TALL_GRASS : BLOCK.GRASS);
        else if (b === "mountain") tile = r < 0.08 ? BLOCK.ORE_DIAMOND : (r < 0.22 ? BLOCK.ORE_GOLD : (r < 0.44 ? BLOCK.STONE : BLOCK.GRASS));
        else tile = r < 0.10 ? BLOCK.TREE : (r < 0.30 ? BLOCK.TALL_GRASS : BLOCK.GRASS);
        if (Math.abs(x - 27) <= 2 && Math.abs(y - 27) <= 2) tile = BLOCK.GRASS;
        map[y * MAP_W + x] = tile;
      }
    }
    map[27 * MAP_W + 28] = BLOCK.CAMPFIRE;
    for (const key in S.modifiedTiles) {
      const idx = parseInt(key, 10);
      if (idx >= 0 && idx < map.length) map[idx] = S.modifiedTiles[key];
    }
  }
  initMap();

  function setTile(tx, ty, val) {
    if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) return;
    const idx = ty * MAP_W + tx;
    map[idx] = val;
    S.modifiedTiles[idx] = val;
    Kit.save("pokecraft", S);
  }

  // --- Wild Roaming Monsters ---
  const wildMons = [];
  function spawnWildNearWorld() {
    while (wildMons.length < 22) {
      const tx = 2 + Math.floor(Math.random() * (MAP_W - 4));
      const ty = 2 + Math.floor(Math.random() * (MAP_H - 4));
      if (SOLID_BLOCKS.has(map[ty * MAP_W + tx])) continue;
      if (Math.hypot(tx * TILE - S.px, ty * TILE - S.py) < 160) continue;
      const biome = getBiomeAt(tx, ty);
      const pool = SPECIES.filter((sp) => sp.biome === biome && (!sp.legendary || Math.random() < 0.08));
      const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : SPECIES[0];
      const lvBase = biome === "meadow" ? 3 : biome === "beach" ? 5 : biome === "forest" ? 7 : biome === "snow" ? 10 : biome === "mountain" ? 11 : 14;
      const lv = lvBase + Math.floor(Math.random() * 4);
      wildMons.push({
        mon: makeMonster(pick.id, lv),
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        vx: 0, vy: 0, moveTimer: Math.random() * 2
      });
    }
  }
  spawnWildNearWorld();

  // --- Hotbar ---
  const HOTBAR_ITEMS = [
    { key: "plank", label: "Gỗ", color: "#b45309", placeBlock: BLOCK.WOOD_PLANK },
    { key: "cobble", label: "Đá", color: "#64748b", placeBlock: BLOCK.COBBLE },
    { key: "wood", label: "Cây", color: "#78350f", placeBlock: BLOCK.TREE },
    { key: "ball", label: "Cầu", color: "#ef4444", placeBlock: null },
    { key: "greatBall", label: "Siêu", color: "#38bdf8", placeBlock: null },
    { key: "potion", label: "Máu", color: "#10b981", placeBlock: null }
  ];

  function renderHotbar() {
    const el = document.getElementById("hotbar");
    el.innerHTML = "";
    HOTBAR_ITEMS.forEach((it, idx) => {
      const div = document.createElement("div");
      div.className = "hb-slot" + (S.selectedSlot === idx ? " sel" : "");
      div.innerHTML = `<div class="hb-swatch" style="background:${it.color}"></div><span>${it.label}</span><span class="hb-cnt">${S.inv[it.key] || 0}</span>`;
      div.onclick = () => { S.selectedSlot = idx; renderHotbar(); };
      el.appendChild(div);
    });
  }
  renderHotbar();

  // --- Mine / Build / Battle Actions ---
  function targetTilePos() {
    const tx = Math.floor((S.px + S.facingX * TILE * 0.9) / TILE);
    const ty = Math.floor((S.py + S.facingY * TILE * 0.9) / TILE);
    return { tx, ty };
  }

  function doMine() {
    const { tx, ty } = targetTilePos();
    if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) return;
    const b = map[ty * MAP_W + tx];
    if (b === BLOCK.TREE) {
      setTile(tx, ty, BLOCK.GRASS);
      S.inv.wood = (S.inv.wood || 0) + 2;
      S.inv.plank = (S.inv.plank || 0) + 2;
      Kit.sfx.mine(); fx.burst(tx * TILE + 18, ty * TILE + 18, "#854d0e", 10);
      fx.floatText(tx * TILE + 18, ty * TILE, "+2 Gỗ", "#fbbf24", 12);
    } else if (b === BLOCK.STONE || b === BLOCK.COBBLE || b === BLOCK.WOOD_PLANK) {
      setTile(tx, ty, BLOCK.GRASS);
      S.inv.stone = (S.inv.stone || 0) + 2;
      S.inv.cobble = (S.inv.cobble || 0) + 2;
      Kit.sfx.mine(); fx.burst(tx * TILE + 18, ty * TILE + 18, "#94a3b8", 10);
      fx.floatText(tx * TILE + 18, ty * TILE, "+2 Đá", "#cbd5e1", 12);
    } else if (b === BLOCK.ORE_GOLD) {
      setTile(tx, ty, BLOCK.GRASS);
      S.inv.goldOre = (S.inv.goldOre || 0) + 1; S.gold += 35;
      Kit.sfx.coin(); fx.burst(tx * TILE + 18, ty * TILE + 18, "#facc15", 14);
      fx.floatText(tx * TILE + 18, ty * TILE, "+1 Quặng Vàng", "#facc15", 13);
    } else if (b === BLOCK.ORE_DIAMOND) {
      setTile(tx, ty, BLOCK.GRASS);
      S.inv.diamond = (S.inv.diamond || 0) + 1; S.gold += 90;
      Kit.sfx.levelUp(); fx.burst(tx * TILE + 18, ty * TILE + 18, "#38bdf8", 18);
      fx.floatText(tx * TILE + 18, ty * TILE, "+1 Kim Cương!", "#38bdf8", 13);
    } else if (b === BLOCK.TALL_GRASS) {
      setTile(tx, ty, BLOCK.GRASS);
      S.gold += 5; Kit.sfx.mine();
    } else {
      Kit.toast(toastEl, "Hướng về Cây, Đá hoặc Quặng để đào!");
    }
    Kit.save("pokecraft", S);
    renderHotbar();
    updateTopHud();
  }

  function doBuild() {
    const it = HOTBAR_ITEMS[S.selectedSlot];
    if (!it || it.placeBlock === null) {
      Kit.toast(toastEl, "Chọn ô Gỗ hoặc Đá trên thanh dưới để xây khối!");
      return;
    }
    if ((S.inv[it.key] || 0) <= 0) {
      Kit.toast(toastEl, "Hết vật liệu! Hãy đào thêm Cây hoặc Đá.");
      return;
    }
    const { tx, ty } = targetTilePos();
    const cur = map[ty * MAP_W + tx];
    if (cur === BLOCK.CAMPFIRE) return;
    S.inv[it.key]--;
    setTile(tx, ty, it.placeBlock);
    Kit.sfx.mine();
    fx.burst(tx * TILE + 18, ty * TILE + 18, it.color, 8);
    renderHotbar();
  }

  function findNearestWild(maxDist = 110) {
    let best = null, bestD = maxDist;
    for (const w of wildMons) {
      const d = Math.hypot(w.x - S.px, w.y - S.py);
      if (d < bestD) { best = w; bestD = d; }
    }
    return best;
  }

  // --- Turn-Based Battle Engine ---
  let battle = null;
  const battleModal = document.getElementById("battleModal");

  function typeMult(atkType, defType) {
    const info = TYPES[atkType];
    if (info && info.strong.includes(defType)) return 1.8;
    const defInfo = TYPES[defType];
    if (defInfo && defInfo.strong.includes(atkType)) return 0.65;
    return 1.0;
  }

  function startBattle(wildEntry) {
    if (battle) return;
    const activeMon = S.party.find((m) => m.hp > 0);
    if (!activeMon) {
      Kit.toast(toastEl, "Đội hình hết máu! Bấm nút 'Hồi máu' góc trên phải.");
      return;
    }
    battle = { wildEntry, playerMon: activeMon, busy: false };
    battleModal.classList.add("open");
    document.getElementById("battleLog").textContent =
      `Gặp ${getSpecies(wildEntry.mon.speciesId).name} (Lv.${wildEntry.mon.level}) hoang dã! Chọn chiêu hoặc ném Cầu Bắt Thú.`;
    Kit.sfx.boss();
    renderBattleUi();
  }

  function renderBattleUi() {
    if (!battle) return;
    const pm = battle.playerMon, wm = battle.wildEntry.mon;
    const pSp = getSpecies(pm.speciesId), wSp = getSpecies(wm.speciesId);
    const pType = TYPES[pSp.type], wType = TYPES[wSp.type];

    document.getElementById("playerMonInfo").innerHTML =
      `${pSp.name} Lv.${pm.level} <span class="type-pill" style="background:${pType.color}">${pType.name}</span>`;
    document.getElementById("playerMonHp").style.width = `${Math.max(0, (pm.hp / pm.maxHp) * 100)}%`;
    document.getElementById("playerMonSub").textContent = `HP ${pm.hp}/${pm.maxHp} • ATK ${pm.atk}`;

    document.getElementById("wildMonInfo").innerHTML =
      `${wSp.name} Lv.${wm.level} <span class="type-pill" style="background:${wType.color}">${wType.name}</span>`;
    document.getElementById("wildMonHp").style.width = `${Math.max(0, (wm.hp / wm.maxHp) * 100)}%`;
    document.getElementById("wildMonSub").textContent = `HP ${wm.hp}/${wm.maxHp} ${wSp.legendary ? "★ HUYỀN THOẠI" : ""}`;

    const pc = document.getElementById("playerMonCanvas").getContext("2d");
    pc.clearRect(0, 0, 84, 84);
    drawMonsterSprite(pc, pm.speciesId, 42, 46, 2.0, performance.now() / 1000, false);

    const wc = document.getElementById("wildMonCanvas").getContext("2d");
    wc.clearRect(0, 0, 84, 84);
    drawMonsterSprite(wc, wm.speciesId, 42, 46, 2.0, performance.now() / 1000, true);

    const skillsEl = document.getElementById("battleSkills");
    skillsEl.innerHTML = "";
    pSp.skills.forEach((sk, idx) => {
      const btn = document.createElement("button");
      btn.className = "btn" + (idx === 1 || idx === 2 ? " btn-blue" : "");
      btn.textContent = `${sk} ${idx === 3 ? "(Hồi/Buff)" : idx === 2 ? "(Mạnh)" : ""}`;
      btn.onclick = () => executePlayerSkill(idx);
      skillsEl.appendChild(btn);
    });

    document.getElementById("btnThrowNormal").textContent = `Cầu (${S.inv.ball || 0})`;
    document.getElementById("btnThrowGreat").textContent = `Siêu (${S.inv.greatBall || 0})`;
    document.getElementById("btnThrowMaster").textContent = `Master (${S.inv.masterBall || 0})`;
    document.getElementById("btnBattlePotion").textContent = `Hồi HP (${S.inv.potion || 0})`;
  }

  function enemyTurn() {
    if (!battle) return;
    const pm = battle.playerMon, wm = battle.wildEntry.mon;
    const pSp = getSpecies(pm.speciesId), wSp = getSpecies(wm.speciesId);
    const mult = typeMult(wSp.type, pSp.type);
    const dmg = Math.max(4, Math.floor(wm.atk * (0.85 + Math.random() * 0.35) * mult));
    pm.hp = Math.max(0, pm.hp - dmg);
    Kit.sfx.hit();
    document.getElementById("battleLog").textContent =
      `${wSp.name} dùng ${wSp.skills[Math.floor(Math.random() * 3)]} gây ${dmg} sát thương!`;
    if (pm.hp <= 0) {
      const next = S.party.find((m) => m.hp > 0);
      if (next) {
        battle.playerMon = next;
        document.getElementById("battleLog").textContent += ` Tung ${getSpecies(next.speciesId).name} ra chiến đấu!`;
      } else {
        document.getElementById("battleLog").textContent = "Đội hình đã kiệt sức! Trở về trại lửa hồi phục.";
        setTimeout(() => { healAllParty(); closeBattle(); }, 1000);
        return;
      }
    }
    battle.busy = false;
    Kit.save("pokecraft", S);
    renderBattleUi();
  }

  function grantBattleVictory() {
    const wm = battle.wildEntry.mon;
    const pm = battle.playerMon;
    const xpGain = 22 + wm.level * 14;
    const goldGain = 25 + wm.level * 8;
    S.gold += goldGain;
    pm.xp += xpGain;
    let extraMsg = "";
    while (pm.xp >= pm.maxXp) {
      pm.xp -= pm.maxXp;
      pm.level++;
      pm.maxXp = pm.level * 45;
      const sp = getSpecies(pm.speciesId);
      pm.maxHp = Math.floor(sp.baseHp + pm.level * 9);
      pm.atk = Math.floor(sp.baseAtk + pm.level * 2.6);
      pm.hp = pm.maxHp;
      Kit.sfx.levelUp();
      extraMsg = ` LÊN CẤP Lv.${pm.level}!`;
      if (sp.evoAt && pm.level >= sp.evoAt && sp.evoTo) {
        pm.speciesId = sp.evoTo;
        const evoSp = getSpecies(sp.evoTo);
        pm.maxHp = Math.floor(evoSp.baseHp + pm.level * 9);
        pm.atk = Math.floor(evoSp.baseAtk + pm.level * 2.6);
        pm.hp = pm.maxHp;
        if (!S.caughtSpecies.includes(evoSp.id)) S.caughtSpecies.push(evoSp.id);
        extraMsg += ` TIẾN HÓA THÀNH ${evoSp.name.toUpperCase()}!`;
      }
    }
    const idx = wildMons.indexOf(battle.wildEntry);
    if (idx >= 0) wildMons.splice(idx, 1);
    spawnWildNearWorld();
    Kit.save("pokecraft", S);
    document.getElementById("battleLog").textContent = `Chiến thắng! +${xpGain} XP, +${goldGain} Vàng.${extraMsg}`;
    renderBattleUi();
    updateTopHud();
    setTimeout(closeBattle, 950);
  }

  function executePlayerSkill(idx) {
    if (!battle || battle.busy) return;
    battle.busy = true;
    const pm = battle.playerMon, wm = battle.wildEntry.mon;
    const pSp = getSpecies(pm.speciesId), wSp = getSpecies(wm.speciesId);

    if (idx === 3) {
      const heal = Math.floor(pm.maxHp * 0.35);
      pm.hp = Math.min(pm.maxHp, pm.hp + heal);
      Kit.sfx.heal();
      document.getElementById("battleLog").textContent = `${pSp.name} dùng ${pSp.skills[3]} hồi +${heal} HP!`;
      renderBattleUi();
      setTimeout(enemyTurn, 550);
      return;
    }

    const power = idx === 0 ? 1.0 : idx === 1 ? 1.25 : 1.55;
    const mult = idx === 0 ? 1.0 : typeMult(pSp.type, wSp.type);
    const crit = Math.random() < 0.18 ? 1.5 : 1.0;
    const dmg = Math.max(6, Math.floor(pm.atk * power * mult * crit * (0.9 + Math.random() * 0.2)));
    wm.hp = Math.max(0, wm.hp - dmg);
    if (crit > 1) Kit.sfx.crit(); else Kit.sfx.hit();

    const effTxt = mult > 1.2 ? " (Khắc hệ!)" : mult < 0.8 ? " (Kém hiệu quả)" : "";
    document.getElementById("battleLog").textContent =
      `${pSp.name} dùng ${pSp.skills[idx]} gây ${dmg} sát thương${effTxt}${crit > 1 ? " CHÍ MẠNG!" : ""}`;
    renderBattleUi();

    if (wm.hp <= 0) {
      grantBattleVictory();
    } else {
      setTimeout(enemyTurn, 550);
    }
  }

  function throwBall(ballType) {
    if (!battle || battle.busy) return;
    if ((S.inv[ballType] || 0) <= 0) {
      Kit.toast(toastEl, "Hết loại cầu này! Vào mục 'Chế tạo' để làm thêm.");
      return;
    }
    battle.busy = true;
    S.inv[ballType]--;
    Kit.sfx.catchTry();
    const wm = battle.wildEntry.mon;
    const wSp = getSpecies(wm.speciesId);
    const hpRatio = wm.hp / wm.maxHp;
    const baseRate = ballType === "masterBall" ? 1.0 : ballType === "greatBall" ? 0.65 : 0.40;
    const bonus = (1 - hpRatio) * 0.48;
    const legendPenalty = wSp.legendary && ballType !== "masterBall" ? 0.45 : 1.0;
    const chance = Math.min(1.0, (baseRate + bonus) * legendPenalty);

    document.getElementById("battleLog").textContent = "Đang ném Cầu Bắt Thú... lắc 1... 2... 3...";
    renderBattleUi();
    setTimeout(() => {
      if (Math.random() <= chance) {
        Kit.sfx.levelUp();
        if (!S.caughtSpecies.includes(wSp.id)) S.caughtSpecies.push(wSp.id);
        if (S.party.length < 6) S.party.push(wm); else S.storage.push(wm);
        const idx = wildMons.indexOf(battle.wildEntry);
        if (idx >= 0) wildMons.splice(idx, 1);
        spawnWildNearWorld();
        Kit.save("pokecraft", S);
        renderHotbar();
        updateTopHud();
        document.getElementById("battleLog").textContent =
          `THÀNH CÔNG! Đã thu phục ${wSp.name} (Lv.${wm.level}) vào ${S.party.length <= 6 ? "Đội hình" : "Kho thú"}!`;
        setTimeout(closeBattle, 1000);
      } else {
        document.getElementById("battleLog").textContent = `${wSp.name} thoát khỏi cầu! Hãy đánh yếu máu nó trước.`;
        Kit.save("pokecraft", S);
        renderHotbar();
        updateTopHud();
        setTimeout(enemyTurn, 600);
      }
    }, 650);
  }

  function closeBattle() {
    battle = null;
    battleModal.classList.remove("open");
  }

  function healAllParty() {
    S.party.forEach((m) => { m.hp = m.maxHp; });
    Kit.sfx.heal();
    Kit.save("pokecraft", S);
    Kit.toast(toastEl, "Đã hồi đầy HP cho toàn bộ đội hình Linh Thú!");
  }

  // --- Modals (Party, Crafting, Pokédex) ---
  const infoModal = document.getElementById("infoModal");
  function openModal(title, html) {
    document.getElementById("infoTitle").textContent = title;
    document.getElementById("infoBody").innerHTML = html;
    infoModal.classList.add("open");
  }
  document.getElementById("btnCloseInfo").onclick = () => infoModal.classList.remove("open");

  document.getElementById("btnParty").onclick = () => {
    const cards = S.party.map((m, idx) => {
      const sp = getSpecies(m.speciesId), tp = TYPES[sp.type];
      return `<div class="item-card">
        <div class="hud-row" style="justify-content:space-between;">
          <strong>#${idx + 1} ${sp.name} (Lv.${m.level})</strong>
          <span class="type-pill" style="background:${tp.color}">${tp.name}</span>
        </div>
        <div style="font-family:monospace;color:#94a3b8;margin-top:3px;">HP ${m.hp}/${m.maxHp} • ATK ${m.atk} • XP ${m.xp}/${m.maxXp}</div>
        ${idx > 0 ? `<button class="btn btn-green" style="margin-top:5px;" onclick="window.__pcLead(${idx})">Đặt làm Thú chính</button>` : `<span style="color:#10b981;font-size:10px;">★ Đang xuất chiến</span>`}
      </div>`;
    }).join("");
    openModal(`Đội hình Linh Thú (${S.party.length}/6 • Kho: ${S.storage.length})`, `<div class="grid-2">${cards}</div>`);
  };
  window.__pcLead = (idx) => {
    const [m] = S.party.splice(idx, 1);
    S.party.unshift(m);
    Kit.save("pokecraft", S);
    document.getElementById("btnParty").click();
  };

  document.getElementById("btnCraft").onclick = () => {
    const recipes = [
      { id: "ball", name: "3× Cầu Thường", costText: "2 Đá + 30 Vàng", ok: () => (S.inv.stone || 0) >= 2 && S.gold >= 30, run: () => { S.inv.stone -= 2; S.gold -= 30; S.inv.ball += 3; } },
      { id: "great", name: "2× Siêu Cầu", costText: "1 Quặng Vàng + 60 Vàng", ok: () => (S.inv.goldOre || 0) >= 1 && S.gold >= 60, run: () => { S.inv.goldOre -= 1; S.gold -= 60; S.inv.greatBall += 2; } },
      { id: "master", name: "1× Master Ball (100%)", costText: "2 Kim Cương + 200 Vàng", ok: () => (S.inv.diamond || 0) >= 2 && S.gold >= 200, run: () => { S.inv.diamond -= 2; S.gold -= 200; S.inv.masterBall += 1; } },
      { id: "potion", name: "3× Thuốc Hồi HP", costText: "2 Gỗ + 30 Vàng", ok: () => (S.inv.wood || 0) >= 2 && S.gold >= 30, run: () => { S.inv.wood -= 2; S.gold -= 30; S.inv.potion += 3; } }
    ];
    window.__pcCraft = (id) => {
      const r = recipes.find((x) => x.id === id);
      if (!r || !r.ok()) { Kit.toast(toastEl, "Chưa đủ nguyên liệu! Hãy đi đào thêm Gỗ, Đá, Quặng."); return; }
      r.run(); Kit.sfx.coin(); Kit.save("pokecraft", S); renderHotbar(); updateTopHud();
      Kit.toast(toastEl, `Đã chế tạo ${r.name}!`);
      document.getElementById("btnCraft").click();
    };
    const resBar = `<div style="font-family:monospace;font-size:11px;margin-bottom:8px;color:#38bdf8;">Gỗ: ${S.inv.wood || 0} • Đá: ${S.inv.stone || 0} • Quặng Vàng: ${S.inv.goldOre || 0} • Kim Cương: ${S.inv.diamond || 0} • Vàng: ${S.gold}</div>`;
    const html = resBar + `<div class="grid-2">` + recipes.map((r) => `
      <div class="item-card">
        <strong>${r.name}</strong>
        <div style="color:#94a3b8;margin:4px 0;">Cần: ${r.costText}</div>
        <button class="btn ${r.ok() ? "btn-green" : ""}" onclick="window.__pcCraft('${r.id}')">Chế tạo</button>
      </div>`).join("") + `</div>`;
    openModal("Bàn Chế Tạo (Minecraft Craft)", html);
  };

  document.getElementById("btnDex").onclick = () => {
    const html = `<div class="grid-3">` + SPECIES.map((sp) => {
      const got = S.caughtSpecies.includes(sp.id);
      const tp = TYPES[sp.type];
      return `<div class="item-card" style="opacity:${got ? 1 : 0.45}">
        <strong>#${sp.id} ${sp.name}</strong>
        <div><span class="type-pill" style="background:${tp.color}">${tp.name}</span> ${sp.legendary ? "★" : ""}</div>
        <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${got ? "Đã thu phục" : "Chưa có (" + sp.biome + ")"}</div>
      </div>`;
    }).join("") + `</div>`;
    openModal(`Từ Điển Linh Thú (${S.caughtSpecies.length}/${SPECIES.length})`, html);
  };

  document.getElementById("btnHealCamp").onclick = healAllParty;
  document.getElementById("btnFlee").onclick = closeBattle;
  document.getElementById("btnThrowNormal").onclick = () => throwBall("ball");
  document.getElementById("btnThrowGreat").onclick = () => throwBall("greatBall");
  document.getElementById("btnThrowMaster").onclick = () => throwBall("masterBall");
  document.getElementById("btnBattlePotion").onclick = () => {
    if (!battle || battle.busy || (S.inv.potion || 0) <= 0) return;
    S.inv.potion--;
    battle.playerMon.hp = battle.playerMon.maxHp;
    Kit.sfx.heal();
    document.getElementById("battleLog").textContent = "Đã dùng Thuốc Hồi HP đầy máu!";
    renderHotbar(); renderBattleUi();
  };

  document.getElementById("btnActMine").onclick = doMine;
  document.getElementById("btnActBuild").onclick = doBuild;
  document.getElementById("btnActCatch").onclick = () => {
    const w = findNearestWild(130);
    if (w) startBattle(w); else Kit.toast(toastEl, "Đi lại gần 1 Linh Thú hoang dã để chiến đấu & bắt!");
  };

  window.addEventListener("keydown", (e) => {
    if (battle) return;
    if (e.code === "KeyE") doMine();
    else if (e.code === "KeyB") doBuild();
    else if (e.code === "Space") { const w = findNearestWild(130); if (w) startBattle(w); }
    else if (e.key >= "1" && e.key <= "6") { S.selectedSlot = parseInt(e.key, 10) - 1; renderHotbar(); }
  });

  // Mouse click on canvas: click wild monster to battle, left-click tile to mine, right-click to build!
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    if (battle) return;
    const rect = canvas.getBoundingClientRect();
    const wx = (e.clientX - rect.left) + camX;
    const wy = (e.clientY - rect.top) + camY;
    const clickedWild = wildMons.find((w) => Math.hypot(w.x - wx, w.y - wy) < 28);
    if (clickedWild && Math.hypot(clickedWild.x - S.px, clickedWild.y - S.py) < 190) {
      startBattle(clickedWild);
      return;
    }
    const dx = wx - S.px, dy = wy - S.py;
    const len = Math.hypot(dx, dy) || 1;
    S.facingX = dx / len; S.facingY = dy / len;
    if (e.button === 2) doBuild(); else doMine();
  });

  function updateTopHud() {
    const b = getBiomeAt(Math.floor(S.px / TILE), Math.floor(S.py / TILE));
    const names = { meadow: "Đồng Cỏ", forest: "Rừng Rậm", beach: "Bãi Biển", mountain: "Núi Quặng", snow: "Vùng Tuyết", volcano: "Đảo Dung Nham" };
    document.getElementById("tvBiome").textContent = names[b] || b;
    document.getElementById("tvDex").textContent = `Thú: ${S.caughtSpecies.length}/${SPECIES.length}`;
    document.getElementById("tvBalls").textContent = `Cầu: ${(S.inv.ball || 0) + (S.inv.greatBall || 0) + (S.inv.masterBall || 0)}`;
    document.getElementById("tvGold").textContent = `Vàng: ${S.gold}`;
  }
  updateTopHud();

  // --- Procedural Textured Block Renderer ---
  function drawTile(b, sx, sy, t) {
    if (b === BLOCK.GRASS) {
      ctx.fillStyle = "#2f7d32"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#3a943e"; ctx.fillRect(sx + 4, sy + 5, 6, 4); ctx.fillRect(sx + 20, sy + 18, 7, 4);
    } else if (b === BLOCK.TALL_GRASS) {
      ctx.fillStyle = "#276e2a"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#4ade80";
      const sw = Math.sin(t * 3 + sx) * 1.5;
      ctx.fillRect(sx + 6 + sw, sy + 10, 4, 16); ctx.fillRect(sx + 16 - sw, sy + 8, 4, 18); ctx.fillRect(sx + 25 + sw, sy + 12, 4, 14);
    } else if (b === BLOCK.WATER) {
      ctx.fillStyle = "#0369a1"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(sx + ((t * 18 + sy) % 24), sy + 10, 10, 3);
      ctx.fillRect(sx + ((t * 14 + sx) % 22), sy + 24, 9, 3);
    } else if (b === BLOCK.SAND) {
      ctx.fillStyle = "#d9b468"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#e6c883"; ctx.fillRect(sx + 6, sy + 8, 5, 4); ctx.fillRect(sx + 22, sy + 24, 5, 4);
    } else if (b === BLOCK.SNOW) {
      ctx.fillStyle = "#dbeafe"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#bfdbfe"; ctx.fillRect(sx + 5, sy + 6, 8, 4);
    } else if (b === BLOCK.LAVA) {
      ctx.fillStyle = "#dc2626"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#f97316"; ctx.fillRect(sx + 4, sy + 6 + Math.sin(t * 4 + sx) * 2, 14, 10);
      ctx.fillStyle = "#fde047"; ctx.fillRect(sx + 18, sy + 20, 8, 6);
    } else if (b === BLOCK.TREE) {
      ctx.fillStyle = "#2f7d32"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#78350f"; ctx.fillRect(sx + 13, sy + 16, 10, 16);
      ctx.fillStyle = "#166534"; ctx.fillRect(sx + 4, sy + 3, 28, 19);
      ctx.fillStyle = "#22c55e"; ctx.fillRect(sx + 7, sy + 5, 16, 8);
    } else if (b === BLOCK.STONE || b === BLOCK.COBBLE) {
      ctx.fillStyle = b === BLOCK.COBBLE ? "#475569" : "#64748b";
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.5; ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = "#94a3b8"; ctx.fillRect(sx + 5, sy + 5, 10, 8); ctx.fillRect(sx + 19, sy + 19, 10, 8);
    } else if (b === BLOCK.ORE_GOLD || b === BLOCK.ORE_DIAMOND) {
      ctx.fillStyle = "#52525b"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = b === BLOCK.ORE_DIAMOND ? "#38bdf8" : "#facc15";
      ctx.fillRect(sx + 7, sy + 7, 7, 7); ctx.fillRect(sx + 20, sy + 12, 6, 6); ctx.fillRect(sx + 11, sy + 22, 7, 6);
    } else if (b === BLOCK.WOOD_PLANK) {
      ctx.fillStyle = "#92400e"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#b45309"; ctx.fillRect(sx + 2, sy + 3, TILE - 4, 12); ctx.fillRect(sx + 2, sy + 19, TILE - 4, 12);
    } else if (b === BLOCK.CAMPFIRE) {
      ctx.fillStyle = "#2f7d32"; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "#78350f"; ctx.fillRect(sx + 8, sy + 22, 20, 6);
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(sx + 18, sy + 18, 8 + Math.sin(t * 10) * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(sx + 18, sy + 19, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  // --- Main Loop ---
  let camX = 0, camY = 0, lastT = performance.now(), dayTime = 0, saveTimer = 0;

  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const t = now / 1000;
    dayTime = (dayTime + dt * 0.015) % 1;

    if (!battle) {
      const mv = input.axis();
      if (Math.hypot(mv.x, mv.y) > 0.05) {
        S.facingX = mv.x; S.facingY = mv.y;
        const speed = 155;
        const nx = S.px + mv.x * speed * dt;
        const ny = S.py + mv.y * speed * dt;
        const txX = Math.floor(nx / TILE), tyCur = Math.floor(S.py / TILE);
        if (txX >= 1 && txX < MAP_W - 1 && !SOLID_BLOCKS.has(map[tyCur * MAP_W + txX])) S.px = nx;
        const txCur = Math.floor(S.px / TILE), tyY = Math.floor(ny / TILE);
        if (tyY >= 1 && tyY < MAP_H - 1 && !SOLID_BLOCKS.has(map[tyY * MAP_W + txCur])) S.py = ny;
      }

      // Wild monster AI wander
      for (const w of wildMons) {
        w.moveTimer -= dt;
        if (w.moveTimer <= 0) {
          w.moveTimer = 1.4 + Math.random() * 2.2;
          const ang = Math.random() * Math.PI * 2;
          const move = Math.random() < 0.65;
          w.vx = move ? Math.cos(ang) * 32 : 0;
          w.vy = move ? Math.sin(ang) * 32 : 0;
        }
        const nx = w.x + w.vx * dt, ny = w.y + w.vy * dt;
        const tx = Math.floor(nx / TILE), ty = Math.floor(ny / TILE);
        if (tx > 1 && ty > 1 && tx < MAP_W - 2 && ty < MAP_H - 2 && !SOLID_BLOCKS.has(map[ty * MAP_W + tx])) {
          w.x = nx; w.y = ny;
        }
      }
      saveTimer += dt;
      if (saveTimer > 4) { saveTimer = 0; Kit.save("pokecraft", S); updateTopHud(); }
    }

    fx.update(dt);

    // Camera follow
    camX = Math.max(0, Math.min(MAP_W * TILE - view.w, S.px - view.w / 2));
    camY = Math.max(0, Math.min(MAP_H * TILE - view.h, S.py - view.h / 2));

    ctx.save();
    ctx.scale(view.dpr, view.dpr);
    ctx.clearRect(0, 0, view.w, view.h);

    // Visible tiles
    const x0 = Math.max(0, Math.floor(camX / TILE)), x1 = Math.min(MAP_W - 1, Math.ceil((camX + view.w) / TILE));
    const y0 = Math.max(0, Math.floor(camY / TILE)), y1 = Math.min(MAP_H - 1, Math.ceil((camY + view.h) / TILE));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        drawTile(map[ty * MAP_W + tx], Math.floor(tx * TILE - camX), Math.floor(ty * TILE - camY), t);
      }
    }

    // Target block highlight
    const tg = targetTilePos();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(tg.tx * TILE - camX + 2, tg.ty * TILE - camY + 2, TILE - 4, TILE - 4);

    // Draw wild monsters
    for (const w of wildMons) {
      const sx = w.x - camX, sy = w.y - camY;
      if (sx < -40 || sy < -40 || sx > view.w + 40 || sy > view.h + 40) continue;
      drawMonsterSprite(ctx, w.mon.speciesId, sx, sy, 0.95, t + w.x * 0.01, w.vx < 0);
      ctx.font = "bold 9.5px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = getSpecies(w.mon.speciesId).legendary ? "#fde047" : "#f8fafc";
      ctx.fillText(`${getSpecies(w.mon.speciesId).name} Lv.${w.mon.level}`, sx, sy - 19);
    }

    // Draw blocky Minecraft Trainer + active follower monster!
    const px = S.px - camX, py = S.py - camY;
    if (S.party[0]) {
      drawMonsterSprite(ctx, S.party[0].speciesId, px - S.facingX * 26, py - S.facingY * 22 + 4, 0.72, t, S.facingX < 0);
    }
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.ellipse(px, py + 13, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Legs
    ctx.fillStyle = "#1d4ed8"; ctx.fillRect(px - 7, py + 2, 6, 10); ctx.fillRect(px + 1, py + 2, 6, 10);
    // Shirt
    ctx.fillStyle = "#0ea5e9"; ctx.fillRect(px - 8, py - 9, 16, 12);
    // Head + Red Trainer Cap
    ctx.fillStyle = "#fed7aa"; ctx.fillRect(px - 7, py - 20, 14, 11);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(px - 8, py - 24, 16, 6);
    ctx.fillStyle = "#0f172a"; ctx.fillRect(px - 4, py - 16, 2, 3); ctx.fillRect(px + 2, py - 16, 2, 3);

    // FX
    ctx.save(); ctx.translate(-camX, -camY); fx.draw(ctx); ctx.restore();

    // Gentle Day/Night atmosphere tint
    const nightAlpha = Math.max(0, Math.sin(dayTime * Math.PI * 2 - Math.PI / 2) * 0.32);
    document.getElementById("tvTime").textContent = nightAlpha > 0.12 ? "Đêm" : "Ngày";
    if (nightAlpha > 0.02) {
      ctx.fillStyle = `rgba(6, 12, 30, ${nightAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }

    ctx.restore();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

