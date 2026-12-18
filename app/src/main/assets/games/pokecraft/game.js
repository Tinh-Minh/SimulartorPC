import * as THREE from "../common/vendor/three.module.js";

(() => {
  const SimPcKit = window.SimPcKit;
  const canvas = document.getElementById("gameCanvas");
  const toastEl = document.getElementById("toastBanner");
  function showToast(m) { SimPcKit.toast(toastEl, m); }

  // Catalog aligned 1:1 with Supabase pokecraft.* tables
  const SPECIES = [
    { id: 1,  name: "Pyrokit",     type: "FIRE",   hp: 58,  atk: 17, color: "#f97316", accent: "#fde047", biome: "meadow",   evoAt: 8,  evoTo: 2,  skills: ["Cào Lửa", "Cầu Lửa", "Hỏa Bạo"] },
    { id: 2,  name: "Blazefang",   type: "FIRE",   hp: 96,  atk: 29, color: "#ea580c", accent: "#fef08a", biome: "volcano",  evoAt: null, evoTo: null, skills: ["Nanh Lửa", "Bão Hỏa", "Núi Lửa Phun"] },
    { id: 3,  name: "Aquafin",     type: "WATER",  hp: 64,  atk: 15, color: "#0ea5e9", accent: "#bae6fd", biome: "beach",    evoAt: 8,  evoTo: 4,  skills: ["Phun Nước", "Sóng Xoáy", "Thủy Long"] },
    { id: 4,  name: "Tidalord",    type: "WATER",  hp: 108, atk: 27, color: "#0284c7", accent: "#67e8f9", biome: "beach",    evoAt: null, evoTo: null, skills: ["Sóng Thần", "Đại Hồng Thủy", "Vòi Rồng"] },
    { id: 5,  name: "Leafling",    type: "GRASS",  hp: 62,  atk: 15, color: "#22c55e", accent: "#bef264", biome: "meadow",   evoAt: 8,  evoTo: 6,  skills: ["Lá Dao", "Dây Leo", "Bão Lá"] },
    { id: 6,  name: "Sylvanox",    type: "GRASS",  hp: 104, atk: 28, color: "#15803d", accent: "#86efac", biome: "forest",   evoAt: null, evoTo: null, skills: ["Mộc Kiếm", "Rừng Già", "Hồi Sinh"] },
    { id: 7,  name: "Voltpup",     type: "ELEC",   hp: 54,  atk: 19, color: "#eab308", accent: "#fef9c3", biome: "meadow",   evoAt: 9,  evoTo: 8,  skills: ["Tia Sét", "Điện Giật", "Lôi Đình"] },
    { id: 8,  name: "Stormfang",   type: "ELEC",   hp: 92,  atk: 32, color: "#ca8a04", accent: "#38bdf8", biome: "mountain", evoAt: null, evoTo: null, skills: ["Sấm Sét", "Bão Điện", "Thiên Lôi"] },
    { id: 9,  name: "Frostcub",    type: "ICE",    hp: 66,  atk: 16, color: "#38bdf8", accent: "#ecfeff", biome: "snow",     evoAt: 9,  evoTo: 10, skills: ["Hơi Băng", "Mảnh Tuyết", "Giáp Băng"] },
    { id: 10, name: "Glacieron",   type: "ICE",    hp: 115, atk: 30, color: "#06b6d4", accent: "#cffafe", biome: "snow",     evoAt: null, evoTo: null, skills: ["Băng Cực", "Bão Tuyết", "Tường Băng"] },
    { id: 11, name: "Umbrakit",    type: "DARK",   hp: 60,  atk: 18, color: "#475569", accent: "#f43f5e", biome: "forest",   evoAt: 10, evoTo: 12, skills: ["Bóng Đêm", "Móng Vuốt Ám", "Hố Đen"] },
    { id: 12, name: "Nightveil",   type: "DARK",   hp: 100, atk: 33, color: "#1e293b", accent: "#fb7185", biome: "mountain", evoAt: null, evoTo: null, skills: ["Trảm Bóng", "Ác Mộng", "Nguyệt Thực"] },
    { id: 13, name: "Drakeling",   type: "DRAGON", hp: 70,  atk: 21, color: "#8b5cf6", accent: "#fde047", biome: "mountain", evoAt: 12, evoTo: 14, skills: ["Vuốt Rồng", "Hơi Thở Rồng", "Long Nộ"] },
    { id: 14, name: "Astradrake",  type: "DRAGON", hp: 130, atk: 38, color: "#6d28d9", accent: "#38bdf8", biome: "volcano",  evoAt: null, evoTo: null, skills: ["Thiên Thạch", "Long Quyền", "Thần Long"] },
    { id: 19, name: "Solardragon", type: "DRAGON", hp: 165, atk: 45, color: "#f59e0b", accent: "#fef08a", biome: "volcano",  legend: true, skills: ["Nhật Thực", "Thái Dương Pháo", "Hỏa Long Thần"] },
    { id: 20, name: "Cryophoenix", type: "ICE",    hp: 155, atk: 44, color: "#22d3ee", accent: "#f8fafc", biome: "snow",     legend: true, skills: ["Cánh Tuyết Thần", "Kỷ Băng Hà", "Tái Sinh"] }
  ];

  const TYPE_CHART = {
    FIRE:   { GRASS: 1.6, ICE: 1.6, WATER: 0.65 },
    WATER:  { FIRE: 1.6, GRASS: 0.65, DRAGON: 0.75 },
    GRASS:  { WATER: 1.6, FIRE: 0.65, DRAGON: 0.75 },
    ELEC:   { WATER: 1.6, GRASS: 0.75 },
    ICE:    { GRASS: 1.6, DRAGON: 1.6, FIRE: 0.65 },
    DARK:   { ELEC: 1.35, DRAGON: 1.25 },
    DRAGON: { DRAGON: 1.6, ELEC: 1.25 }
  };

  const RECIPES = [
    { id: "ball",   name: "3× Cầu Thường",       out: "ball",       qty: 3, gold: 30,  req: { stone: 2 } },
    { id: "great",  name: "2× Siêu Cầu",         out: "greatBall",  qty: 2, gold: 60,  req: { goldOre: 1 } },
    { id: "master", name: "1× Cầu Thần Ấn",      out: "masterBall", qty: 1, gold: 200, req: { diamond: 2 } },
    { id: "potion", name: "3× Bình Sinh Lực",    out: "potion",     qty: 3, gold: 30,  req: { wood: 2 } },
    { id: "plank",  name: "4× Ván Gỗ",           out: "plank",      qty: 4, gold: 0,   req: { wood: 1 } },
    { id: "cobble", name: "2× Đá Cuội Xây Dựng", out: "cobble",     qty: 2, gold: 0,   req: { stone: 2 } }
  ];

  // Block definitions & atlas tile coords [col, row] on 3x3 blocks_atlas.png
  const BLOCKS = {
    0:  { code: "AIR",        name: "Không Khí",   solid: false },
    1:  { code: "GRASS",      name: "Cỏ",          solid: true, top: [0,0], side: [1,0], bot: [2,0], drop: "dirt", qty: 1, placeFrom: "dirt" },
    2:  { code: "DIRT",       name: "Đất",         solid: true, top: [2,0], side: [2,0], bot: [2,0], drop: "dirt", qty: 1, placeFrom: "dirt" },
    3:  { code: "WATER",      name: "Nước",        solid: false, color: 0x0ea5e9 },
    4:  { code: "SAND",       name: "Cát",         solid: true, top: [1,0], side: [2,0], bot: [2,0], drop: "sand", qty: 1, placeFrom: "sand" },
    5:  { code: "TREE_LOG",   name: "Thân Gỗ",     solid: true, top: [1,2], side: [0,2], bot: [0,2], drop: "wood", qty: 2, placeFrom: "wood" },
    6:  { code: "LEAVES",     name: "Lá Cây",      solid: true, top: [0,0], side: [0,0], bot: [0,0], drop: null, gold: 2 },
    7:  { code: "STONE",      name: "Đá",          solid: true, top: [0,1], side: [0,1], bot: [0,1], drop: "stone", qty: 2, placeFrom: "stone" },
    8:  { code: "ORE_GOLD",   name: "Quặng Vàng",  solid: true, top: [1,1], side: [1,1], bot: [1,1], drop: "goldOre", qty: 1, gold: 35 },
    9:  { code: "ORE_DIAMOND",name: "Kim Cương",   solid: true, top: [2,1], side: [2,1], bot: [2,1], drop: "diamond", qty: 1, gold: 90 },
    10: { code: "WOOD_PLANK", name: "Ván Gỗ",      solid: true, top: [1,2], side: [1,2], bot: [1,2], drop: "plank", qty: 1, placeFrom: "plank" },
    11: { code: "LAVA",       name: "Dung Nham",   solid: true, top: [2,2], side: [2,2], bot: [2,2], drop: "stone", qty: 1 }
  };

  const HOTBAR_ITEMS = [
    { key: "pick",   label: "Cuốc",   blockId: null },
    { key: "dirt",   label: "Đất",    blockId: 2 },
    { key: "wood",   label: "Gỗ",     blockId: 5 },
    { key: "plank",  label: "Ván",    blockId: 10 },
    { key: "stone",  label: "Đá",     blockId: 7 },
    { key: "sand",   label: "Cát",    blockId: 4 },
    { key: "ball",   label: "Cầu",    blockId: null },
    { key: "potion", label: "Bình",   blockId: null }
  ];

  // --- Player & World State ---
  const CHUNK_SIZE = 16;
  const WORLD_H = 36;
  const RENDER_RADIUS = 2; // 5x5 chunks around player (80x80 blocks loaded)

  let st = {
    seed: 1337,
    px: 8.5, py: 20.0, pz: 8.5,
    vx: 0, vy: 0, vz: 0,
    yaw: 0, pitch: -0.15,
    onGround: false,
    tppMode: false,
    selectedSlot: 0,
    gold: 120,
    inv: { wood: 12, stone: 8, dirt: 16, sand: 4, plank: 4, goldOre: 0, diamond: 0, ball: 8, greatBall: 2, masterBall: 0, potion: 4 },
    party: [],
    storage: [],
    pokedex: [1],
    tutorialStep: 0
  };

  const worldOverrides = new Map(); // "x,y,z" -> blockId
  const pendingWorldEdits = [];
  let wildMobs = [];
  let modalOpen = false;
  let battle = null;
  let gameReady = false;
  let lowPerf = false;

  // --- Three.js Setup ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x0ea5e9, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.015);
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.1, 140);

  const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.92);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sunLight.position.set(28, 48, 22);
  scene.add(sunLight);

  const texLoader = new THREE.TextureLoader();
  const atlasTex = texLoader.load("assets/blocks_atlas.png");
  atlasTex.magFilter = THREE.NearestFilter;
  atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  const voxelMat = new THREE.MeshLambertMaterial({ map: atlasTex });

  // Highlight wireframe box for targeted block
  const targetBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
    new THREE.LineBasicMaterial({ color: 0xfacc15 })
  );
  targetBox.visible = false;
  scene.add(targetBox);

  // 3D Trainer Model for TPP camera toggle
  const playerMesh = new THREE.Group();
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.35), new THREE.MeshLambertMaterial({ color: 0xef4444 }));
  pBody.position.y = 0.8;
  const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshLambertMaterial({ color: 0xfde68a }));
  pHead.position.y = 1.45;
  const pLegs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.3), new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }));
  pLegs.position.y = 0.28;
  playerMesh.add(pBody, pHead, pLegs);
  playerMesh.visible = false;
  scene.add(playerMesh);

  // Procedural Noise & Biome Helpers
  function hash2(x, z) {
    let h = Math.imul(x ^ st.seed, 374761393) + Math.imul(z ^ (st.seed * 7), 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function smoothNoise(x, z) {
    const x0 = Math.floor(x), z0 = Math.floor(z);
    const fx = x - x0, fz = z - z0;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash2(x0, z0), b = hash2(x0 + 1, z0);
    const c = hash2(x0, z0 + 1), d = hash2(x0 + 1, z0 + 1);
    return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
  }

  function biomeAt(x, z) {
    const t = smoothNoise(x * 0.018, z * 0.018);
    if (t < 0.22) return { id: "beach", label: "Bờ Biển" };
    if (t < 0.48) return { id: "meadow", label: "Đồng Cỏ" };
    if (t < 0.68) return { id: "forest", label: "Rừng Rậm" };
    if (t < 0.85) return { id: "mountain", label: "Núi Đá" };
    return smoothNoise(x * 0.05 + 99, z * 0.05 + 99) > 0.5
      ? { id: "volcano", label: "Núi Lửa" }
      : { id: "snow", label: "Đồi Tuyết" };
  }

  function baseHeightAt(x, z) {
    const n1 = smoothNoise(x * 0.04, z * 0.04) * 9;
    const n2 = smoothNoise(x * 0.12, z * 0.12) * 3.5;
    return Math.max(5, Math.min(26, Math.floor(8 + n1 + n2)));
  }

  function getProceduralBlock(x, y, z) {
    if (y <= 0) return 7;
    if (y >= WORLD_H) return 0;
    const b = biomeAt(x, z).id;
    const h = baseHeightAt(x, z);
    if (y > h) {
      // Sparse procedural trees on meadow/forest
      if (y <= h + 4 && (b === "forest" || b === "meadow")) {
        const tx = Math.floor(x / 5) * 5 + 2;
        const tz = Math.floor(z / 5) * 5 + 2;
        if (hash2(tx, tz) > (b === "forest" ? 0.52 : 0.82)) {
          const th = baseHeightAt(tx, tz);
          if (x === tx && z === tz && y <= th + 3) return 5;
          if (y >= th + 3 && y <= th + 4 && Math.abs(x - tx) <= 1 && Math.abs(z - tz) <= 1) return 6;
        }
      }
      return 0;
    }
    if (y === h) {
      if (b === "beach") return 4;
      if (b === "volcano") return hash2(x, z) > 0.85 ? 11 : 7;
      if (b === "mountain") return 7;
      return 1;
    }
    if (y >= h - 2) return b === "mountain" ? 7 : 2;
    const r = hash2(x * 31 + y, z * 17 - y);
    if (y <= 6 && r > 0.965) return 9; // diamond
    if (y <= 11 && r > 0.93) return 8; // gold ore
    return 7;
  }

  function getBlock(x, y, z) {
    const k = `${x},${y},${z}`;
    if (worldOverrides.has(k)) return worldOverrides.get(k);
    return getProceduralBlock(x, y, z);
  }

  function isSolid(x, y, z) {
    const id = getBlock(x, y, z);
    return !!(BLOCKS[id] && BLOCKS[id].solid);
  }

  // --- Chunk Mesh Builder (Face Culling + Atlas UV) ---
  const chunkMeshes = new Map();
  const FACES = [
    { dir: [1, 0, 0],  corners: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]], role: "side", shade: 0.86 },
    { dir: [-1, 0, 0], corners: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]], role: "side", shade: 0.80 },
    { dir: [0, 1, 0],  corners: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], role: "top",  shade: 1.00 },
    { dir: [0, -1, 0], corners: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], role: "bot",  shade: 0.65 },
    { dir: [0, 0, 1],  corners: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], role: "side", shade: 0.92 },
    { dir: [0, 0, -1], corners: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], role: "side", shade: 0.74 }
  ];

  function rebuildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const old = chunkMeshes.get(key);
    if (old) { scene.remove(old); old.geometry.dispose(); chunkMeshes.delete(key); }

    const pos = [], norm = [], uvs = [], cols = [], idx = [];
    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    let vCount = 0;

    for (let x = x0; x < x0 + CHUNK_SIZE; x++) {
      for (let z = z0; z < z0 + CHUNK_SIZE; z++) {
        for (let y = 0; y < WORLD_H; y++) {
          const bid = getBlock(x, y, z);
          const bInfo = BLOCKS[bid];
          if (!bInfo || !bInfo.solid) continue;

          for (const f of FACES) {
            if (isSolid(x + f.dir[0], y + f.dir[1], z + f.dir[2])) continue;
            const tile = bInfo[f.role] || [0, 1];
            const pad = 0.004;
            const u0 = tile[0] / 3 + pad;
            const u1 = (tile[0] + 1) / 3 - pad;
            const v1 = 1 - tile[1] / 3 - pad;
            const v0 = 1 - (tile[1] + 1) / 3 + pad;
            const tileUvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

            for (let i = 0; i < 4; i++) {
              const c = f.corners[i];
              pos.push(x + c[0], y + c[1], z + c[2]);
              norm.push(f.dir[0], f.dir[1], f.dir[2]);
              uvs.push(tileUvs[i][0], tileUvs[i][1]);
              cols.push(f.shade, f.shade, f.shade);
            }
            idx.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
            vCount += 4;
          }
        }
      }
    }

    if (vCount === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, voxelMat);
    scene.add(mesh);
    chunkMeshes.set(key, mesh);
  }

  function ensureChunksAroundPlayer() {
    const pcx = Math.floor(st.px / CHUNK_SIZE);
    const pcz = Math.floor(st.pz / CHUNK_SIZE);
    for (const [k, mesh] of chunkMeshes.entries()) {
      const [cx, cz] = k.split(",").map(Number);
      if (Math.abs(cx - pcx) > RENDER_RADIUS + 1 || Math.abs(cz - pcz) > RENDER_RADIUS + 1) {
        scene.remove(mesh); mesh.geometry.dispose(); chunkMeshes.delete(k);
      }
    }
    for (let dx = -RENDER_RADIUS; dx <= RENDER_RADIUS; dx++) {
      for (let dz = -RENDER_RADIUS; dz <= RENDER_RADIUS; dz++) {
        const k = `${pcx + dx},${pcz + dz}`;
        if (!chunkMeshes.has(k)) rebuildChunk(pcx + dx, pcz + dz);
      }
    }
  }

  function rebuildNeighborChunksAt(x, z) {
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    rebuildChunk(cx, cz);
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    if (lx === 0) rebuildChunk(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) rebuildChunk(cx + 1, cz);
    if (lz === 0) rebuildChunk(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) rebuildChunk(cx, cz + 1);
  }

  // --- 3D Creatures ---
  function buildCreatureMesh(sp) {
    const g = new THREE.Group();
    const matMain = new THREE.MeshLambertMaterial({ color: sp.color });
    const matAcc = new THREE.MeshLambertMaterial({ color: sp.accent });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.9), matMain);
    body.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), matAcc);
    head.position.set(0, 0.95, 0.35);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), eyeMat);
    eyeL.position.set(-0.14, 1.0, 0.62);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.14;
    g.add(body, head, eyeL, eyeR);
    return g;
  }

  function spawnWildMobs() {
    wildMobs.forEach((m) => scene.remove(m.mesh));
    wildMobs = [];
    for (let i = 0; i < 12; i++) {
      const sp = SPECIES[Math.floor(Math.random() * SPECIES.length)];
      const angle = (i / 12) * Math.PI * 2;
      const dist = 10 + (i % 4) * 7;
      const wx = Math.round(st.px + Math.cos(angle) * dist) + 0.5;
      const wz = Math.round(st.pz + Math.sin(angle) * dist) + 0.5;
      const wy = baseHeightAt(Math.floor(wx), Math.floor(wz)) + 1;
      const mesh = buildCreatureMesh(sp);
      mesh.position.set(wx, wy, wz);
      scene.add(mesh);
      wildMobs.push({
        sp, level: 3 + (i % 10),
        x: wx, y: wy, z: wz,
        vx: (Math.random() - 0.5) * 1.4,
        vz: (Math.random() - 0.5) * 1.4,
        mesh
      });
    }
  }

  // --- Cloud Sync Helpers ---
  function applyCloudState(data) {
    if (!data || !data.player) return;
    const p = data.player;
    st.px = Number(p.px || 8.5);
    st.py = Number(p.py || 20.0);
    st.pz = Number(p.pz || 8.5);
    st.yaw = Number(p.yaw || 0);
    st.pitch = Number(p.pitch || -0.15);
    st.gold = Number(p.gold || 0);
    st.selectedSlot = Number(p.selected_slot || 0);
    if (data.world && data.world.seed) st.seed = Number(data.world.seed);

    worldOverrides.clear();
    if (Array.isArray(data.worldBlockChanges)) {
      data.worldBlockChanges.forEach((b) => worldOverrides.set(`${b.x},${b.y},${b.z}`, Number(b.blockId)));
    }
    if (data.inv) {
      Object.entries(data.inv).forEach(([k, v]) => { st.inv[k] = Number(v || 0); });
    }
    st.party = (data.party || []).map(mapCreatureRow);
    st.storage = (data.storage || []).map(mapCreatureRow);
    st.pokedex = Array.isArray(data.pokedex) && data.pokedex.length ? data.pokedex.map(Number) : [1];
    ensureChunksAroundPlayer();
    syncHud();
    renderHotbar();
  }

  function mapCreatureRow(r) {
    const sp = SPECIES.find((s) => s.id === Number(r.species_id)) || SPECIES[0];
    return {
      id: r.id,
      speciesId: Number(r.species_id),
      name: sp.name, type: sp.type, color: sp.color, skills: sp.skills,
      level: Number(r.level || 1),
      xp: Number(r.xp || 0), maxXp: Number(r.max_xp || 45),
      hp: Number(r.hp || 60), maxHp: Number(r.max_hp || 60),
      atk: Number(r.atk || 15)
    };
  }

  async function flushWorldEdits(force = false) {
    if (!pendingWorldEdits.length) return;
    if (!SimPcKit.cloud.isCloudActive()) {
      SimPcKit.save("pokecraft", { ...st, edits: Array.from(worldOverrides.entries()) });
      return;
    }
    const batch = pendingWorldEdits.splice(0, 64);
    const res = await SimPcKit.cloud.runRpc("rpc_pc_apply_world_edits", {
      p_edits: batch,
      p_operation_id: SimPcKit.uuid()
    });
    if (res.ok && res.data && res.data.state) {
      applyCloudState(res.data.state);
    } else if (pendingWorldEdits.length < 128) {
      pendingWorldEdits.unshift(...batch);
    }
  }

  function queueSnapshot(immediate = false) {
    if (SimPcKit.cloud.isCloudActive()) {
      SimPcKit.cloud.queueSnapshot({
        px: Number(st.px.toFixed(2)),
        py: Number(st.py.toFixed(2)),
        pz: Number(st.pz.toFixed(2)),
        yaw: Number(st.yaw.toFixed(3)),
        pitch: Number(st.pitch.toFixed(3)),
        selected_slot: st.selectedSlot
      }, immediate);
    } else {
      SimPcKit.save("pokecraft", { ...st, edits: Array.from(worldOverrides.entries()) });
    }
  }

  // --- Raycast & Block Edit ---
  function raycastTarget() {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone();
    let prev = null;
    for (let t = 0.25; t <= 6.2; t += 0.12) {
      const p = origin.clone().addScaledVector(dir, t);
      const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      const bid = getBlock(bx, by, bz);
      if (BLOCKS[bid] && BLOCKS[bid].solid) {
        return { x: bx, y: by, z: bz, blockId: bid, prev };
      }
      prev = { x: bx, y: by, z: bz };
    }
    return null;
  }

  function mineTargetBlock() {
    if (modalOpen || !gameReady) return;
    const hit = raycastTarget();
    if (!hit || hit.y <= 1) return;
    const info = BLOCKS[hit.blockId];
    worldOverrides.set(`${hit.x},${hit.y},${hit.z}`, 0);
    rebuildNeighborChunksAt(hit.x, hit.z);
    if (info.drop) st.inv[info.drop] = (st.inv[info.drop] || 0) + (info.qty || 1);
    if (info.gold) st.gold += info.gold;
    pendingWorldEdits.push({ action: "MINE", x: hit.x, y: hit.y, z: hit.z, blockId: hit.blockId });
    SimPcKit.sfx.hit();
    if (st.tutorialStep === 0) { st.tutorialStep = 1; updateTutorialBanner(); }
    if (pendingWorldEdits.length >= 12) flushWorldEdits();
    renderHotbar();
    syncHud();
  }

  function placeHotbarBlock() {
    if (modalOpen || !gameReady) return;
    const item = HOTBAR_ITEMS[st.selectedSlot];
    if (!item || !item.blockId) return;
    if ((st.inv[item.key] || 0) <= 0) { showToast(`Hết ${item.label}!`); return; }
    const hit = raycastTarget();
    if (!hit || !hit.prev) return;
    const { x, y, z } = hit.prev;
    if (Math.floor(st.px) === x && Math.floor(st.pz) === z && (y === Math.floor(st.py) || y === Math.floor(st.py + 1))) return;
    st.inv[item.key]--;
    worldOverrides.set(`${x},${y},${z}`, item.blockId);
    rebuildNeighborChunksAt(x, z);
    pendingWorldEdits.push({ action: "PLACE", x, y, z, blockId: item.blockId });
    SimPcKit.sfx.coin();
    if (pendingWorldEdits.length >= 12) flushWorldEdits();
    renderHotbar();
  }

  // --- Turn-based Battle & Fixed Capture Toast Bug ---
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  function openModal(t, html) { modalOpen = true; modalTitle.textContent = t; modalBody.innerHTML = html; modalBackdrop.classList.add("open"); }
  function closeModal() { modalOpen = false; battle = null; modalBackdrop.classList.remove("open"); }
  document.getElementById("btnModalClose").onclick = closeModal;

  function ensureStarterOffline() {
    if (st.party.length) return;
    const sp = SPECIES[0];
    st.party.push({
      id: SimPcKit.uuid(), speciesId: sp.id, name: sp.name, type: sp.type,
      color: sp.color, skills: sp.skills, level: 5, xp: 0, maxXp: 225,
      hp: 103, maxHp: 103, atk: 30
    });
  }

  function startNearestBattle() {
    if (modalOpen || !gameReady) return;
    ensureStarterOffline();
    const near = wildMobs.map((m) => ({ m, d: Math.hypot(m.x - st.px, m.z - st.pz) })).sort((a, b) => a.d - b.d)[0];
    if (!near || near.d > 9) { showToast("Hãy lại gần một Linh Thú 3D để chiến đấu!"); return; }
    const sp = near.m.sp;
    const lv = near.m.level;
    const wildMaxHp = Math.floor(sp.hp + lv * 8);
    const lead = st.party[0];
    battle = {
      mob: near.m,
      wild: { speciesId: sp.id, name: sp.name, type: sp.type, level: lv, hp: wildMaxHp, maxHp: wildMaxHp, atk: Math.floor(sp.atk + lv * 2.2), color: sp.color },
      lead,
      log: `Gặp ${sp.name} Lv.${lv} hoang dã!`
    };
    renderBattleModal();
  }

  function renderBattleModal() {
    if (!battle) return;
    const { wild, lead } = battle;
    openModal(`⚔ Chiến Đấu: ${lead.name} vs ${wild.name}`, `
      <div class="grid-2" style="margin-bottom:8px">
        <div class="item-card" style="border-color:${lead.color}">
          <b>${lead.name}</b> Lv.${lead.level} (${lead.type})<br>
          HP: <b>${Math.max(0, lead.hp)}/${lead.maxHp}</b>
        </div>
        <div class="item-card" style="border-color:${wild.color}">
          <b>${wild.name}</b> Lv.${wild.level} (${wild.type})<br>
          HP: <b>${Math.max(0, wild.hp)}/${wild.maxHp}</b>
        </div>
      </div>
      <div class="item-card" style="margin-bottom:8px;color:#fde68a">${battle.log}</div>
      <div class="grid-2">
        ${(lead.skills || ["Tấn Công"]).map((sk, idx) => `<button data-bsk="${idx}" class="btn btn-amber">⚡ ${sk}</button>`).join("")}
        <button id="btnThrowBall" class="btn btn-blue">🔴 Ném Cầu Thường (${st.inv.ball || 0})</button>
        <button id="btnThrowGreat" class="btn btn-green">🔵 Ném Siêu Cầu (${st.inv.greatBall || 0})</button>
        <button id="btnBattleRun" class="btn">🏃 Rút lui</button>
      </div>
    `);
    modalBody.querySelectorAll("[data-bsk]").forEach((b) => {
      b.onclick = async () => {
        const mult = (TYPE_CHART[lead.type] && TYPE_CHART[lead.type][wild.type]) || 1.0;
        const dmg = Math.max(8, Math.floor((lead.atk * (1 + Number(b.dataset.bsk) * 0.15)) * mult));
        wild.hp -= dmg;
        battle.log = `${lead.name} gây ${dmg} ST${mult > 1.2 ? " (Khắc hệ!)" : ""}!`;
        if (wild.hp <= 0) {
          wild.hp = 0;
          await onBattleWin();
          return;
        }
        const eDmg = Math.max(4, wild.atk - Math.floor(lead.level * 0.8));
        lead.hp = Math.max(0, lead.hp - eDmg);
        battle.log += ` ${wild.name} phản công -${eDmg} HP.`;
        if (lead.hp <= 0) { showToast(`${lead.name} đã kiệt sức! Hãy Hồi HP.`); closeModal(); }
        else renderBattleModal();
      };
    });
    modalBody.querySelector("#btnThrowBall").onclick = () => attemptCapture("ball");
    modalBody.querySelector("#btnThrowGreat").onclick = () => attemptCapture("greatBall");
    modalBody.querySelector("#btnBattleRun").onclick = closeModal;
  }

  async function onBattleWin() {
    const { wild, lead, mob } = battle;
    if (SimPcKit.cloud.isCloudActive()) {
      await flushWorldEdits(true);
      const res = await SimPcKit.cloud.runRpc("rpc_pc_battle_reward", {
        p_wild_level: wild.level,
        p_lead_creature_id: lead.id,
        p_operation_id: SimPcKit.uuid()
      });
      if (res.ok && res.data) {
        if (res.data.state) applyCloudState(res.data.state);
        showToast(`🏆 Thắng ${wild.name}! +${res.data.xp_gain} XP & +${res.data.gold_gain} Vàng`);
      }
    } else {
      const xpGain = 22 + wild.level * 14;
      const goldGain = 25 + wild.level * 8;
      st.gold += goldGain;
      lead.xp += xpGain;
      while (lead.xp >= lead.maxXp) {
        lead.xp -= lead.maxXp; lead.level++; lead.maxXp = lead.level * 45;
        lead.maxHp += 9; lead.hp = lead.maxHp; lead.atk += 3;
      }
      showToast(`🏆 Thắng ${wild.name}! +${xpGain} XP & +${goldGain} Vàng`);
    }
    scene.remove(mob.mesh);
    wildMobs = wildMobs.filter((m) => m !== mob);
    if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
    closeModal();
    syncHud();
  }

  async function attemptCapture(ballType) {
    if ((st.inv[ballType] || 0) <= 0) { showToast("Bạn đã hết loại cầu này! Hãy chế tạo thêm."); return; }
    const { wild, mob } = battle;
    const hpRatio = Math.max(0, wild.hp / wild.maxHp);
    let caught = false;
    let destLoc = "PARTY";

    if (SimPcKit.cloud.isCloudActive()) {
      await flushWorldEdits(true);
      const res = await SimPcKit.cloud.runRpc("rpc_pc_capture", {
        p_species_id: wild.speciesId,
        p_level: wild.level,
        p_wild_hp_ratio: hpRatio,
        p_ball_type: ballType,
        p_operation_id: SimPcKit.uuid()
      });
      if (!res.ok) { showToast(res.error || "Bắt thú lỗi"); return; }
      caught = !!res.data.caught;
      destLoc = res.data.location || "PARTY";
      if (res.data.state) applyCloudState(res.data.state);
    } else {
      st.inv[ballType]--;
      const chance = Math.min(1, (ballType === "greatBall" ? 0.65 : 0.42) + (1 - hpRatio) * 0.45);
      caught = Math.random() <= chance;
      if (caught) {
        const sp = SPECIES.find((s) => s.id === wild.speciesId) || SPECIES[0];
        const pet = {
          id: SimPcKit.uuid(), speciesId: sp.id, name: sp.name, type: sp.type,
          color: sp.color, skills: sp.skills, level: wild.level, xp: 0, maxXp: wild.level * 45,
          hp: Math.floor(sp.hp + wild.level * 9), maxHp: Math.floor(sp.hp + wild.level * 9),
          atk: Math.floor(sp.atk + wild.level * 2.6)
        };
        // Fixed v3 L524 bug: exact 6-cap routing and exact destination message!
        if (st.party.length < 6) { st.party.push(pet); destLoc = "PARTY"; }
        else { st.storage.push(pet); destLoc = "STORAGE"; }
        if (!st.pokedex.includes(sp.id)) st.pokedex.push(sp.id);
      }
    }

    if (caught) {
      SimPcKit.sfx.levelup();
      showToast(destLoc === "PARTY"
        ? `🎉 Đã thu phục ${wild.name} vào Đội Hình!`
        : `📦 Đội hình đầy (6/6)! Đã gửi ${wild.name} vào Kho Thú.`);
      scene.remove(mob.mesh);
      wildMobs = wildMobs.filter((m) => m !== mob);
      if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
      closeModal();
    } else {
      battle.log = `💨 ${wild.name} thoát khỏi cầu! Hãy đánh yếu máu nó trước!`;
      renderBattleModal();
    }
    syncHud();
  }

  // --- Party / Craft / Pokedex / Heal Modals ---
  document.getElementById("btnParty").onclick = () => {
    openModal(`Đội Hình (${st.party.length}/6) & Kho (${st.storage.length})`, `
      <div class="grid-2">
        ${st.party.map((c, idx) => `
          <div class="item-card" style="border-color:${idx === 0 ? "#facc15" : c.color}">
            <b>${idx === 0 ? "★ " : ""}${c.name}</b> Lv.${c.level} (${c.type})<br>
            HP: ${c.hp}/${c.maxHp} • ATK: ${c.atk}
            ${idx > 0 ? `<button data-lead="${c.id}" class="btn btn-blue" style="width:100%;margin-top:4px">Đặt Dẫn Đầu</button>` : ""}
          </div>
        `).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-lead]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.lead;
        if (SimPcKit.cloud.isCloudActive()) {
          const res = await SimPcKit.cloud.runRpc("rpc_pc_set_lead", { p_creature_id: id });
          if (res.ok && res.data && res.data.state) applyCloudState(res.data.state);
        } else {
          const idx = st.party.findIndex((x) => x.id === id);
          if (idx > 0) { const [picked] = st.party.splice(idx, 1); st.party.unshift(picked); }
        }
        document.getElementById("btnParty").click();
      };
    });
  };

  document.getElementById("btnCraft").onclick = () => {
    openModal("Bàn Chế Tạo PokeCraft 3D", `
      <div class="item-card" style="margin-bottom:8px;font-size:11px">
        Đá: <b>${st.inv.stone || 0}</b> • Gỗ: <b>${st.inv.wood || 0}</b> • Quặng Vàng: <b>${st.inv.goldOre || 0}</b> • Kim Cương: <b>${st.inv.diamond || 0}</b> • Vàng: <b>${st.gold}</b>
      </div>
      <div class="grid-2">
        ${RECIPES.map((r) => `
          <div class="item-card">
            <b>${r.name}</b>
            <div style="font-size:10px;color:#94a3b8;margin:2px 0">
              Cần: ${Object.entries(r.req).map(([k, v]) => `${v} ${k}`).join(", ")} ${r.gold ? `+ ${r.gold}V` : ""}
            </div>
            <button data-craft="${r.id}" class="btn btn-amber" style="width:100%">Chế tạo</button>
          </div>
        `).join("")}
      </div>
    `);
    modalBody.querySelectorAll("[data-craft]").forEach((b) => {
      b.onclick = async () => {
        const rid = b.dataset.craft;
        const r = RECIPES.find((x) => x.id === rid);
        if (SimPcKit.cloud.isCloudActive()) {
          await flushWorldEdits(true);
          const res = await SimPcKit.cloud.runRpc("rpc_pc_craft", {
            p_recipe_id: rid, p_qty: 1, p_operation_id: SimPcKit.uuid()
          });
          if (!res.ok) { showToast(res.error || "Không đủ nguyên liệu!"); return; }
          if (res.data && res.data.state) applyCloudState(res.data.state);
        } else {
          if (st.gold < r.gold) { showToast("Không đủ Vàng!"); return; }
          for (const [k, v] of Object.entries(r.req)) { if ((st.inv[k] || 0) < v) { showToast(`Thiếu ${k}!`); return; } }
          st.gold -= r.gold;
          for (const [k, v] of Object.entries(r.req)) st.inv[k] -= v;
          st.inv[r.out] = (st.inv[r.out] || 0) + r.qty;
        }
        SimPcKit.sfx.coin();
        showToast(`🔨 Đã chế tạo ${r.name}!`);
        document.getElementById("btnCraft").click();
      };
    });
  };

  document.getElementById("btnDex").onclick = () => {
    openModal(`Pokedex (${st.pokedex.length}/${SPECIES.length})`, `
      <div class="grid-3">
        ${SPECIES.map((s) => {
          const seen = st.pokedex.includes(s.id);
          return `<div class="item-card" style="opacity:${seen ? 1 : 0.45};border-color:${seen ? s.color : "#1e293b"}">
            <b>#${s.id} ${seen ? s.name : "???"}</b><br>
            <small>${s.type} • ${s.biome}</small>
          </div>`;
        }).join("")}
      </div>
    `);
  };

  document.getElementById("btnHeal").onclick = async () => {
    if (SimPcKit.cloud.isCloudActive()) {
      const res = await SimPcKit.cloud.runRpc("rpc_pc_heal_party", {});
      if (res.ok && res.data && res.data.state) applyCloudState(res.data.state);
    } else {
      st.party.forEach((c) => { c.hp = c.maxHp; });
    }
    SimPcKit.sfx.heal();
    showToast("💚 Đã hồi đầy HP cho toàn bộ Đội Hình!");
    syncHud();
  };

  // --- UI & Input Wiring (360° Free Look + Touch Joystick) ---
  function renderHotbar() {
    const el = document.getElementById("hotbar");
    el.innerHTML = HOTBAR_ITEMS.map((item, idx) => `
      <div class="hb-slot ${st.selectedSlot === idx ? "active" : ""}" data-hb="${idx}">
        <span>${idx + 1}.${item.label}</span>
        ${item.key !== "pick" ? `<span class="hb-cnt">${st.inv[item.key] || 0}</span>` : ""}
      </div>
    `).join("");
    el.querySelectorAll("[data-hb]").forEach((s) => {
      s.onclick = () => { st.selectedSlot = Number(s.dataset.hb); renderHotbar(); };
    });
  }

  function updateTutorialBanner() {
    const el = document.getElementById("tutorialBar");
    if (st.tutorialStep >= 3) { el.style.display = "none"; return; }
    const msgs = [
      "Bước 1/3: Xoay 360° (kéo màn hình phải/chuột), di chuyển [WASD] & Đào 1 block [Chuột trái]!",
      "Bước 2/3: Tiến gần Linh Thú 3D và bấm [F / ⚔ Bắt Thú] để chiến đấu hoặc thu phục.",
      "Bước 3/3: Mở [⚒ Chế Tạo] để đúc Cầu & tìm Kim Cương ở tầng sâu!"
    ];
    el.style.display = "block";
    el.innerHTML = `${msgs[Math.min(2, st.tutorialStep)]} <button id="btnSkipPcTut" class="btn" style="padding:1px 5px;margin-left:4px">Ẩn</button>`;
    el.querySelector("#btnSkipPcTut").onclick = () => { st.tutorialStep = 3; updateTutorialBanner(); };
  }

  function syncHud() {
    document.getElementById("goldText").textContent = SimPcKit.fmtNum(st.gold);
    document.getElementById("biomeText").textContent = biomeAt(Math.floor(st.px), Math.floor(st.pz)).label;
    document.getElementById("coordText").textContent = `${Math.floor(st.px)},${Math.floor(st.py)},${Math.floor(st.pz)}`;
    document.getElementById("partyCnt").textContent = st.party.length;
    const lead = st.party[0];
    document.getElementById("leadHud").textContent = lead ? `Dẫn đầu: ${lead.name} Lv.${lead.level} (${lead.hp}/${lead.maxHp})` : "Chưa có thú dẫn đầu";
  }

  const input = SimPcKit.createInput(document.getElementById("touchPad"), document.getElementById("touchKnob"));
  const lookPad = document.getElementById("lookPad");
  let lookDrag = { active: false, pid: null, lx: 0, ly: 0 };

  lookPad.addEventListener("pointerdown", (e) => {
    if (e.button === 2) { placeHotbarBlock(); return; }
    lookDrag = { active: true, pid: e.pointerId, lx: e.clientX, ly: e.clientY };
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock && e.pointerType === "mouse") {
      try { canvas.requestPointerLock(); } catch (_) {}
    }
  });
  lookPad.addEventListener("pointermove", (e) => {
    if (!lookDrag.active || e.pointerId !== lookDrag.pid) return;
    st.yaw -= (e.clientX - lookDrag.lx) * 0.0055;
    st.pitch = Math.max(-1.45, Math.min(1.45, st.pitch - (e.clientY - lookDrag.ly) * 0.0055));
    lookDrag.lx = e.clientX; lookDrag.ly = e.clientY;
  });
  const endLook = (e) => { if (e.pointerId === lookDrag.pid) lookDrag.active = false; };
  lookPad.addEventListener("pointerup", endLook);
  lookPad.addEventListener("pointercancel", endLook);

  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas && !modalOpen) {
      st.yaw -= e.movementX * 0.003;
      st.pitch = Math.max(-1.45, Math.min(1.45, st.pitch - e.movementY * 0.003));
    }
  });
  canvas.addEventListener("mousedown", (e) => {
    if (modalOpen) return;
    if (e.button === 0) mineTargetBlock();
    else if (e.button === 2) placeHotbarBlock();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  document.getElementById("btnCamMode").onclick = () => {
    st.tppMode = !st.tppMode;
    playerMesh.visible = st.tppMode;
    showToast(st.tppMode ? "🎥 Góc nhìn thứ 3 (TPP 360°)" : "👁 Góc nhìn thứ nhất (FPP 360°)");
  };
  document.getElementById("btnMine").onclick = mineTargetBlock;
  document.getElementById("btnPlace").onclick = placeHotbarBlock;
  document.getElementById("btnBattleNear").onclick = startNearestBattle;
  document.getElementById("btnJump").onclick = () => { if (st.onGround) { st.vy = 8.4; st.onGround = false; } };
  document.getElementById("btnAudio").onclick = (e) => {
    SimPcKit.setMuted(!SimPcKit.isMuted());
    e.currentTarget.textContent = SimPcKit.isMuted() ? "🔇" : "🔊";
  };

  window.addEventListener("keydown", (e) => {
    if (modalOpen || !gameReady) return;
    if (e.code === "Space" && st.onGround) { st.vy = 8.4; st.onGround = false; }
    if (e.code === "KeyV") document.getElementById("btnCamMode").click();
    if (e.code === "KeyF" || e.code === "KeyB") startNearestBattle();
    if (e.code === "KeyG") placeHotbarBlock();
    if (e.code.startsWith("Digit")) {
      const n = Number(e.code.replace("Digit", "")) - 1;
      if (n >= 0 && n < HOTBAR_ITEMS.length) { st.selectedSlot = n; renderHotbar(); }
    }
  });
  window.addEventListener("simpc-focus-changed", (e) => { lowPerf = !!(e.detail && e.detail.focused === false); });

  // --- Main 3D Loop ---
  let lastTs = performance.now();
  let lastRenderTs = 0;
  let lastSnapTs = Date.now();
  let lastEditFlush = Date.now();

  function moveAndCollide(dt) {
    const ax = input.axis();
    const forwardX = -Math.sin(st.yaw), forwardZ = -Math.cos(st.yaw);
    const rightX = Math.cos(st.yaw), rightZ = -Math.sin(st.yaw);
    const speed = 5.6;

    const moveX = (rightX * ax.x - forwardX * ax.y) * speed;
    const moveZ = (rightZ * ax.x - forwardZ * ax.y) * speed;

    const nx = st.px + moveX * dt;
    if (!isSolid(Math.floor(nx), Math.floor(st.py), Math.floor(st.pz)) &&
        !isSolid(Math.floor(nx), Math.floor(st.py + 1.1), Math.floor(st.pz))) {
      st.px = nx;
    } else if (st.onGround && !isSolid(Math.floor(nx), Math.floor(st.py + 1.2), Math.floor(st.pz))) {
      st.py += 1.05; st.px = nx;
    }

    const nz = st.pz + moveZ * dt;
    if (!isSolid(Math.floor(st.px), Math.floor(st.py), Math.floor(nz)) &&
        !isSolid(Math.floor(st.px), Math.floor(st.py + 1.1), Math.floor(nz))) {
      st.pz = nz;
    } else if (st.onGround && !isSolid(Math.floor(st.px), Math.floor(st.py + 1.2), Math.floor(nz))) {
      st.py += 1.05; st.pz = nz;
    }

    st.vy -= 22.0 * dt;
    const ny = st.py + st.vy * dt;
    if (st.vy <= 0 && isSolid(Math.floor(st.px), Math.floor(ny), Math.floor(st.pz))) {
      st.py = Math.floor(ny) + 1.0;
      st.vy = 0;
      st.onGround = true;
    } else if (st.vy > 0 && isSolid(Math.floor(st.px), Math.floor(ny + 1.65), Math.floor(st.pz))) {
      st.vy = 0;
    } else {
      st.py = Math.max(2, Math.min(WORLD_H - 2, ny));
      st.onGround = false;
    }
  }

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
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    if (gameReady) {
      if (!modalOpen) moveAndCollide(dt);
      ensureChunksAroundPlayer();

      // Update camera (360° FPP / TPP)
      const eyeY = st.py + 1.55;
      if (st.tppMode) {
        playerMesh.position.set(st.px, st.py, st.pz);
        playerMesh.rotation.y = st.yaw;
        const backDist = 4.2;
        camera.position.set(
          st.px + Math.sin(st.yaw) * Math.cos(st.pitch) * backDist,
          eyeY - Math.sin(st.pitch) * backDist + 0.4,
          st.pz + Math.cos(st.yaw) * Math.cos(st.pitch) * backDist
        );
        camera.lookAt(st.px, eyeY, st.pz);
      } else {
        camera.position.set(st.px, eyeY, st.pz);
        camera.rotation.order = "YXZ";
        camera.rotation.y = st.yaw;
        camera.rotation.x = st.pitch;
      }

      // Highlight targeted voxel
      const hit = raycastTarget();
      if (hit) { targetBox.visible = true; targetBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); }
      else targetBox.visible = false;

      // Roam wild 3D creatures
      wildMobs.forEach((m, i) => {
        m.x += m.vx * dt; m.z += m.vz * dt;
        const ground = baseHeightAt(Math.floor(m.x), Math.floor(m.z)) + 1;
        m.mesh.position.set(m.x, ground + Math.abs(Math.sin(now * 0.005 + i)) * 0.16, m.z);
        m.mesh.rotation.y = Math.atan2(m.vx, m.vz);
        if (Math.hypot(m.x - st.px, m.z - st.pz) > 34) { m.vx = -m.vx; m.vz = -m.vz; }
      });

      if (Date.now() - lastEditFlush > 8000 && pendingWorldEdits.length > 0) {
        lastEditFlush = Date.now();
        flushWorldEdits();
      }
      if (Date.now() - lastSnapTs > 12000) {
        lastSnapTs = Date.now();
        queueSnapshot(false);
        syncHud();
      }
    }

    renderer.render(scene, camera);
  }

  // --- Bootstrap ---
  SimPcKit.cloud.initSessionOverlay({
    gameId: "pokecraft",
    gameTitle: "PokeCraft 3D Voxel",
    onCloudStateLoaded: (data) => {
      applyCloudState(data);
      spawnWildMobs();
      gameReady = true;
      updateTutorialBanner();
    },
    onPlayOffline: () => {
      const saved = SimPcKit.load("pokecraft", null);
      if (saved) {
        Object.assign(st, saved);
        if (Array.isArray(saved.edits)) saved.edits.forEach(([k, v]) => worldOverrides.set(k, v));
      } else {
        st.py = baseHeightAt(Math.floor(st.px), Math.floor(st.pz)) + 2;
      }
      ensureStarterOffline();
      ensureChunksAroundPlayer();
      spawnWildMobs();
      renderHotbar();
      syncHud();
      gameReady = true;
      updateTutorialBanner();
    }
  });

  window.addEventListener("beforeunload", () => { flushWorldEdits(true); queueSnapshot(true); });
  requestAnimationFrame(loop);
})();
