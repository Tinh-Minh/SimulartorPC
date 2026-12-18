import * as THREE from "../common/vendor/three.module.js";

(() => {
  const SimPcKit = window.SimPcKit;
  const canvas = document.getElementById("gameCanvas");
  const toastEl = document.getElementById("toastBanner");
  function showToast(m) { SimPcKit.toast(toastEl, m); }

  const SPECIES = [
    { id: 1,  name: "Pyrokit",     type: "FIRE",   hp: 58,  atk: 17, color: "#f97316", accent: "#fde047", shape: "quadruped", biome: "meadow",   evoAt: 8,  evoTo: 2,  skills: ["Cào Lửa", "Cầu Lửa", "Hỏa Bạo"] },
    { id: 2,  name: "Blazefang",   type: "FIRE",   hp: 96,  atk: 29, color: "#ea580c", accent: "#fef08a", shape: "dragon",    biome: "volcano",  evoAt: null, evoTo: null, skills: ["Nanh Lửa", "Bão Hỏa", "Núi Lửa Phun"] },
    { id: 3,  name: "Aquafin",     type: "WATER",  hp: 64,  atk: 15, color: "#0ea5e9", accent: "#bae6fd", shape: "plesiosaur",biome: "beach",    evoAt: 8,  evoTo: 4,  skills: ["Phun Nước", "Sóng Xoáy", "Thủy Long"] },
    { id: 4,  name: "Tidalord",    type: "WATER",  hp: 108, atk: 27, color: "#0284c7", accent: "#67e8f9", shape: "plesiosaur",biome: "beach",    evoAt: null, evoTo: null, skills: ["Sóng Thần", "Đại Hồng Thủy", "Vòi Rồng"] },
    { id: 5,  name: "Leafling",    type: "GRASS",  hp: 62,  atk: 15, color: "#22c55e", accent: "#bef264", shape: "quadruped", biome: "meadow",   evoAt: 8,  evoTo: 6,  skills: ["Lá Dao", "Dây Leo", "Bão Lá"] },
    { id: 6,  name: "Sylvanox",    type: "GRASS",  hp: 104, atk: 28, color: "#15803d", accent: "#86efac", shape: "golem",     biome: "forest",   evoAt: null, evoTo: null, skills: ["Mộc Kiếm", "Rừng Già", "Hồi Sinh"] },
    { id: 7,  name: "Voltpup",     type: "ELEC",   hp: 54,  atk: 19, color: "#eab308", accent: "#fef9c3", shape: "quadruped", biome: "meadow",   evoAt: 9,  evoTo: 8,  skills: ["Tia Sét", "Điện Giật", "Lôi Đình"] },
    { id: 8,  name: "Stormfang",   type: "ELEC",   hp: 92,  atk: 32, color: "#ca8a04", accent: "#38bdf8", shape: "bird",      biome: "mountain", evoAt: null, evoTo: null, skills: ["Sấm Sét", "Bão Điện", "Thiên Lôi"] },
    { id: 9,  name: "Frostcub",    type: "ICE",    hp: 66,  atk: 16, color: "#38bdf8", accent: "#ecfeff", shape: "quadruped", biome: "snow",     evoAt: 9,  evoTo: 10, skills: ["Hơi Băng", "Mảnh Tuyết", "Giáp Băng"] },
    { id: 10, name: "Glacieron",   type: "ICE",    hp: 115, atk: 30, color: "#06b6d4", accent: "#cffafe", shape: "golem",     biome: "snow",     evoAt: null, evoTo: null, skills: ["Băng Cực", "Bão Tuyết", "Tường Băng"] },
    { id: 11, name: "Umbrakit",    type: "DARK",   hp: 60,  atk: 18, color: "#475569", accent: "#f43f5e", shape: "quadruped", biome: "forest",   evoAt: 10, evoTo: 12, skills: ["Bóng Đêm", "Móng Vuốt Ám", "Hố Đen"] },
    { id: 12, name: "Nightveil",   type: "DARK",   hp: 100, atk: 33, color: "#1e293b", accent: "#fb7185", shape: "bird",      biome: "mountain", evoAt: null, evoTo: null, skills: ["Trảm Bóng", "Ác Mộng", "Nguyệt Thực"] },
    { id: 13, name: "Drakeling",   type: "DRAGON", hp: 70,  atk: 21, color: "#8b5cf6", accent: "#fde047", shape: "dragon",    biome: "mountain", evoAt: 12, evoTo: 14, skills: ["Vuốt Rồng", "Hơi Thở Rồng", "Long Nộ"] },
    { id: 14, name: "Astradrake",  type: "DRAGON", hp: 130, atk: 38, color: "#6d28d9", accent: "#38bdf8", shape: "dragon",    biome: "volcano",  evoAt: null, evoTo: null, skills: ["Thiên Thạch", "Long Quyền", "Thần Long"] },
    { id: 19, name: "Solardragon", type: "DRAGON", hp: 165, atk: 45, color: "#f59e0b", accent: "#fef08a", shape: "dragon",    biome: "volcano",  legend: true, skills: ["Nhật Thực", "Thái Dương Pháo", "Hỏa Long Thần"] },
    { id: 20, name: "Cryophoenix", type: "ICE",    hp: 155, atk: 44, color: "#22d3ee", accent: "#f8fafc", shape: "bird",      biome: "snow",     legend: true, skills: ["Cánh Tuyết Thần", "Kỷ Băng Hà", "Tái Sinh"] }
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
    { key: "pick",   label: "Cuốc",  icon: "⛏", blockId: null },
    { key: "dirt",   label: "Đất",   icon: "🟫", blockId: 2 },
    { key: "wood",   label: "Gỗ",    icon: "🪵", blockId: 5 },
    { key: "plank",  label: "Ván",   icon: "🟨", blockId: 10 },
    { key: "stone",  label: "Đá",    icon: "🪨", blockId: 7 },
    { key: "sand",   label: "Cát",   icon: "🏖", blockId: 4 },
    { key: "ball",   label: "Cầu",   icon: "🔴", blockId: null },
    { key: "potion", label: "Bình",  icon: "🧪", blockId: null }
  ];

  const CHUNK_SIZE = 16;
  const WORLD_H = 36;
  const RENDER_RADIUS = 2;

  let st = {
    seed: 1337, px: 8.5, py: 20.0, pz: 8.5, vx: 0, vy: 0, vz: 0,
    yaw: 0, pitch: -0.15, onGround: false, tppMode: false, selectedSlot: 0, gold: 120,
    inv: { wood: 12, stone: 8, dirt: 16, sand: 4, plank: 4, goldOre: 0, diamond: 0, ball: 8, greatBall: 2, masterBall: 0, potion: 4 },
    party: [], storage: [], pokedex: [1], tutorialStep: 0
  };

  const worldOverrides = new Map();
  const pendingWorldEdits = [];
  let wildMobs = [];
  let modalOpen = false;
  let battle = null;
  let gameReady = false;
  let lowPerf = false;

  // --- Bright Daylight Cobblemon Three.js Scene ---
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x60a5fa, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x93c5fd, 0.011);
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.1, 150);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.98));
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sunLight.position.set(28, 52, 24);
  scene.add(sunLight);

  const texLoader = new THREE.TextureLoader();
  const atlasTex = texLoader.load("assets/blocks_atlas.png");
  atlasTex.magFilter = THREE.NearestFilter; atlasTex.minFilter = THREE.NearestFilter;
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  const voxelMat = new THREE.MeshLambertMaterial({ map: atlasTex });

  const grassSprTex = texLoader.load("assets/tall_grass.png");
  grassSprTex.magFilter = THREE.NearestFilter; grassSprTex.colorSpace = THREE.SRGBColorSpace;
  const flowerSprTex = texLoader.load("assets/wildflower.png");
  flowerSprTex.magFilter = THREE.NearestFilter; flowerSprTex.colorSpace = THREE.SRGBColorSpace;

  const matTallGrass = new THREE.MeshBasicMaterial({ map: grassSprTex, alphaTest: 0.4, side: THREE.DoubleSide });
  const matFlower    = new THREE.MeshBasicMaterial({ map: flowerSprTex, alphaTest: 0.4, side: THREE.DoubleSide });

  // Minecraft Sky Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(8 + (i % 3) * 4, 1.2, 5), cloudMat);
    c.position.set((i - 7) * 14, 34 + (i % 3) * 2, ((i * 29) % 70) - 35);
    scene.add(c);
    clouds.push(c);
  }

  const targetBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
    new THREE.LineBasicMaterial({ color: 0x0f172a })
  );
  targetBox.visible = false;
  scene.add(targetBox);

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

  function hash2(x, z) {
    let h = Math.imul(x ^ st.seed, 374761393) + Math.imul(z ^ (st.seed * 7), 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function smoothNoise(x, z) {
    const x0 = Math.floor(x), z0 = Math.floor(z);
    const fx = x - x0, fz = z - z0;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash2(x0, z0), b = hash2(x0 + 1, z0), c = hash2(x0, z0 + 1), d = hash2(x0 + 1, z0 + 1);
    return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
  }

  function biomeAt(x, z) {
    const t = smoothNoise(x * 0.018, z * 0.018);
    if (t < 0.22) return { id: "beach", label: "Bờ Biển" };
    if (t < 0.48) return { id: "meadow", label: "Đồng Cỏ" };
    if (t < 0.68) return { id: "forest", label: "Rừng Rậm" };
    if (t < 0.85) return { id: "mountain", label: "Núi Đá" };
    return smoothNoise(x * 0.05 + 99, z * 0.05 + 99) > 0.5 ? { id: "volcano", label: "Núi Lửa" } : { id: "snow", label: "Đồi Tuyết" };
  }

  function baseHeightAt(x, z) {
    return Math.max(5, Math.min(26, Math.floor(8 + smoothNoise(x * 0.04, z * 0.04) * 9 + smoothNoise(x * 0.12, z * 0.12) * 3.5)));
  }

  function getProceduralBlock(x, y, z) {
    if (y <= 0) return 7;
    if (y >= WORLD_H) return 0;
    const b = biomeAt(x, z).id, h = baseHeightAt(x, z);
    if (y > h) {
      if (y <= h + 4 && (b === "forest" || b === "meadow")) {
        const tx = Math.floor(x / 5) * 5 + 2, tz = Math.floor(z / 5) * 5 + 2;
        if (hash2(tx, tz) > (b === "forest" ? 0.52 : 0.82)) {
          const th = baseHeightAt(tx, tz);
          if (x === tx && z === tz && y <= th + 3) return 5;
          if (y >= th + 3 && y <= th + 4 && Math.abs(x - tx) <= 1 && Math.abs(z - tz) <= 1) return 6;
        }
      }
      return 0;
    }
    if (y === h) return b === "beach" ? 4 : b === "volcano" ? (hash2(x, z) > 0.85 ? 11 : 7) : b === "mountain" ? 7 : 1;
    if (y >= h - 2) return b === "mountain" ? 7 : 2;
    const r = hash2(x * 31 + y, z * 17 - y);
    if (y <= 6 && r > 0.965) return 9;
    if (y <= 11 && r > 0.93) return 8;
    return 7;
  }

  function getBlock(x, y, z) {
    const k = `${x},${y},${z}`;
    return worldOverrides.has(k) ? worldOverrides.get(k) : getProceduralBlock(x, y, z);
  }
  function isSolid(x, y, z) { const id = getBlock(x, y, z); return !!(BLOCKS[id] && BLOCKS[id].solid); }

  // Chunk Meshes + Crossed Tall Grass/Wildflower Flora Decorations
  const chunkMeshes = new Map();
  const floraMeshes = new Map();
  const floraPlane = new THREE.PlaneGeometry(0.85, 0.85);
  const FACES = [
    { dir: [1, 0, 0],  corners: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]], role: "side" },
    { dir: [-1, 0, 0], corners: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]], role: "side" },
    { dir: [0, 1, 0],  corners: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], role: "top" },
    { dir: [0, -1, 0], corners: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], role: "bot" },
    { dir: [0, 0, 1],  corners: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], role: "side" },
    { dir: [0, 0, -1], corners: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], role: "side" }
  ];

  function rebuildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const old = chunkMeshes.get(key);
    if (old) { scene.remove(old); old.geometry.dispose(); chunkMeshes.delete(key); }
    const oldFlora = floraMeshes.get(key);
    if (oldFlora) { scene.remove(oldFlora); floraMeshes.delete(key); }

    const pos = [], norm = [], uvs = [], idx = [];
    const floraGroup = new THREE.Group();
    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    let vCount = 0;

    for (let x = x0; x < x0 + CHUNK_SIZE; x++) {
      for (let z = z0; z < z0 + CHUNK_SIZE; z++) {
        for (let y = 0; y < WORLD_H; y++) {
          const bid = getBlock(x, y, z);
          const bInfo = BLOCKS[bid];
          if (!bInfo || !bInfo.solid) continue;

          // Scatter Tall Grass & Wildflowers on exposed GRASS surface blocks
          if (bid === 1 && !isSolid(x, y + 1, z)) {
            const rnd = hash2(x * 13 + 3, z * 19 + 7);
            if (rnd > 0.72) {
              const mat = rnd > 0.91 ? matFlower : matTallGrass;
              const p1 = new THREE.Mesh(floraPlane, mat);
              p1.position.set(x + 0.5, y + 1.42, z + 0.5); p1.rotation.y = Math.PI / 4;
              const p2 = new THREE.Mesh(floraPlane, mat);
              p2.position.set(x + 0.5, y + 1.42, z + 0.5); p2.rotation.y = -Math.PI / 4;
              floraGroup.add(p1, p2);
            }
          }

          for (const f of FACES) {
            if (isSolid(x + f.dir[0], y + f.dir[1], z + f.dir[2])) continue;
            const tile = bInfo[f.role] || [0, 1];
            const pad = 0.004;
            const u0 = tile[0] / 3 + pad, u1 = (tile[0] + 1) / 3 - pad;
            const v1 = 1 - tile[1] / 3 - pad, v0 = 1 - (tile[1] + 1) / 3 + pad;
            const tileUvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
            for (let i = 0; i < 4; i++) {
              const c = f.corners[i];
              pos.push(x + c[0], y + c[1], z + c[2]);
              norm.push(f.dir[0], f.dir[1], f.dir[2]);
              uvs.push(tileUvs[i][0], tileUvs[i][1]);
            }
            idx.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
            vCount += 4;
          }
        }
      }
    }

    if (vCount > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, voxelMat);
      scene.add(mesh);
      chunkMeshes.set(key, mesh);
    }
    if (floraGroup.children.length > 0) {
      scene.add(floraGroup);
      floraMeshes.set(key, floraGroup);
    }
  }

  function ensureChunksAroundPlayer() {
    const pcx = Math.floor(st.px / CHUNK_SIZE), pcz = Math.floor(st.pz / CHUNK_SIZE);
    for (const [k, mesh] of chunkMeshes.entries()) {
      const [cx, cz] = k.split(",").map(Number);
      if (Math.abs(cx - pcx) > RENDER_RADIUS + 1 || Math.abs(cz - pcz) > RENDER_RADIUS + 1) {
        scene.remove(mesh); mesh.geometry.dispose(); chunkMeshes.delete(k);
        const fg = floraMeshes.get(k); if (fg) { scene.remove(fg); floraMeshes.delete(k); }
      }
    }
    for (let dx = -RENDER_RADIUS; dx <= RENDER_RADIUS; dx++) {
      for (let dz = -RENDER_RADIUS; dz <= RENDER_RADIUS; dz++) {
        if (!chunkMeshes.has(`${pcx + dx},${pcz + dz}`)) rebuildChunk(pcx + dx, pcz + dz);
      }
    }
  }

  function rebuildNeighborChunksAt(x, z) {
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    rebuildChunk(cx, cz);
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    if (lx === 0) rebuildChunk(cx - 1, cz); if (lx === CHUNK_SIZE - 1) rebuildChunk(cx + 1, cz);
    if (lz === 0) rebuildChunk(cx, cz - 1); if (lz === CHUNK_SIZE - 1) rebuildChunk(cx, cz + 1);
  }

  // --- Articulated Multi-Part Voxel Creatures (Cobblemon Style!) ---
  function buildCreatureMesh(sp) {
    const g = new THREE.Group();
    const mMain = new THREE.MeshLambertMaterial({ color: sp.color });
    const mAcc  = new THREE.MeshLambertMaterial({ color: sp.accent });
    const mDark = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const mEye  = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    if (sp.shape === "plesiosaur") {
      // Lapras-like Plesiosaur: broad body, grey spiked shell, tall neck, flippers!
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 1.25), mMain); body.position.y = 0.35;
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.4, 1.05), mAcc); belly.position.set(0, 0.25, 0.15);
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 1.05), mDark); shell.position.set(0, 0.72, -0.15);
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.35, 0.22), mDark); spike.position.set(0, 1.1, -0.15);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, 0.38), mMain); neck.position.set(0, 0.95, 0.55);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.58), mMain); head.position.set(0, 1.5, 0.65);
      const finL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.38), mMain); finL.position.set(-0.75, 0.15, 0.25);
      const finR = finL.clone(); finR.position.x = 0.75;
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.1), mEye); eyeL.position.set(-0.23, 1.54, 0.85);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.23;
      g.add(body, belly, shell, spike, neck, head, finL, finR, eyeL, eyeR);
    } else if (sp.shape === "dragon" || sp.shape === "bird") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.85, 0.9), mMain); body.position.y = 0.75;
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.38), mMain); neck.position.set(0, 1.25, 0.25);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.62), mAcc); head.position.set(0, 1.55, 0.42);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.58), mAcc); wingL.position.set(-0.82, 1.15, -0.1); wingL.rotation.z = 0.35;
      const wingR = wingL.clone(); wingR.position.x = 0.82; wingR.rotation.z = -0.35;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.9), mMain); tail.position.set(0, 0.55, -0.82);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.45, 0.26), mDark); legL.position.set(-0.22, 0.22, 0);
      const legR = legL.clone(); legR.position.x = 0.22;
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.1), mEye); eyeL.position.set(-0.22, 1.6, 0.68);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.22;
      g.add(body, neck, head, wingL, wingR, tail, legL, legR, eyeL, eyeR);
    } else {
      // Quadruped / Tauros-style mane, 4 legs, horns/ears & tail!
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 1.05), mMain); body.position.y = 0.65;
      const mane = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.52), mAcc); mane.position.set(0, 0.76, 0.35);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.54), mMain); head.position.set(0, 0.9, 0.68);
      const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), mAcc); hornL.position.set(-0.24, 1.24, 0.66);
      const hornR = hornL.clone(); hornR.position.x = 0.24;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.62), mAcc); tail.position.set(0, 0.75, -0.78); tail.rotation.x = 0.45;
      const legGeo = new THREE.BoxGeometry(0.22, 0.45, 0.22);
      const legs = [[-0.24, 0.22, 0.32], [0.24, 0.22, 0.32], [-0.24, 0.22, -0.35], [0.24, 0.22, -0.35]];
      legs.forEach(([lx, ly, lz]) => { const l = new THREE.Mesh(legGeo, mDark); l.position.set(lx, ly, lz); g.add(l); });
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), mEye); eyeL.position.set(-0.22, 0.95, 0.94);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.22;
      g.add(body, mane, head, hornL, hornR, tail, eyeL, eyeR);
    }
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
      wildMobs.push({ sp, level: 3 + (i % 10), x: wx, y: wy, z: wz, vx: (Math.random() - 0.5) * 1.4, vz: (Math.random() - 0.5) * 1.4, mesh });
    }
  }

  function applyCloudState(data) {
    if (!data || !data.player) return;
    const p = data.player;
    st.px = Number(p.px || 8.5); st.py = Number(p.py || 20.0); st.pz = Number(p.pz || 8.5);
    st.yaw = Number(p.yaw || 0); st.pitch = Number(p.pitch || -0.15);
    st.gold = Number(p.gold || 0); st.selectedSlot = Number(p.selected_slot || 0);
    if (data.world && data.world.seed) st.seed = Number(data.world.seed);
    worldOverrides.clear();
    if (Array.isArray(data.worldBlockChanges)) data.worldBlockChanges.forEach((b) => worldOverrides.set(`${b.x},${b.y},${b.z}`, Number(b.blockId)));
    if (data.inv) Object.entries(data.inv).forEach(([k, v]) => { st.inv[k] = Number(v || 0); });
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
      id: r.id, speciesId: Number(r.species_id), name: sp.name, type: sp.type,
      color: sp.color, skills: sp.skills, level: Number(r.level || 1),
      xp: Number(r.xp || 0), maxXp: Number(r.max_xp || 45),
      hp: Number(r.hp || 60), maxHp: Number(r.max_hp || 60), atk: Number(r.atk || 15)
    };
  }

  async function flushWorldEdits() {
    if (!pendingWorldEdits.length) return;
    if (!SimPcKit.cloud.isCloudActive()) { SimPcKit.save("pokecraft", { ...st, edits: Array.from(worldOverrides.entries()) }); return; }
    const batch = pendingWorldEdits.splice(0, 64);
    const res = await SimPcKit.cloud.runRpc("rpc_pc_apply_world_edits", { p_edits: batch, p_operation_id: SimPcKit.uuid() });
    if (res.ok && res.data && res.data.state) applyCloudState(res.data.state);
    else if (pendingWorldEdits.length < 128) pendingWorldEdits.unshift(...batch);
  }

  function queueSnapshot(immediate = false) {
    if (SimPcKit.cloud.isCloudActive()) {
      SimPcKit.cloud.queueSnapshot({
        px: Number(st.px.toFixed(2)), py: Number(st.py.toFixed(2)), pz: Number(st.pz.toFixed(2)),
        yaw: Number(st.yaw.toFixed(3)), pitch: Number(st.pitch.toFixed(3)), selected_slot: st.selectedSlot
      }, immediate);
    } else SimPcKit.save("pokecraft", { ...st, edits: Array.from(worldOverrides.entries()) });
  }

  function raycastTarget() {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone();
    let prev = null;
    for (let t = 0.25; t <= 6.2; t += 0.12) {
      const p = origin.clone().addScaledVector(dir, t);
      const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      const bid = getBlock(bx, by, bz);
      if (BLOCKS[bid] && BLOCKS[bid].solid) return { x: bx, y: by, z: bz, blockId: bid, prev };
      prev = { x: bx, y: by, z: bz };
    }
    return null;
  }

  function mineTargetBlock() {
    if (modalOpen || battle || !gameReady) return;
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
    renderHotbar(); syncHud();
  }

  function placeHotbarBlock() {
    if (modalOpen || battle || !gameReady) return;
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

  // --- In-World 3D Cobblemon Battle System! ---
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  function openModal(t, html) { modalOpen = true; modalTitle.textContent = t; modalBody.innerHTML = html; modalBackdrop.classList.add("open"); }
  function closeModal() { modalOpen = false; modalBackdrop.classList.remove("open"); }
  document.getElementById("btnModalClose").onclick = closeModal;

  const cobbleHud = document.getElementById("cobbleBattleHud");
  const exploreHud = document.getElementById("exploreHud");
  const exploreActions = document.getElementById("exploreActions");
  const cbSubmenu = document.getElementById("cbSubmenu");
  const cbLogBox = document.getElementById("cbLogBox");

  function ensureStarterOffline() {
    if (st.party.length) return;
    const sp = SPECIES[0];
    st.party.push({ id: SimPcKit.uuid(), speciesId: sp.id, name: sp.name, type: sp.type, color: sp.color, skills: sp.skills, level: 5, xp: 0, maxXp: 225, hp: 103, maxHp: 103, atk: 30 });
  }

  function startNearestBattle() {
    if (modalOpen || battle || !gameReady) return;
    ensureStarterOffline();
    const near = wildMobs.map((m) => ({ m, d: Math.hypot(m.x - st.px, m.z - st.pz) })).sort((a, b) => a.d - b.d)[0];
    if (!near || near.d > 10) { showToast("Hãy tiến gần một Linh Thú 3D để chiến đấu!"); return; }

    if (document.pointerLockElement === canvas && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }

    const sp = near.m.sp, lv = near.m.level, wildMaxHp = Math.floor(sp.hp + lv * 8);
    const lead = st.party[0];
    const leadSp = SPECIES.find((s) => s.id === lead.speciesId) || SPECIES[0];
    const leadMesh = buildCreatureMesh(leadSp);
    // Position Lead Creature beside the Wild Creature facing off in the 3D world!
    const dirX = Math.cos(st.yaw + 0.35) * 3.4, dirZ = Math.sin(st.yaw + 0.35) * 3.4;
    const lx = near.m.x + dirX, lz = near.m.z + dirZ;
    const ly = baseHeightAt(Math.floor(lx), Math.floor(lz)) + 1;
    leadMesh.position.set(lx, ly, lz);
    leadMesh.lookAt(near.m.x, near.m.y, near.m.z);
    near.m.mesh.lookAt(lx, ly, lz);
    scene.add(leadMesh);

    battle = {
      mob: near.m, leadMesh, turn: 1,
      wild: { speciesId: sp.id, name: sp.name, type: sp.type, level: lv, hp: wildMaxHp, maxHp: wildMaxHp, atk: Math.floor(sp.atk + lv * 2.2), color: sp.color },
      lead,
      logs: [`Gặp ${sp.name} Lv.${lv} hoang dã!`, `Lượt 1: Hãy chọn hành động.`]
    };

    cobbleHud.classList.add("active");
    exploreHud.style.display = "none";
    exploreActions.style.display = "none";
    document.getElementById("crosshair").style.display = "none";
    cbSubmenu.innerHTML = "";
    syncCobbleHud();
  }

  function endCobbleBattle() {
    if (battle && battle.leadMesh) scene.remove(battle.leadMesh);
    battle = null;
    cobbleHud.classList.remove("active");
    exploreHud.style.display = "flex";
    exploreActions.style.display = "flex";
    document.getElementById("crosshair").style.display = "block";
    cbSubmenu.innerHTML = "";
  }

  function syncCobbleHud() {
    if (!battle) return;
    const { lead, wild, logs } = battle;
    document.getElementById("cbLeadName").textContent = lead.name;
    document.getElementById("cbLeadLv").textContent = `Lv.${lead.level}`;
    const lp = Math.max(0, Math.min(100, (lead.hp / lead.maxHp) * 100));
    const lFill = document.getElementById("cbLeadHpFill");
    lFill.style.width = `${lp}%`;
    lFill.style.background = lp > 40 ? "#4ade80" : lp > 18 ? "#facc15" : "#ef4444";
    document.getElementById("cbLeadHpTxt").textContent = `HP ${Math.max(0, lead.hp)}/${lead.maxHp}`;

    document.getElementById("cbWildName").textContent = wild.name;
    document.getElementById("cbWildLv").textContent = `Lv.${wild.level}`;
    const wp = Math.max(0, Math.min(100, (wild.hp / wild.maxHp) * 100));
    const wFill = document.getElementById("cbWildHpFill");
    wFill.style.width = `${wp}%`;
    wFill.style.background = wp > 40 ? "#4ade80" : wp > 18 ? "#facc15" : "#ef4444";
    document.getElementById("cbWildHpTxt").textContent = `HP ${Math.max(0, wild.hp)}/${wild.maxHp}`;

    cbLogBox.innerHTML = logs.slice(-6).map((l) => `<div>${l}</div>`).join("");
    cbLogBox.scrollTop = cbLogBox.scrollHeight;
  }

  document.getElementById("cbBtnFight").onclick = () => {
    if (!battle) return;
    const skills = battle.lead.skills || ["Tấn Công"];
    cbSubmenu.innerHTML = skills.map((sk, idx) => `<button data-cb-move="${idx}" class="btn btn-amber" style="padding:7px 10px">⚡ ${sk}</button>`).join("");
    cbSubmenu.querySelectorAll("[data-cb-move]").forEach((b) => {
      b.onclick = async () => {
        cbSubmenu.innerHTML = "";
        const { lead, wild } = battle;
        const mult = (TYPE_CHART[lead.type] && TYPE_CHART[lead.type][wild.type]) || 1.0;
        const dmg = Math.max(8, Math.floor((lead.atk * (1 + Number(b.dataset.cbMove) * 0.16)) * mult));
        wild.hp -= dmg;
        battle.logs.push(`<span style="color:#38bdf8">${lead.name}</span> gây ${dmg} ST${mult > 1.2 ? " (Khắc hệ!)" : ""}!`);
        SimPcKit.sfx.hit();
        if (wild.hp <= 0) { wild.hp = 0; syncCobbleHud(); await onBattleWin(); return; }
        const eDmg = Math.max(4, wild.atk - Math.floor(lead.level * 0.8));
        lead.hp = Math.max(0, lead.hp - eDmg);
        battle.turn++;
        battle.logs.push(`<span style="color:#fca5a5">${wild.name}</span> phản công -${eDmg} HP. (Lượt ${battle.turn})`);
        if (lead.hp <= 0) { showToast(`${lead.name} kiệt sức! Hãy Hồi HP.`); endCobbleBattle(); }
        else syncCobbleHud();
      };
    });
  };

  document.getElementById("cbBtnCatch").onclick = () => {
    if (!battle) return;
    cbSubmenu.innerHTML = `
      <button data-cb-ball="ball" class="btn btn-blue">🔴 Cầu Thường (${st.inv.ball || 0})</button>
      <button data-cb-ball="greatBall" class="btn btn-green">🔵 Siêu Cầu (${st.inv.greatBall || 0})</button>
      <button data-cb-ball="masterBall" class="btn btn-amber">🟣 Thần Ấn (${st.inv.masterBall || 0})</button>
    `;
    cbSubmenu.querySelectorAll("[data-cb-ball]").forEach((b) => {
      b.onclick = () => { cbSubmenu.innerHTML = ""; attemptCapture(b.dataset.cbBall); };
    });
  };

  document.getElementById("cbBtnSwitch").onclick = () => {
    if (!battle) return;
    cbSubmenu.innerHTML = st.party.map((c, idx) => `<button data-cb-sw="${idx}" class="btn ${idx === 0 ? "btn-blue" : ""}">${c.name} Lv.${c.level} (${c.hp}/${c.maxHp})</button>`).join("");
    cbSubmenu.querySelectorAll("[data-cb-sw]").forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.cbSw);
        if (idx > 0 && st.party[idx]) {
          const [picked] = st.party.splice(idx, 1); st.party.unshift(picked);
          battle.lead = picked;
          battle.logs.push(`Đổi sang <b>${picked.name}</b>!`);
          syncCobbleHud();
        }
        cbSubmenu.innerHTML = "";
      };
    });
  };

  document.getElementById("cbBtnRun").onclick = () => { endCobbleBattle(); showToast("🏃 Đã rời khỏi trận đấu."); };

  async function onBattleWin() {
    const { wild, lead, mob } = battle;
    if (SimPcKit.cloud.isCloudActive()) {
      await flushWorldEdits();
      const res = await SimPcKit.cloud.runRpc("rpc_pc_battle_reward", { p_wild_level: wild.level, p_lead_creature_id: lead.id, p_operation_id: SimPcKit.uuid() });
      if (res.ok && res.data) { if (res.data.state) applyCloudState(res.data.state); showToast(`🏆 Thắng ${wild.name}! +${res.data.xp_gain} XP & +${res.data.gold_gain}V`); }
    } else {
      const xpGain = 22 + wild.level * 14, goldGain = 25 + wild.level * 8;
      st.gold += goldGain; lead.xp += xpGain;
      while (lead.xp >= lead.maxXp) { lead.xp -= lead.maxXp; lead.level++; lead.maxXp = lead.level * 45; lead.maxHp += 9; lead.hp = lead.maxHp; lead.atk += 3; }
      showToast(`🏆 Thắng ${wild.name}! +${xpGain} XP & +${goldGain}V`);
    }
    scene.remove(mob.mesh); wildMobs = wildMobs.filter((m) => m !== mob);
    if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
    endCobbleBattle(); syncHud();
  }

  async function attemptCapture(ballType) {
    if ((st.inv[ballType] || 0) <= 0) { showToast("Hết cầu này! Hãy chế tạo thêm."); return; }
    const { wild, mob } = battle;
    const hpRatio = Math.max(0, wild.hp / wild.maxHp);
    let caught = false, destLoc = "PARTY";

    if (SimPcKit.cloud.isCloudActive()) {
      await flushWorldEdits();
      const res = await SimPcKit.cloud.runRpc("rpc_pc_capture", {
        p_species_id: wild.speciesId, p_level: wild.level, p_wild_hp_ratio: hpRatio, p_ball_type: ballType, p_operation_id: SimPcKit.uuid()
      });
      if (!res.ok) { showToast(res.error || "Bắt thú lỗi"); return; }
      caught = !!res.data.caught; destLoc = res.data.location || "PARTY";
      if (res.data.state) applyCloudState(res.data.state);
    } else {
      st.inv[ballType]--;
      const base = ballType === "masterBall" ? 1.0 : ballType === "greatBall" ? 0.65 : 0.42;
      caught = Math.random() <= Math.min(1, base + (1 - hpRatio) * 0.45);
      if (caught) {
        const sp = SPECIES.find((s) => s.id === wild.speciesId) || SPECIES[0];
        const pet = { id: SimPcKit.uuid(), speciesId: sp.id, name: sp.name, type: sp.type, color: sp.color, skills: sp.skills, level: wild.level, xp: 0, maxXp: wild.level * 45, hp: Math.floor(sp.hp + wild.level * 9), maxHp: Math.floor(sp.hp + wild.level * 9), atk: Math.floor(sp.atk + wild.level * 2.6) };
        if (st.party.length < 6) { st.party.push(pet); destLoc = "PARTY"; } else { st.storage.push(pet); destLoc = "STORAGE"; }
        if (!st.pokedex.includes(sp.id)) st.pokedex.push(sp.id);
      }
    }

    if (caught) {
      SimPcKit.sfx.levelUp();
      showToast(destLoc === "PARTY" ? `🎉 Đã thu phục ${wild.name} vào Đội Hình!` : `📦 Đội đầy (6/6)! Đã gửi ${wild.name} vào Kho Thú.`);
      scene.remove(mob.mesh); wildMobs = wildMobs.filter((m) => m !== mob);
      if (st.tutorialStep === 1) { st.tutorialStep = 2; updateTutorialBanner(); }
      endCobbleBattle();
    } else {
      battle.logs.push(`💨 ${wild.name} phá vỡ cầu! Đánh yếu HP trước nhé!`);
      syncCobbleHud();
    }
    syncHud();
  }

  // --- Modals & UI ---
  document.getElementById("btnParty").onclick = () => {
    openModal(`Đội Hình (${st.party.length}/6) & Kho (${st.storage.length})`, `
      <div class="grid-2">${st.party.map((c, idx) => `
        <div class="item-card" style="border-color:${idx === 0 ? "#facc15" : c.color}">
          <b>${idx === 0 ? "★ " : ""}${c.name}</b> Lv.${c.level} (${c.type})<br>HP: ${c.hp}/${c.maxHp} • ATK: ${c.atk}
          ${idx > 0 ? `<button data-lead="${c.id}" class="btn btn-blue" style="width:100%;margin-top:4px">Đặt Dẫn Đầu</button>` : ""}
        </div>`).join("")}</div>
    `);
    modalBody.querySelectorAll("[data-lead]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.lead;
        if (SimPcKit.cloud.isCloudActive()) { const res = await SimPcKit.cloud.runRpc("rpc_pc_set_lead", { p_creature_id: id }); if (res.ok && res.data?.state) applyCloudState(res.data.state); }
        else { const idx = st.party.findIndex((x) => x.id === id); if (idx > 0) { const [p] = st.party.splice(idx, 1); st.party.unshift(p); } }
        document.getElementById("btnParty").click();
      };
    });
  };

  document.getElementById("btnCraft").onclick = () => {
    openModal("Bàn Chế Tạo PokeCraft 3D", `
      <div class="item-card" style="margin-bottom:8px;font-size:11px">Đá: <b>${st.inv.stone || 0}</b> • Gỗ: <b>${st.inv.wood || 0}</b> • Vàng: <b>${st.inv.goldOre || 0}</b> • KC: <b>${st.inv.diamond || 0}</b> • Xu: <b>${st.gold}</b></div>
      <div class="grid-2">${RECIPES.map((r) => `<div class="item-card"><b>${r.name}</b><div style="font-size:10px;color:#94a3b8;margin:2px 0">Cần: ${Object.entries(r.req).map(([k, v]) => `${v} ${k}`).join(", ")} ${r.gold ? `+ ${r.gold}V` : ""}</div><button data-craft="${r.id}" class="btn btn-amber" style="width:100%">Chế tạo</button></div>`).join("")}</div>
    `);
    modalBody.querySelectorAll("[data-craft]").forEach((b) => {
      b.onclick = async () => {
        const rid = b.dataset.craft, r = RECIPES.find((x) => x.id === rid);
        if (SimPcKit.cloud.isCloudActive()) {
          await flushWorldEdits();
          const res = await SimPcKit.cloud.runRpc("rpc_pc_craft", { p_recipe_id: rid, p_qty: 1, p_operation_id: SimPcKit.uuid() });
          if (!res.ok) { showToast(res.error || "Thiếu nguyên liệu!"); return; }
          if (res.data?.state) applyCloudState(res.data.state);
        } else {
          if (st.gold < r.gold) { showToast("Không đủ Xu!"); return; }
          for (const [k, v] of Object.entries(r.req)) if ((st.inv[k] || 0) < v) { showToast(`Thiếu ${k}!`); return; }
          st.gold -= r.gold; for (const [k, v] of Object.entries(r.req)) st.inv[k] -= v;
          st.inv[r.out] = (st.inv[r.out] || 0) + r.qty;
        }
        SimPcKit.sfx.coin(); showToast(`🔨 Đã chế tạo ${r.name}!`); document.getElementById("btnCraft").click();
      };
    });
  };

  document.getElementById("btnDex").onclick = () => {
    openModal(`Pokedex (${st.pokedex.length}/${SPECIES.length})`, `<div class="grid-3">${SPECIES.map((s) => {
      const seen = st.pokedex.includes(s.id);
      return `<div class="item-card" style="opacity:${seen ? 1 : 0.45};border-color:${seen ? s.color : "#1e293b"}"><b>#${s.id} ${seen ? s.name : "???"}</b><br><small>${s.type} • ${s.biome}</small></div>`;
    }).join("")}</div>`);
  };

  document.getElementById("btnHeal").onclick = async () => {
    if (SimPcKit.cloud.isCloudActive()) { const res = await SimPcKit.cloud.runRpc("rpc_pc_heal_party", {}); if (res.ok && res.data?.state) applyCloudState(res.data.state); }
    else st.party.forEach((c) => { c.hp = c.maxHp; });
    SimPcKit.sfx.heal(); showToast("💚 Đã hồi đầy HP Đội Hình!"); syncHud();
  };

  function renderHotbar() {
    const el = document.getElementById("hotbar");
    el.innerHTML = HOTBAR_ITEMS.map((item, idx) => `
      <div class="hb-slot ${st.selectedSlot === idx ? "active" : ""}" data-hb="${idx}">
        <span style="font-size:13px">${item.icon}</span>
        <span>${item.label}</span>
        ${item.key !== "pick" ? `<span class="hb-cnt">${st.inv[item.key] || 0}</span>` : ""}
      </div>
    `).join("");
    el.querySelectorAll("[data-hb]").forEach((s) => { s.onclick = () => { st.selectedSlot = Number(s.dataset.hb); renderHotbar(); }; });
  }

  function updateTutorialBanner() {
    const el = document.getElementById("tutorialBar");
    if (st.tutorialStep >= 3) { el.style.display = "none"; return; }
    const msgs = [
      "Bước 1/3: Xoay 360° (kéo màn phải/chuột), di chuyển [WASD] & Đào block [Click Trái]!",
      "Bước 2/3: Tiến gần Linh Thú 3D và bấm [F / ⚔ Bắt Thú] để vào giao diện Cobblemon!",
      "Bước 3/3: Mở [⚒ Chế Tạo] đúc Siêu Cầu & khám phá quặng Kim Cương ở tầng sâu!"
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
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock && e.pointerType === "mouse" && !battle) {
      try { canvas.requestPointerLock(); } catch (_) {}
    }
  });
  lookPad.addEventListener("pointermove", (e) => {
    if (!lookDrag.active || e.pointerId !== lookDrag.pid || battle) return;
    st.yaw -= (e.clientX - lookDrag.lx) * 0.0055;
    st.pitch = Math.max(-1.45, Math.min(1.45, st.pitch - (e.clientY - lookDrag.ly) * 0.0055));
    lookDrag.lx = e.clientX; lookDrag.ly = e.clientY;
  });
  const endLook = (e) => { if (e.pointerId === lookDrag.pid) lookDrag.active = false; };
  lookPad.addEventListener("pointerup", endLook);
  lookPad.addEventListener("pointercancel", endLook);

  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas && !modalOpen && !battle) {
      st.yaw -= e.movementX * 0.003;
      st.pitch = Math.max(-1.45, Math.min(1.45, st.pitch - e.movementY * 0.003));
    }
  });
  canvas.addEventListener("mousedown", (e) => {
    if (modalOpen || battle) return;
    if (e.button === 0) mineTargetBlock();
    else if (e.button === 2) placeHotbarBlock();
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  document.getElementById("btnCamMode").onclick = () => {
    st.tppMode = !st.tppMode; playerMesh.visible = st.tppMode;
    showToast(st.tppMode ? "🎥 Góc nhìn thứ 3 (TPP 360°)" : "👁 Góc nhìn thứ nhất (FPP 360°)");
  };
  document.getElementById("btnMine").onclick = mineTargetBlock;
  document.getElementById("btnPlace").onclick = placeHotbarBlock;
  document.getElementById("btnBattleNear").onclick = startNearestBattle;
  document.getElementById("btnJump").onclick = () => { if (st.onGround) { st.vy = 8.4; st.onGround = false; } };
  document.getElementById("btnAudio").onclick = (e) => { SimPcKit.setMuted(!SimPcKit.isMuted()); e.currentTarget.textContent = SimPcKit.isMuted() ? "🔇" : "🔊"; };

  window.addEventListener("keydown", (e) => {
    if (modalOpen || battle || !gameReady) return;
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

  let lastTs = performance.now(), lastRenderTs = 0, lastSnapTs = Date.now(), lastEditFlush = Date.now();

  function moveAndCollide(dt) {
    const ax = input.axis();
    const forwardX = -Math.sin(st.yaw), forwardZ = -Math.cos(st.yaw);
    const rightX = Math.cos(st.yaw), rightZ = -Math.sin(st.yaw);
    const speed = 5.6;
    const moveX = (rightX * ax.x - forwardX * ax.y) * speed;
    const moveZ = (rightZ * ax.x - forwardZ * ax.y) * speed;

    const nx = st.px + moveX * dt;
    if (!isSolid(Math.floor(nx), Math.floor(st.py), Math.floor(st.pz)) &&
        !isSolid(Math.floor(nx), Math.floor(st.py + 1.1), Math.floor(st.pz))) st.px = nx;
    else if (st.onGround && !isSolid(Math.floor(nx), Math.floor(st.py + 1.2), Math.floor(st.pz))) { st.py += 1.05; st.px = nx; }

    const nz = st.pz + moveZ * dt;
    if (!isSolid(Math.floor(st.px), Math.floor(st.py), Math.floor(nz)) &&
        !isSolid(Math.floor(st.px), Math.floor(st.py + 1.1), Math.floor(nz))) st.pz = nz;
    else if (st.onGround && !isSolid(Math.floor(st.px), Math.floor(st.py + 1.2), Math.floor(nz))) { st.py += 1.05; st.pz = nz; }

    st.vy -= 22.0 * dt;
    const ny = st.py + st.vy * dt;
    if (st.vy <= 0 && isSolid(Math.floor(st.px), Math.floor(ny), Math.floor(st.pz))) { st.py = Math.floor(ny) + 1.0; st.vy = 0; st.onGround = true; }
    else if (st.vy > 0 && isSolid(Math.floor(st.px), Math.floor(ny + 1.65), Math.floor(st.pz))) st.vy = 0;
    else { st.py = Math.max(2, Math.min(WORLD_H - 2, ny)); st.onGround = false; }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (lowPerf && now - lastRenderTs < 140) return;
    lastRenderTs = now;
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (canvas.width !== Math.floor(w) || canvas.height !== Math.floor(h)) {
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    clouds.forEach((c) => { c.position.x += dt * 1.1; if (c.position.x > 65) c.position.x = -65; });

    if (gameReady) {
      if (battle) {
        // Frame dramatic Cobblemon 3D Duel Camera showing BOTH creatures on grass!
        const wPos = battle.mob.mesh.position;
        const lPos = battle.leadMesh.position;
        const midX = (wPos.x + lPos.x) * 0.5, midY = (wPos.y + lPos.y) * 0.5 + 1.0, midZ = (wPos.z + lPos.z) * 0.5;
        const perpX = -(wPos.z - lPos.z), perpZ = wPos.x - lPos.x;
        const len = Math.max(0.1, Math.hypot(perpX, perpZ));
        camera.position.set(midX + (perpX / len) * 5.2, midY + 1.6, midZ + (perpZ / len) * 5.2);
        camera.lookAt(midX, midY, midZ);
        targetBox.visible = false;
      } else {
        if (!modalOpen) moveAndCollide(dt);
        ensureChunksAroundPlayer();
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
          camera.rotation.order = "YXZ"; camera.rotation.y = st.yaw; camera.rotation.x = st.pitch;
        }
        const hit = raycastTarget();
        if (hit) { targetBox.visible = true; targetBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5); }
        else targetBox.visible = false;
      }

      wildMobs.forEach((m, i) => {
        if (battle && battle.mob === m) return;
        m.x += m.vx * dt; m.z += m.vz * dt;
        const ground = baseHeightAt(Math.floor(m.x), Math.floor(m.z)) + 1;
        m.mesh.position.set(m.x, ground + Math.abs(Math.sin(now * 0.005 + i)) * 0.14, m.z);
        m.mesh.rotation.y = Math.atan2(m.vx, m.vz);
        if (Math.hypot(m.x - st.px, m.z - st.pz) > 34) { m.vx = -m.vx; m.vz = -m.vz; }
      });

      if (Date.now() - lastEditFlush > 8000 && pendingWorldEdits.length > 0) { lastEditFlush = Date.now(); flushWorldEdits(); }
      if (Date.now() - lastSnapTs > 12000) { lastSnapTs = Date.now(); queueSnapshot(false); syncHud(); }
    }

    renderer.render(scene, camera);
  }

  SimPcKit.cloud.initSessionOverlay({
    gameId: "pokecraft",
    gameTitle: "PokeCraft 3D • Cobblemon",
    onCloudStateLoaded: (data) => { applyCloudState(data); spawnWildMobs(); gameReady = true; updateTutorialBanner(); },
    onPlayOffline: () => {
      const saved = SimPcKit.load("pokecraft", null);
      if (saved) { Object.assign(st, saved); if (Array.isArray(saved.edits)) saved.edits.forEach(([k, v]) => worldOverrides.set(k, v)); }
      else st.py = baseHeightAt(Math.floor(st.px), Math.floor(st.pz)) + 2;
      ensureStarterOffline(); ensureChunksAroundPlayer(); spawnWildMobs(); renderHotbar(); syncHud(); gameReady = true; updateTutorialBanner();
    }
  });

  window.addEventListener("beforeunload", () => { flushWorldEdits(); queueSnapshot(true); });
  requestAnimationFrame(loop);
})();
