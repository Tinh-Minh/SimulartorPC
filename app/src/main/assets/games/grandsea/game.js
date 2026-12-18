import * as THREE from "../common/vendor/three.module.js";

(() => {
  const SimPcKit = window.SimPcKit;
  const canvas = document.getElementById("gameCanvas");
  const overlayCanvas = document.getElementById("overlayCanvas");
  const octx = overlayCanvas.getContext("2d");
  const toastEl = document.getElementById("toastBanner");
  function showToast(m) { SimPcKit.toast(toastEl, m); }

  const FRUITS = [
    { id: "rubber", name: "Trái Cao Su",    rarity: "Phổ Thông",   color: "#f472b6", hex: 0xf472b6, logia: false, mult: 1.18, skills: ["Đấm Dài", "Gear Hỏa"] },
    { id: "flame",  name: "Trái Lửa",       rarity: "Hiếm",        color: "#f97316", hex: 0xf97316, logia: true,  mult: 1.25, skills: ["Hỏa Quyền", "Cột Lửa"] },
    { id: "ice",    name: "Trái Băng",      rarity: "Hiếm",        color: "#38bdf8", hex: 0x38bdf8, logia: true,  mult: 1.28, skills: ["Mũi Băng", "Kỷ Băng Hà"] },
    { id: "dark",   name: "Trái Bóng Tối",  rarity: "Hiếm",        color: "#64748b", hex: 0x64748b, logia: true,  mult: 1.32, skills: ["Xoáy Đen", "Hắc Ám"] },
    { id: "light",  name: "Trái Ánh Sáng",  rarity: "Sử Thi",      color: "#facc15", hex: 0xfacc15, logia: true,  mult: 1.42, skills: ["Tia Laser", "Quang Tốc"] },
    { id: "rumble", name: "Trái Sấm",       rarity: "Sử Thi",      color: "#22d3ee", hex: 0x22d3ee, logia: true,  mult: 1.48, skills: ["Tia Sét", "Bão Lôi"] },
    { id: "quake",  name: "Trái Chấn Động", rarity: "Huyền Thoại", color: "#e2e8f0", hex: 0xe2e8f0, logia: false, mult: 1.56, skills: ["Sóng Chấn", "Sóng Thần"] },
    { id: "magma",  name: "Trái Dung Nham", rarity: "Huyền Thoại", color: "#ef4444", hex: 0xef4444, logia: true,  mult: 1.62, skills: ["Đấm Nham", "Núi Lửa"] },
    { id: "dragon", name: "Trái Rồng",      rarity: "Thần Thoại",  color: "#10b981", hex: 0x10b981, logia: false, mult: 1.80, skills: ["Hơi Rồng", "Hóa Rồng"] }
  ];

  const SWORDS = [
    { id: "fists",   name: "Quyền Cước",        price: 0,     bonus: 0,   color: "#cbd5e1", hex: 0xcbd5e1 },
    { id: "cutlass", name: "Kiếm Cutlass",      price: 450,   bonus: 14,  color: "#94a3b8", hex: 0x94a3b8 },
    { id: "katana",  name: "Tam Phong Kiếm",    price: 1800,  bonus: 36,  color: "#38bdf8", hex: 0x38bdf8 },
    { id: "bisento", name: "Bá Đao Hoàng Kim",  price: 6500,  bonus: 82,  color: "#fbbf24", hex: 0xfbbf24 },
    { id: "yoru",    name: "Hắc Dạ Kiếm Yama",  price: 18000, bonus: 185, color: "#f43f5e", hex: 0xf43f5e }
  ];

  // Map 2D server coords (0..3000 x 0..2200) cleanly to 3D world coords (/10 scale -> -150..+150)
  const SCALE = 0.1;
  const ISLANDS = [
    { id: 0, name: "Đảo Khởi Đầu",        minLv: 1,  x: 520,  y: 520,  r: 300, mobName: "Cướp Biển",       mobLv: 2,  bossName: "Thuyền Trưởng Sắt", bossLv: 15,  reqXp: 90,   beli: 220,  grassTint: 0x4ade80, wallTint: 0xd97706 },
    { id: 1, name: "Rừng Khỉ Cổ Thụ",     minLv: 15, x: 1550, y: 480,  r: 330, mobName: "Khỉ Chiến",       mobLv: 18, bossName: "Vua Khỉ Gorilla",   bossLv: 35,  reqXp: 280,  beli: 650,  grassTint: 0x16a34a, wallTint: 0x92400e },
    { id: 2, name: "Làng Tuyết Băng",     minLv: 35, x: 2450, y: 650,  r: 330, mobName: "Chiến Binh Băng", mobLv: 38, bossName: "Đô Đốc Băng",       bossLv: 60,  reqXp: 680,  beli: 1500, grassTint: 0xe0f2fe, wallTint: 0x7dd3fc },
    { id: 3, name: "Pháo Đài Thiết Giáp", minLv: 60, x: 860,  y: 1580, r: 350, mobName: "Lính Thiết Giáp", mobLv: 64, bossName: "Phó Đô Đốc",        bossLv: 90,  reqXp: 1500, beli: 3200, grassTint: 0x64748b, wallTint: 0x475569 },
    { id: 4, name: "Đảo Núi Lửa",         minLv: 90, x: 2200, y: 1620, r: 370, mobName: "Hỏa Quỷ",         mobLv: 95, bossName: "Chúa Tể Dung Nham", bossLv: 120, reqXp: 3800, beli: 7500, grassTint: 0x7f1d1d, wallTint: 0xb91c1c }
  ];

  function to3D(x2, y2) { return { x: (x2 - 1500) * SCALE, z: (y2 - 1100) * SCALE }; }

  function defaultState() {
    return {
      created: false,
      charName: "Thuyền Trưởng",
      x: 520, y: 540,
      yaw: 0, pitch: 0.28,
      level: 1, xp: 0, beli: 500, statPoints: 3,
      stats: { melee: 5, defense: 5, sword: 3, fruit: 6 },
      fruitId: "flame",
      ownedFruits: ["flame"],
      swordId: "fists",
      ownedSwords: ["fists"],
      quest: null,
      hotbarSlot: 0,
      auto: false,
      boatMode: false,
      tutorialStep: 0
    };
  }

  let st = defaultState();
  let hp = 150, energy = 100;
  let enemies = [];
  let vfxList = [];
  let floatTexts = [];
  let modalOpen = false;
  let gameReady = false;
  let lowPerf = false;

  let rewardBucket = { islandId: 0, mobKills: 0, bossKills: 0 };
  let lastRewardFlush = Date.now();
  let lastSnapQueued = Date.now();
  const cd = { sword: 0, f1: 0, f2: 0, dash: 0 };
  let swingAnimUntil = 0;

  // --- Three.js Blox Fruits 3D Scene ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x38bdf8, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x7dd3fc, 75, 220);
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.2, 300);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x1e3a8a, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.05);
  sun.position.set(60, 120, 45);
  scene.add(sun);

  const loader = new THREE.TextureLoader();
  function loadTileTex(path, repX, repY) {
    const t = loader.load(path);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.magFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const texGrass = loadTileTex("assets/tex_grass.png", 10, 10);
  const texPlaza = loadTileTex("assets/tex_plaza.png", 8, 8);
  const texWall  = loadTileTex("assets/tex_wall.png", 8, 3);
  const texWater = loadTileTex("assets/tex_water.png", 90, 90);

  // Endless Sunny Ocean
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshLambertMaterial({ map: texWater })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0;
  scene.add(oceanMesh);

  // Fluffy Blocky Sky Clouds
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const cl = new THREE.Mesh(new THREE.BoxGeometry(14 + (i % 3) * 6, 2.2, 8), cloudMat);
    cl.position.set((i - 9) * 32, 42 + (i % 4) * 5, ((i * 37) % 180) - 90);
    scene.add(cl);
    clouds.push(cl);
  }

  // Build 3D Roblox-Style Islands
  function buildIslands3D() {
    const treeWoodMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const treeLeafMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });

    for (const isl of ISLANDS) {
      const c = to3D(isl.x, isl.y);
      const rad = isl.r * SCALE;
      const g = new THREE.Group();
      g.position.set(c.x, 0, c.z);

      // Base Sandy Beach Cylinder
      const beach = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad + 1.5, 1.0, 24),
        new THREE.MeshLambertMaterial({ map: texPlaza, color: 0xfef3c7 })
      );
      beach.position.y = 0.5;
      g.add(beach);

      // Inner Grass Plateau
      const lawn = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.82, rad * 0.84, 1.3, 24),
        new THREE.MeshLambertMaterial({ map: texGrass, color: isl.id === 0 ? 0xffffff : isl.grassTint })
      );
      lawn.position.y = 0.65;
      g.add(lawn);

      // Central Plaza Paving + Fortress Back Wall (like Blox Fruits Starter Dock & Wall!)
      const plaza = new THREE.Mesh(
        new THREE.BoxGeometry(rad * 0.9, 0.15, rad * 0.55),
        new THREE.MeshLambertMaterial({ map: texPlaza })
      );
      plaza.position.set(0, 1.32, 2);
      g.add(plaza);

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(rad * 1.1, 7.5, 4.5),
        new THREE.MeshLambertMaterial({ map: texWall, color: isl.id === 0 ? 0xffffff : isl.wallTint })
      );
      wall.position.set(0, 4.5, -rad * 0.45);
      g.add(wall);

      // Blocky Roblox Trees
      for (let t = 0; t < 4; t++) {
        const ang = (t / 4) * Math.PI * 1.6 + 0.4;
        const tx = Math.cos(ang) * (rad * 0.64);
        const tz = Math.sin(ang) * (rad * 0.64);
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.5, 0.9), treeWoodMat);
        trunk.position.set(tx, 3.2, tz);
        const crown1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 3.8), treeLeafMat);
        crown1.position.set(tx, 6.4, tz);
        const crown2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 2.8), treeLeafMat);
        crown2.position.set(tx + 0.8, 7.8, tz - 0.5);
        g.add(trunk, crown1, crown2);
      }

      // NPC Quest Giver Avatar (Body + Head + Gold Hat)
      const npcGrp = new THREE.Group();
      const npcB = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.6), new THREE.MeshLambertMaterial({ color: 0xeab308 }));
      npcB.position.y = 1.45;
      const npcH = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshLambertMaterial({ color: 0xfde68a }));
      npcH.position.y = 2.48;
      const npcL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.55), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      npcL.position.y = 0.45;
      npcGrp.add(npcB, npcH, npcL);
      npcGrp.position.set(-7.5, 1.3, 4.5);
      g.add(npcGrp);

      scene.add(g);
    }
  }
  buildIslands3D();

  // Articulated 3D R6 Pirate Avatar + Sword + 3D Boat
  const playerRoot = new THREE.Group();
  const avatarGroup = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.65), new THREE.MeshLambertMaterial({ color: 0x4f46e5 }));
  torso.position.y = 1.65;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85), new THREE.MeshLambertMaterial({ color: 0xfde68a }));
  head.position.y = 2.75;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 12), new THREE.MeshLambertMaterial({ color: 0x1e3a8a }));
  hatBrim.position.y = 3.22;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.45, 12), new THREE.MeshLambertMaterial({ color: 0x1e40af }));
  hatTop.position.y = 3.48;
  const legMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.0, 0.5), legMat);
  legL.position.set(-0.28, 0.5, 0);
  const legR = legL.clone(); legR.position.x = 0.28;
  const armMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.2, 0.42), armMat);
  armL.position.set(-0.8, 1.65, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.2, 0.42), armMat);
  armR.position.set(0.8, 1.65, 0);

  // Sword blade attached to Right Arm
  const swordMat = new THREE.MeshLambertMaterial({ color: 0xf43f5e, emissive: 0x4c0519 });
  const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.5), swordMat);
  swordBlade.position.set(0, -0.45, 1.25);
  armR.add(swordBlade);

  avatarGroup.add(torso, head, hatBrim, hatTop, legL, legR, armL, armR);
  playerRoot.add(avatarGroup);

  // 3D Pirate Sailboat underneath player when sailing
  const boatGroup = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 5.2), new THREE.MeshLambertMaterial({ color: 0x78350f }));
  hull.position.y = 0.3;
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.0, 0.25), new THREE.MeshLambertMaterial({ color: 0x451a03 }));
  mast.position.set(0, 2.4, 0);
  const sail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 0.12), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
  sail.position.set(0, 3.0, 0.2);
  boatGroup.add(hull, mast, sail);
  boatGroup.visible = false;
  playerRoot.add(boatGroup);
  scene.add(playerRoot);

  // --- Enemy Builder ---
  function createEnemyMesh(isBoss, colorHex) {
    const g = new THREE.Group();
    const s = isBoss ? 1.85 : 1.0;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.0 * s, 1.25 * s, 0.6 * s), new THREE.MeshLambertMaterial({ color: colorHex }));
    b.position.y = 1.45 * s;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.78 * s, 0.78 * s, 0.78 * s), new THREE.MeshLambertMaterial({ color: isBoss ? 0xf97316 : 0xfca5a5 }));
    h.position.y = 2.48 * s;
    const lg = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.9 * s, 0.55 * s), new THREE.MeshLambertMaterial({ color: 0x0f172a }));
    lg.position.y = 0.45 * s;
    g.add(b, h, lg);
    return g;
  }

  function spawnWorldEnemies() {
    enemies.forEach((e) => scene.remove(e.mesh));
    enemies = [];
    for (const isl of ISLANDS) {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.5;
        const ex = isl.x + Math.cos(ang) * (isl.r * 0.55);
        const ey = isl.y + Math.sin(ang) * (isl.r * 0.55);
        const mesh = createEnemyMesh(false, isl.id === 0 ? 0xef4444 : isl.wallTint);
        const p3 = to3D(ex, ey);
        mesh.position.set(p3.x, 1.3, p3.z);
        scene.add(mesh);
        enemies.push({
          islandId: isl.id, isBoss: false,
          name: `${isl.mobName} Lv.${isl.mobLv}`,
          lv: isl.mobLv, x: ex, y: ey, homeX: ex, homeY: ey,
          hp: 55 + isl.mobLv * 24, maxHp: 55 + isl.mobLv * 24,
          atk: 4 + isl.mobLv * 2.1, xp: 18 + isl.mobLv * 7, beli: 18 + isl.mobLv * 5,
          respawn: 0, atkCd: 0.7, mesh
        });
      }
      const bx = isl.x, by = isl.y - isl.r * 0.46;
      const bMesh = createEnemyMesh(true, 0xdc2626);
      const bp3 = to3D(bx, by);
      bMesh.position.set(bp3.x, 1.3, bp3.z);
      scene.add(bMesh);
      enemies.push({
        islandId: isl.id, isBoss: true,
        name: `👑 ${isl.bossName} Lv.${isl.bossLv}`,
        lv: isl.bossLv, x: bx, y: by, homeX: bx, homeY: by,
        hp: 260 + isl.bossLv * 78, maxHp: 260 + isl.bossLv * 78,
        atk: 12 + isl.bossLv * 4.5, xp: 110 + isl.bossLv * 28, beli: 140 + isl.bossLv * 24,
        respawn: 0, atkCd: 0.9, mesh: bMesh
      });
    }
  }

  // --- Economy / Cloud State ---
  function xpToNext(lv) { return 80 + lv * lv * 14; }
  function getMaxHp() { return 100 + st.stats.defense * 18 + st.level * 12; }
  function getMaxEnergy() { return 80 + st.stats.melee * 8 + st.level * 6; }
  function getCurFruit() { return FRUITS.find((f) => f.id === st.fruitId) || FRUITS[1]; }
  function getCurSword() { return SWORDS.find((s) => s.id === st.swordId) || SWORDS[0]; }
  function currentIsland() {
    let best = ISLANDS[0], bd = 9e9;
    for (const isl of ISLANDS) {
      const d = Math.hypot(st.x - isl.x, st.y - isl.y);
      if (d < bd) { bd = d; best = isl; }
    }
    return best;
  }
  function isOnLand(x, y) { return ISLANDS.some((isl) => Math.hypot(x - isl.x, y - isl.y) <= isl.r); }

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
      melee: Number(c.melee || 5), defense: Number(c.defense || 5),
      sword: Number(c.sword || 3), fruit: Number(c.fruit || 6)
    };
    st.fruitId = c.equipped_fruit_id || "flame";
    st.swordId = c.equipped_sword_id || "fists";
    st.ownedFruits = Array.isArray(data.ownedFruits) && data.ownedFruits.length ? data.ownedFruits : ["flame"];
    st.ownedSwords = Array.isArray(data.ownedSwords) ? data.ownedSwords.map((x) => x.sword_id) : ["fists"];
    if (!st.ownedSwords.includes("fists")) st.ownedSwords.unshift("fists");
    if (data.quest && data.quest.status === "ACTIVE") {
      st.quest = {
        islandId: Number(data.quest.island_id), targetBoss: !!data.quest.target_boss,
        needed: Number(data.quest.needed), progress: Number(data.quest.progress),
        rewardXp: Number(data.quest.reward_xp), rewardBeli: Number(data.quest.reward_beli), label: data.quest.label
      };
    } else st.quest = null;
    hp = Math.min(getMaxHp(), hp || getMaxHp());
    energy = getMaxEnergy();
    updateSwordVisual();
    updateTutorialBanner();
    syncHud();
  }

  function updateSwordVisual() {
    const sw = getCurSword();
    swordMat.color.setHex(sw.hex);
    swordBlade.visible = st.hotbarSlot === 2 || sw.id !== "fists";
  }

  function saveLocalOnly() {
    if (!SimPcKit.cloud.isCloudActive()) SimPcKit.save("grandsea", st);
  }
  function queueCloudSnapshot(immediate = false) {
    if (SimPcKit.cloud.isCloudActive()) SimPcKit.cloud.queueSnapshot({ x: Math.round(st.x), y: Math.round(st.y) }, immediate);
    else saveLocalOnly();
  }

  async function flushRewards() {
    if (rewardBucket.mobKills <= 0 && rewardBucket.bossKills <= 0) return;
    if (!SimPcKit.cloud.isCloudActive()) { saveLocalOnly(); return; }
    const { islandId, mobKills, bossKills } = rewardBucket;
    rewardBucket = { islandId, mobKills: 0, bossKills: 0 };
    lastRewardFlush = Date.now();
    const res = await SimPcKit.cloud.runRpc("rpc_gs_claim_rewards", {
      p_island_id: islandId, p_mob_kills: mobKills, p_boss_kills: bossKills, p_operation_id: SimPcKit.uuid()
    });
    if (res.ok && res.data && res.data.state) applyCloudState(res.data.state);
    else { rewardBucket.mobKills += mobKills; rewardBucket.bossKills += bossKills; }
  }

  async function runEconomyRpc(fn, args, offlineFn) {
    if (SimPcKit.cloud.isCloudActive()) {
      await flushRewards();
      const res = await SimPcKit.cloud.runRpc(fn, args);
      if (res.ok && res.data) { if (res.data.state) applyCloudState(res.data.state); return res; }
      showToast(res.error || "Giao dịch thất bại trên Cloud");
      return res;
    }
    const out = offlineFn();
    saveLocalOnly(); syncHud();
    return out;
  }

  // --- Combat & 3D Projectiles ---
  function addFloatText(x2, y2, text, color) {
    floatTexts.push({ x2, y2, yOff: 3.4, text, color, life: 0.95 });
  }

  function grantProgress(xpGain, beliGain, enemy) {
    st.xp += xpGain; st.beli += beliGain;
    while (st.xp >= xpToNext(st.level)) {
      st.xp -= xpToNext(st.level); st.level++; st.statPoints += 3;
      hp = getMaxHp(); energy = getMaxEnergy();
      addFloatText(st.x, st.y, `🎉 LÊN CẤP ${st.level}! +3 Điểm`, "#facc15");
      SimPcKit.sfx.levelUp();
    }
    if (st.quest && enemy.islandId === st.quest.islandId && enemy.isBoss === st.quest.targetBoss) {
      st.quest.progress++;
      if (st.quest.progress >= st.quest.needed) {
        st.xp += st.quest.rewardXp; st.beli += st.quest.rewardBeli;
        showToast(`✅ Hoàn thành ${st.quest.label}! +$${st.quest.rewardBeli}`);
        st.quest = null;
        if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
      }
    }
    rewardBucket.islandId = enemy.islandId;
    if (enemy.isBoss) rewardBucket.bossKills++; else rewardBucket.mobKills++;
    if (Date.now() - lastRewardFlush >= 30000) flushRewards();
    syncHud();
  }

  function hitEnemy(en, dmg) {
    if (en.respawn > 0) return;
    en.hp -= dmg;
    addFloatText(en.x, en.y, `-${SimPcKit.fmtNum(dmg)}`, "#fef08a");
    if (en.hp <= 0) {
      en.respawn = en.isBoss ? 8.0 : 2.5;
      en.mesh.visible = false;
      grantProgress(en.xp, en.beli, en);
      SimPcKit.sfx.coin();
    }
  }

  function slashAttack() {
    if (cd.sword > 0 || modalOpen || !st.created) return;
    cd.sword = 0.28;
    swingAnimUntil = performance.now() + 240;
    const sw = getCurSword();
    const dmg = Math.floor(14 + st.stats.melee * 2.1 + st.stats.sword * 2.8 + sw.bonus * 2.4);
    for (const en of enemies) {
      if (en.respawn > 0) continue;
      if (Math.hypot(en.x - st.x, en.y - st.y) < 105) hitEnemy(en, dmg);
    }
    SimPcKit.sfx.hit();
  }

  function fruitSkill(tier) {
    if (modalOpen || !st.created) return;
    if (tier === 1 && cd.f1 > 0) return;
    if (tier === 2 && cd.f2 > 0) return;
    if (energy < 12) { showToast("Không đủ Energy!"); return; }
    energy -= 12;
    cd[tier === 1 ? "f1" : "f2"] = tier === 1 ? 0.65 : 1.75;
    swingAnimUntil = performance.now() + 280;
    const f = getCurFruit();
    const dmg = Math.floor((22 + st.stats.fruit * (tier === 1 ? 3.5 : 5.8)) * f.mult);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(tier === 1 ? 0.75 : 1.4, 10, 10),
      new THREE.MeshBasicMaterial({ color: f.hex })
    );
    const p3 = to3D(st.x, st.y);
    const dirX = -Math.sin(st.yaw), dirZ = -Math.cos(st.yaw);
    mesh.position.set(p3.x + dirX * 1.5, 2.3, p3.z + dirZ * 1.5);
    scene.add(mesh);
    vfxList.push({ mesh, x: st.x, y: st.y, vx: dirX * 480, vy: dirZ * 480, r: tier === 1 ? 45 : 70, dmg, life: 1.0 });
    SimPcKit.sfx.beam();
  }

  function dashSoru() {
    if (cd.dash > 0 || modalOpen || !st.created) return;
    cd.dash = 1.1;
    st.x = Math.max(40, Math.min(2960, st.x - Math.sin(st.yaw) * 145));
    st.y = Math.max(40, Math.min(2160, st.y - Math.cos(st.yaw) * 145));
    SimPcKit.sfx.jump();
  }

  // --- UI & Modals ---
  function updateTutorialBanner() {
    const el = document.getElementById("tutorialBar");
    if (!st.created || st.tutorialStep >= 4) { el.style.display = "none"; return; }
    const msgs = [
      "Bước 1/4: Bấm [📜 NPC] nhận nhiệm vụ đầu tiên tại Đảo Khởi Đầu!",
      "Bước 2/4: Xoay 360° (kéo màn phải) & bấm [Click / Z / X] hạ Cướp Biển để lên cấp!",
      "Bước 3/4: Bấm [🍎 Trái Ác Quỷ] quay Trái hiếm & cộng [⚡ Điểm]!",
      "Bước 4/4: Chọn ô [4. Boat] ra khơi tiến thẳng Đảo Núi Lửa!"
    ];
    el.style.display = "block";
    el.innerHTML = `${msgs[Math.min(3, st.tutorialStep)]} <button id="btnSkipGsTut" class="btn" style="padding:1px 5px;margin-left:4px">Ẩn</button>`;
    el.querySelector("#btnSkipGsTut").onclick = () => { st.tutorialStep = 4; updateTutorialBanner(); };
  }

  function syncHud() {
    const f = getCurFruit();
    const sw = getCurSword();
    const maxHp = getMaxHp(), maxEn = getMaxEnergy();
    const needXp = xpToNext(st.level);
    document.getElementById("hudTitle").textContent = `Lv. ${st.level}`;
    document.getElementById("xpFill").style.width = `${Math.max(0, Math.min(100, (st.xp / needXp) * 100))}%`;
    document.getElementById("hudFruitName").textContent = `${f.name}${f.logia ? " • Logia" : ""}`;
    document.getElementById("hudFruitName").style.color = f.color;
    document.getElementById("beliText").textContent = `$ ${SimPcKit.fmtNum(st.beli)}`;
    document.getElementById("hpFill").style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    document.getElementById("hpText").textContent = `Health ${Math.ceil(hp)}/${maxHp}`;
    document.getElementById("enFill").style.width = `${Math.max(0, Math.min(100, (energy / maxEn) * 100))}%`;
    document.getElementById("enText").textContent = `Energy ${Math.ceil(energy)}/${maxEn}`;
    document.getElementById("ptsDot").textContent = st.statPoints;
    document.getElementById("skF1Name").textContent = f.skills[0];
    document.getElementById("skF2Name").textContent = f.skills[1];
    document.getElementById("skF1Short").textContent = f.skills[0];
    document.getElementById("skF2Short").textContent = f.skills[1];
    document.getElementById("questHudShort").textContent = st.quest ? `${st.quest.label} (${st.quest.progress}/${st.quest.needed})` : "Nhận NV [📜]";

    const isl = currentIsland();
    document.getElementById("curIslandTag").textContent = isl.name.split(" ")[0];
    document.getElementById("safeZoneBadge").style.display = (isl.id === 0 && Math.hypot(st.x - isl.x, st.y - isl.y) < 160) ? "flex" : "none";
    document.getElementById("curWeaponTitle").textContent = st.hotbarSlot === 2 ? sw.name.toUpperCase() : st.hotbarSlot === 1 ? f.name.toUpperCase() : st.hotbarSlot === 3 ? "PIRATE BOAT" : "QUYỀN CƯỚC";
    document.querySelectorAll("[data-hb]").forEach((s) => s.classList.toggle("active", Number(s.dataset.hb) === st.hotbarSlot));
    const autoBtn = document.getElementById("btnAuto");
    autoBtn.textContent = st.auto ? "🤖 AUTO: BẬT" : "🤖 AUTO [Q]";
    autoBtn.style.borderColor = st.auto ? "#10b981" : "rgba(255,255,255,0.28)";
  }

  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  function openModal(t, html) { modalOpen = true; modalTitle.textContent = t; modalBody.innerHTML = html; modalBackdrop.classList.add("open"); }
  function closeModal() { modalOpen = false; modalBackdrop.classList.remove("open"); }
  document.getElementById("btnModalClose").onclick = () => { if (!st.created) showToast("Hãy đặt tên Thuyền Trưởng!"); else closeModal(); };

  function openCharCreator() {
    openModal("Grand Sea 3D • Tạo Nhân Vật Hải Tặc", `
      <p style="font-size:12px;color:#cbd5e1;margin:0 0 8px">Đặt tên Thuyền Trưởng để lưu Trái Ác Quỷ, Kiếm & Beli lên Cloud:</p>
      <input id="gsCharName" class="auth-input" value="Thuyền Trưởng" maxlength="18" />
      <button id="btnGsCreate" class="btn btn-green" style="width:100%;padding:9px">⛵ Ra Khơi Ngay</button>
    `);
    modalBody.querySelector("#btnGsCreate").onclick = async () => {
      const name = (modalBody.querySelector("#gsCharName").value || "Thuyền Trưởng").trim();
      const res = await runEconomyRpc("rpc_gs_create_character", { p_char_name: name }, () => { st.created = true; st.charName = name; return { ok: true }; });
      if (res.ok) { st.created = true; st.charName = name; hp = getMaxHp(); closeModal(); updateTutorialBanner(); syncHud(); }
    };
  }

  function openStatsModal() {
    openModal(`Cộng Chỉ Số (Còn ${st.statPoints} điểm)`, `
      <div class="grid-2">
        ${[
          { k: "melee", n: "Quyền Cước (Melee)", v: st.stats.melee },
          { k: "defense", n: "Phòng Thủ (+Max HP)", v: st.stats.defense },
          { k: "sword", n: "Kiếm Thuật (Sword)", v: st.stats.sword },
          { k: "fruit", n: "Trái Ác Quỷ (Fruit)", v: st.stats.fruit }
        ].map((r) => `<div class="item-card"><b>${r.n}: ${r.v}</b><div style="display:flex;gap:6px;margin-top:6px"><button data-st="${r.k}" data-amt="1" class="btn btn-blue" style="flex:1">+1</button><button data-st="${r.k}" data-amt="5" class="btn btn-green" style="flex:1">+5</button></div></div>`).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-st]").forEach((b) => {
      b.onclick = async () => {
        const k = b.dataset.st, amt = Number(b.dataset.amt);
        const res = await runEconomyRpc("rpc_gs_add_stat", { p_stat: k, p_amount: amt, p_operation_id: SimPcKit.uuid() }, () => {
          const n = Math.min(amt, st.statPoints); if (n <= 0) return { ok: false };
          st.statPoints -= n; st.stats[k] += n; return { ok: true };
        });
        if (res.ok) openStatsModal();
      };
    });
  }
  document.getElementById("btnStats").onclick = openStatsModal;
  document.getElementById("btnMenuMain").onclick = openStatsModal;

  function openFruitModal() {
    openModal("Random Trái Ác Quỷ (Server-RNG • $800 Beli)", `
      <div class="item-card" style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <img src="assets/fruits_trio.png" style="width:52px;height:52px;object-fit:contain" />
        <div style="flex:1"><b>Quay Trái Ác Quỷ</b><div style="font-size:10.5px;color:#94a3b8">Tỉ lệ Logia/Thần Thoại trên server!</div>
        <button id="btnRollFruit" class="btn btn-amber" style="margin-top:5px">🎲 Quay ($800 Beli)</button></div>
      </div>
      <div class="grid-3">${st.ownedFruits.map((fid) => {
        const f = FRUITS.find((x) => x.id === fid); if (!f) return "";
        const eq = st.fruitId === fid;
        return `<div class="item-card" style="border-color:${eq ? f.color : "#1e293b"}"><b style="color:${f.color}">${f.name}</b><div style="font-size:10px;color:#94a3b8">${f.rarity}</div><button data-eq-f="${fid}" class="btn ${eq ? "btn-green" : "btn-blue"}" style="width:100%;margin-top:4px">${eq ? "Đang dùng" : "Trang bị"}</button></div>`;
      }).join("")}</div>
    `);
    modalBody.querySelector("#btnRollFruit").onclick = async () => {
      const res = await runEconomyRpc("rpc_gs_roll_fruit", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.beli < 800) return { ok: false }; st.beli -= 800;
        const pick = FRUITS[Math.floor(Math.random() * FRUITS.length)];
        if (!st.ownedFruits.includes(pick.id)) st.ownedFruits.push(pick.id);
        st.fruitId = pick.id; return { ok: true, data: { rolled: pick } };
      });
      if (res.ok) { if (st.tutorialStep === 2) { st.tutorialStep = 3; updateTutorialBanner(); } showToast(`🍎 Trúng ${res.data?.rolled?.name || getCurFruit().name}!`); openFruitModal(); }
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
    openModal("Kho Kiếm & Dịch Chuyển 5 Đảo 3D", `
      <div class="grid-2" style="margin-bottom:8px">${SWORDS.map((sw) => {
        const own = st.ownedSwords.includes(sw.id), eq = st.swordId === sw.id;
        return `<div class="item-card"><b style="color:${sw.color}">${sw.name}</b> (+${sw.bonus} ST)<button data-sw="${sw.id}" class="btn ${eq ? "btn-green" : own ? "btn-blue" : "btn-amber"}" style="width:100%;margin-top:4px">${eq ? "✓ Đang cầm" : own ? "Trang bị" : `Mua $${SimPcKit.fmtNum(sw.price)}`}</button></div>`;
      }).join("")}</div>
      <div class="grid-2">${ISLANDS.map((i) => `<button data-tp-i="${i.id}" class="btn">${i.name} (Lv.${i.minLv}+)</button>`).join("")}</div>
    `);
    modalBody.querySelectorAll("[data-sw]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.sw, sw = SWORDS.find((x) => x.id === id);
        const res = await runEconomyRpc("rpc_gs_buy_or_equip_sword", { p_sword_id: id, p_operation_id: SimPcKit.uuid() }, () => {
          if (!st.ownedSwords.includes(id)) { if (st.beli < sw.price) return { ok: false }; st.beli -= sw.price; st.ownedSwords.push(id); }
          st.swordId = id; st.hotbarSlot = 2; return { ok: true };
        });
        if (res.ok) { updateSwordVisual(); openSwordModal(); }
      };
    });
    modalBody.querySelectorAll("[data-tp-i]").forEach((b) => {
      b.onclick = () => {
        const isl = ISLANDS[Number(b.dataset.tpI)]; st.x = isl.x; st.y = isl.y + 45;
        queueCloudSnapshot(true); closeModal(); showToast(`⚓ Cập bến ${isl.name}!`);
      };
    });
  }
  document.getElementById("btnSword").onclick = openSwordModal;

  document.getElementById("btnQuest").onclick = () => {
    const isl = currentIsland();
    openModal(`NPC Nhiệm Vụ • ${isl.name}`, `
      <div class="item-card" style="margin-bottom:8px">${st.quest ? `Đang làm: <b>${st.quest.label}</b> (${st.quest.progress}/${st.quest.needed})` : "Chưa có nhiệm vụ đang nhận."}</div>
      <div class="grid-2">
        <button id="btnQMob" class="btn btn-green" style="padding:10px">⚔️ Diệt 5 ${isl.mobName}<br><small>+$${isl.beli}</small></button>
        <button id="btnQBoss" class="btn btn-amber" style="padding:10px">👑 Hạ ${isl.bossName}<br><small>+$${isl.beli * 3}</small></button>
      </div>
    `);
    const accept = async (isBoss) => {
      const res = await runEconomyRpc("rpc_gs_quest_accept", { p_island_id: isl.id, p_target_boss: isBoss }, () => {
        st.quest = { islandId: isl.id, targetBoss: isBoss, needed: isBoss ? 1 : 5, progress: 0, rewardXp: isBoss ? isl.reqXp * 3 : isl.reqXp, rewardBeli: isBoss ? isl.beli * 3 : isl.beli, label: isBoss ? `Hạ ${isl.bossName}` : `Diệt 5 ${isl.mobName}` };
        return { ok: true };
      });
      if (res.ok) { if (st.tutorialStep === 0) { st.tutorialStep = 1; updateTutorialBanner(); } showToast("📜 Đã nhận nhiệm vụ!"); closeModal(); syncHud(); }
    };
    modalBody.querySelector("#btnQMob").onclick = () => accept(false);
    modalBody.querySelector("#btnQBoss").onclick = () => accept(true);
  };

  // --- Controls & 360° Free Orbit Camera ---
  const input = SimPcKit.createInput(document.getElementById("touchPad"), document.getElementById("touchKnob"));
  const lookPad = document.getElementById("lookPad");
  let lookDrag = { active: false, pid: null, lx: 0, ly: 0 };
  lookPad.addEventListener("pointerdown", (e) => { lookDrag = { active: true, pid: e.pointerId, lx: e.clientX, ly: e.clientY }; });
  lookPad.addEventListener("pointermove", (e) => {
    if (!lookDrag.active || e.pointerId !== lookDrag.pid) return;
    st.yaw -= (e.clientX - lookDrag.lx) * 0.006;
    st.pitch = Math.max(0.05, Math.min(1.15, st.pitch + (e.clientY - lookDrag.ly) * 0.005));
    lookDrag.lx = e.clientX; lookDrag.ly = e.clientY;
  });
  const endLook = (e) => { if (e.pointerId === lookDrag.pid) lookDrag.active = false; };
  lookPad.addEventListener("pointerup", endLook);
  lookPad.addEventListener("pointercancel", endLook);

  canvas.addEventListener("mousedown", (e) => { if (!modalOpen && e.button === 0) slashAttack(); });
  document.getElementById("skSword").onclick = slashAttack;
  document.getElementById("skF1").onclick = () => fruitSkill(1);
  document.getElementById("skF2").onclick = () => fruitSkill(2);
  document.getElementById("pillZ").onclick = () => fruitSkill(1);
  document.getElementById("pillX").onclick = () => fruitSkill(2);
  document.getElementById("skDash").onclick = dashSoru;
  document.querySelectorAll("[data-hb]").forEach((s) => {
    s.onclick = () => {
      st.hotbarSlot = Number(s.dataset.hb);
      st.boatMode = st.hotbarSlot === 3;
      if (st.boatMode && st.tutorialStep === 3) { st.tutorialStep = 4; updateTutorialBanner(); }
      updateSwordVisual();
      syncHud();
    };
  });
  document.getElementById("btnAuto").onclick = () => { st.auto = !st.auto; syncHud(); };
  document.getElementById("btnAudio").onclick = (e) => { SimPcKit.setMuted(!SimPcKit.isMuted()); e.currentTarget.textContent = SimPcKit.isMuted() ? "🔇" : "🔊"; };

  window.addEventListener("keydown", (e) => {
    if (!st.created || modalOpen) return;
    if (e.code === "KeyJ") slashAttack();
    if (e.code === "KeyZ" || e.code === "KeyK") fruitSkill(1);
    if (e.code === "KeyX" || e.code === "KeyL") fruitSkill(2);
    if (e.code === "Space") dashSoru();
    if (e.code === "KeyQ") document.getElementById("btnAuto").click();
    if (["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) {
      const idx = Number(e.code.replace("Digit", "")) - 1;
      document.querySelector(`[data-hb="${idx}"]`)?.click();
    }
  });
  window.addEventListener("simpc-focus-changed", (e) => { lowPerf = !!(e.detail && e.detail.focused === false); });

  // --- Main 3D Loop ---
  let lastTs = performance.now(), lastRenderTs = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (lowPerf && now - lastRenderTs < 140) return;
    lastRenderTs = now;
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (canvas.width !== Math.floor(w) || canvas.height !== Math.floor(h)) {
      renderer.setSize(w, h, false);
      overlayCanvas.width = w; overlayCanvas.height = h;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    cd.sword = Math.max(0, cd.sword - dt);
    cd.f1 = Math.max(0, cd.f1 - dt);
    cd.f2 = Math.max(0, cd.f2 - dt);
    cd.dash = Math.max(0, cd.dash - dt);

    clouds.forEach((c) => { c.position.x += dt * 1.4; if (c.position.x > 170) c.position.x = -170; });

    let moving = false;
    if (gameReady && st.created) {
      energy = Math.min(getMaxEnergy(), energy + 9 * dt);
      const ax = input.axis();
      let mx = ax.x, my = ax.y;

      if (st.auto && !modalOpen && Math.abs(mx) < 0.08 && Math.abs(my) < 0.08) {
        const isl = st.quest ? ISLANDS[st.quest.islandId] : currentIsland();
        const t = enemies.filter((e) => e.islandId === isl.id && e.respawn <= 0 && (!st.quest || e.isBoss === st.quest.targetBoss))
          .sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0];
        if (t) {
          const dx = t.x - st.x, dy = t.y - st.y, dist = Math.hypot(dx, dy);
          if (dist > 60) {
            st.yaw = Math.atan2(-dx, -dy);
            my = -1;
          } else {
            st.yaw = Math.atan2(-dx, -dy);
            if (cd.f1 <= 0) fruitSkill(1); else slashAttack();
          }
        }
      }

      const onWater = !isOnLand(st.x, st.y);
      const spd = (onWater && !st.boatMode) ? 145 : (st.boatMode && onWater ? 340 : 245);
      if (Math.hypot(mx, my) > 0.05) {
        moving = true;
        const forwardX = -Math.sin(st.yaw), forwardZ = -Math.cos(st.yaw);
        const rightX = Math.cos(st.yaw), rightZ = -Math.sin(st.yaw);
        const vx = (rightX * mx - forwardX * my) * spd;
        const vz = (rightZ * mx - forwardZ * my) * spd;
        st.x = Math.max(40, Math.min(2960, st.x + vx * dt));
        st.y = Math.max(40, Math.min(2160, st.y + vz * dt));
      }

      const p3 = to3D(st.x, st.y);
      const targetY = onWater ? (st.boatMode ? 0.55 : -0.45) : 1.3;
      playerRoot.position.set(p3.x, targetY, p3.z);
      playerRoot.rotation.y = st.yaw;
      boatGroup.visible = st.boatMode || onWater;

      // Animate Limbs & Sword Swing
      const walkSwing = moving ? Math.sin(now * 0.014) * 0.7 : 0;
      legL.rotation.x = walkSwing; legR.rotation.x = -walkSwing;
      armL.rotation.x = -walkSwing * 0.6;
      armR.rotation.x = now < swingAnimUntil ? -1.45 + Math.sin(now * 0.03) * 0.8 : walkSwing * 0.6;

      // Update 3D Camera (Third-person over-shoulder)
      const distCam = 11.5;
      camera.position.set(
        p3.x + Math.sin(st.yaw) * Math.cos(st.pitch) * distCam,
        targetY + 3.2 + Math.sin(st.pitch) * distCam,
        p3.z + Math.cos(st.yaw) * Math.cos(st.pitch) * distCam
      );
      camera.lookAt(p3.x, targetY + 2.2, p3.z);

      // Update Enemies
      const f = getCurFruit();
      for (const en of enemies) {
        if (en.respawn > 0) { en.respawn -= dt; if (en.respawn <= 0) { en.hp = en.maxHp; en.mesh.visible = true; } continue; }
        const d = Math.hypot(st.x - en.x, st.y - en.y);
        if (d < 220) {
          const ang = Math.atan2(-(st.x - en.x), -(st.y - en.y));
          en.mesh.rotation.y = ang;
          if (d > 54) {
            en.x += ((st.x - en.x) / d) * 78 * dt;
            en.y += ((st.y - en.y) / d) * 78 * dt;
          } else {
            en.atkCd -= dt;
            if (en.atkCd <= 0) {
              en.atkCd = 1.25;
              if (f.logia && !en.isBoss && st.level > en.lv + 2) addFloatText(st.x, st.y, "Logia Né!", "#38bdf8");
              else {
                hp -= en.atk;
                if (hp <= 0) {
                  hp = getMaxHp(); st.x = ISLANDS[0].x; st.y = ISLANDS[0].y + 40;
                  showToast("☠️ Rơi xuống biển! Hồi sinh tại Đảo Khởi Đầu!");
                  queueCloudSnapshot(true);
                }
              }
            }
          }
        }
        const ep3 = to3D(en.x, en.y);
        en.mesh.position.set(ep3.x, 1.3, ep3.z);
      }

      // Projectiles
      for (let i = vfxList.length - 1; i >= 0; i--) {
        const b = vfxList[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        const bp = to3D(b.x, b.y);
        b.mesh.position.set(bp.x, 2.3, bp.z);
        let hit = false;
        for (const en of enemies) {
          if (en.respawn > 0) continue;
          if (Math.hypot(en.x - b.x, en.y - b.y) < b.r + (en.isBoss ? 36 : 22)) { hitEnemy(en, b.dmg); hit = true; break; }
        }
        if (hit || b.life <= 0) { scene.remove(b.mesh); vfxList.splice(i, 1); }
      }

      if (Date.now() - lastSnapQueued >= 15000) { lastSnapQueued = Date.now(); queueCloudSnapshot(false); }
      if (Math.random() < 0.2) syncHud();
    }

    renderer.render(scene, camera);

    // Draw Projected Floating HP Bars & Damage Numbers on Overlay Canvas
    octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    if (gameReady) {
      for (const en of enemies) {
        if (en.respawn > 0 || Math.hypot(en.x - st.x, en.y - st.y) > 450) continue;
        const v = new THREE.Vector3(en.mesh.position.x, en.isBoss ? 6.2 : 3.8, en.mesh.position.z).project(camera);
        if (v.z > 1) continue;
        const sx = (v.x * 0.5 + 0.5) * overlayCanvas.width;
        const sy = (-v.y * 0.5 + 0.5) * overlayCanvas.height;
        octx.fillStyle = "rgba(15,23,42,0.85)"; octx.fillRect(sx - 28, sy - 6, 56, 6);
        octx.fillStyle = en.isBoss ? "#f59e0b" : "#ef4444";
        octx.fillRect(sx - 28, sy - 6, 56 * Math.max(0, en.hp / en.maxHp), 6);
        octx.font = "bold 11px sans-serif"; octx.textAlign = "center";
        octx.strokeStyle = "#000"; octx.lineWidth = 3; octx.strokeText(en.name, sx, sy - 10);
        octx.fillStyle = "#f8fafc"; octx.fillText(en.name, sx, sy - 10);
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.life -= dt; ft.yOff += dt * 1.8;
        if (ft.life <= 0) { floatTexts.splice(i, 1); continue; }
        const p3 = to3D(ft.x2, ft.y2);
        const v = new THREE.Vector3(p3.x, ft.yOff, p3.z).project(camera);
        if (v.z > 1) continue;
        const sx = (v.x * 0.5 + 0.5) * overlayCanvas.width;
        const sy = (-v.y * 0.5 + 0.5) * overlayCanvas.height;
        octx.font = "bold 13px sans-serif"; octx.textAlign = "center";
        octx.strokeStyle = "#000"; octx.lineWidth = 3; octx.strokeText(ft.text, sx, sy);
        octx.fillStyle = ft.color; octx.fillText(ft.text, sx, sy);
      }
    }
  }

  SimPcKit.cloud.initSessionOverlay({
    gameId: "grandsea",
    gameTitle: "Grand Sea 3D (Blox Fruits)",
    onCloudStateLoaded: (data) => {
      st = defaultState(); applyCloudState(data); gameReady = true;
      if (!st.created) openCharCreator(); else { spawnWorldEnemies(); syncHud(); }
    },
    onPlayOffline: () => {
      const saved = SimPcKit.load("grandsea", null);
      st = Object.assign(defaultState(), saved || {});
      gameReady = true;
      if (!st.created) openCharCreator(); else { hp = getMaxHp(); energy = getMaxEnergy(); spawnWorldEnemies(); syncHud(); updateTutorialBanner(); }
    }
  });

  window.addEventListener("beforeunload", () => { flushRewards(); queueCloudSnapshot(true); });
  requestAnimationFrame(loop);
})();
