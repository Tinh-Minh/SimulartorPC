(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const fx = SimPcKit.createFx();
  const input = SimPcKit.createInput(document.getElementById("touchPad"), document.getElementById("touchKnob"));
  const toastEl = document.getElementById("toastBanner");
  function showToast(m) { SimPcKit.toast(toastEl, m); }

  const PLANETS = {
    earth:  { name: "Trái Đất (Kame)", homeCode: "MAP-001", villageCode: "MAP-002", badge: "#38bdf8", bonusDesc: "+15% Vàng & Choáng Thái Dương" },
    namek:  { name: "Namek Thần Thánh", homeCode: "MAP-003", villageCode: "MAP-003", badge: "#10b981", bonusDesc: "+20% Máu & Trị Thương Hồi HP" },
    saiyan: { name: "Hành Tinh Saiyan", homeCode: "MAP-004", villageCode: "MAP-004", badge: "#f97316", bonusDesc: "+20% SĐ & Biến Khỉ Khổng Lồ" }
  };

  // 18 Maps from NRO-Knowledge-Base-v0.2 + 2-way portals & elevated platforms
  const MAPS = [
    { code: "MAP-001", tierId: 0, name: "Nhà Ông Gohan",          safe: true,  reqSm: 0,        mobHp: 100,       mobAtk: 0,     tnFactor: 1.0,  gold: 15,    sprite: "nro_mocnhan",   mobName: "Mộc Nhân Tập Đánh",  tint: null, deco: "palm", prevCode: null, nextCode: "MAP-002", platforms: [{ x: 520, y: 245, w: 180 }, { x: 960, y: 215, w: 200 }] },
    { code: "MAP-002", tierId: 0, name: "Làng Aru",               safe: true,  reqSm: 0,        mobHp: 120,       mobAtk: 0,     tnFactor: 1.0,  gold: 25,    sprite: "nro_mocnhan",   mobName: "Mộc Nhân",           tint: null, deco: "tree", prevCode: "MAP-001", nextCode: "MAP-005", platforms: [{ x: 480, y: 240, w: 190 }, { x: 1020, y: 220, w: 210 }] },
    { code: "MAP-003", tierId: 0, name: "Làng Mori (Namếc)",      safe: true,  reqSm: 0,        mobHp: 120,       mobAtk: 0,     tnFactor: 1.0,  gold: 25,    sprite: "nro_mocnhan",   mobName: "Mộc Nhân Namếc",     tint: "rgba(16,185,129,0.1)", deco: "tree", prevCode: null, nextCode: "MAP-006", platforms: [{ x: 500, y: 240, w: 180 }] },
    { code: "MAP-004", tierId: 0, name: "Làng Kakarot (Xayda)",   safe: true,  reqSm: 0,        mobHp: 120,       mobAtk: 0,     tnFactor: 1.0,  gold: 25,    sprite: "nro_mocnhan",   mobName: "Mộc Nhân Xayda",     tint: "rgba(249,115,22,0.1)", deco: "palm", prevCode: null, nextCode: "MAP-008", platforms: [{ x: 500, y: 240, w: 180 }] },
    { code: "MAP-005", tierId: 1, name: "Rừng Bamboo",            safe: false, reqSm: 1500,     mobHp: 320,       mobAtk: 8,     tnFactor: 1.2,  gold: 60,    sprite: "nro_khunglong", mobName: "Khủng Long Con",     tint: "rgba(22,101,52,0.18)", deco: "bamboo", prevCode: "MAP-002", nextCode: "MAP-007", platforms: [{ x: 420, y: 235, w: 200 }, { x: 880, y: 205, w: 220 }] },
    { code: "MAP-006", tierId: 1, name: "Thung Lũng Namếc",       safe: false, reqSm: 1500,     mobHp: 360,       mobAtk: 9,     tnFactor: 1.2,  gold: 65,    sprite: "nro_quybay",    mobName: "Quỷ Bay Namếc",      tint: "rgba(5,150,105,0.16)", deco: "tree", prevCode: "MAP-003", nextCode: "MAP-007", platforms: [{ x: 460, y: 230, w: 200 }, { x: 940, y: 200, w: 200 }] },
    { code: "MAP-007", tierId: 1, name: "Đảo Kame (Trung Tâm)",   safe: true,  reqSm: 5000,     mobHp: 0,         mobAtk: 0,     tnFactor: 1.0,  gold: 0,     sprite: "nro_mocnhan",   mobName: "Khu An Toàn",        tint: "rgba(14,165,233,0.15)", deco: "palm", prevCode: "MAP-005", nextCode: "MAP-009", platforms: [{ x: 640, y: 245, w: 240 }] },
    { code: "MAP-008", tierId: 1, name: "Núi Appule",             safe: false, reqSm: 1500,     mobHp: 420,       mobAtk: 11,    tnFactor: 1.25, gold: 70,    sprite: "nro_lonloi",    mobName: "Lợn Lòi",            tint: "rgba(180,83,9,0.16)", deco: "palm", prevCode: "MAP-004", nextCode: "MAP-009", platforms: [{ x: 450, y: 235, w: 190 }, { x: 920, y: 210, w: 200 }] },
    { code: "MAP-009", tierId: 2, name: "Đông Karin",             safe: false, reqSm: 15000,    mobHp: 2800,      mobAtk: 65,    tnFactor: 1.6,  gold: 160,   sprite: "nro_quybay",    mobName: "Quỷ Chim Karin",     tint: "rgba(6,78,59,0.22)", deco: "bamboo", prevCode: "MAP-007", nextCode: "MAP-011", platforms: [{ x: 420, y: 225, w: 220 }, { x: 900, y: 195, w: 220 }] },
    { code: "MAP-010", tierId: 2, name: "Tháp Karin & Thần Điện", safe: true,  reqSm: 50000,    mobHp: 0,         mobAtk: 0,     tnFactor: 1.0,  gold: 0,     sprite: "mob_golem",     mobName: "Thần Điện",          tint: "rgba(56,189,248,0.18)", deco: "tree", prevCode: "MAP-009", nextCode: "MAP-012", platforms: [{ x: 600, y: 220, w: 300 }] },
    { code: "MAP-011", tierId: 2, name: "Rừng Đá (Super Broly)",  safe: false, reqSm: 40000,    mobHp: 9500,      mobAtk: 190,   tnFactor: 2.0,  gold: 340,   sprite: "mob_golem",     mobName: "Giáp Binh Đá",       bossName: "Super Broly",       hasBoss: true, tint: "rgba(71,85,105,0.24)", deco: "tree", prevCode: "MAP-009", nextCode: "MAP-013", platforms: [{ x: 450, y: 235, w: 200 }, { x: 980, y: 210, w: 220 }] },
    { code: "MAP-012", tierId: 3, name: "Hành Tinh Kaio",         safe: true,  reqSm: 150000,   mobHp: 0,         mobAtk: 0,     tnFactor: 1.0,  gold: 0,     sprite: "mob_golem",     mobName: "Thần Giới",          tint: "rgba(139,92,246,0.2)", deco: "tree", prevCode: "MAP-010", nextCode: "MAP-013", platforms: [{ x: 600, y: 230, w: 260 }] },
    { code: "MAP-013", tierId: 3, name: "Thung Lũng Nappa",       safe: false, reqSm: 120000,   mobHp: 48000,     mobAtk: 720,   tnFactor: 2.8,  gold: 750,   sprite: "nro_lonloi",    mobName: "Lính Fide",          bossName: "Kuku / Rambo",      hasBoss: true, tint: "rgba(124,45,18,0.22)", deco: "palm", prevCode: "MAP-011", nextCode: "MAP-014", platforms: [{ x: 480, y: 235, w: 210 }] },
    { code: "MAP-014", tierId: 4, name: "Vực Cấm",                safe: false, reqSm: 450000,   mobHp: 120000,    mobAtk: 1400,  tnFactor: 3.5,  gold: 1400,  sprite: "mob_golem",     mobName: "Tinh Binh Fide",     bossName: "Tiểu Đội Sát Thủ",  hasBoss: true, tint: "rgba(107,33,168,0.24)", deco: "bamboo", prevCode: "MAP-013", nextCode: "MAP-015", platforms: [{ x: 520, y: 220, w: 220 }] },
    { code: "MAP-015", tierId: 4, name: "Thành Phố Vegeta",       safe: false, reqSm: 1500000,  mobHp: 280000,    mobAtk: 2600,  tnFactor: 5.0,  gold: 2800,  sprite: "mob_golem",     mobName: "Vệ Binh Vegeta",     bossName: "Fide Đại Ca",       hasBoss: true, tint: "rgba(67,56,202,0.26)", deco: "palm", prevCode: "MAP-014", nextCode: "MAP-016", platforms: [{ x: 500, y: 235, w: 220 }] },
    { code: "MAP-016", tierId: 5, name: "Hành Tinh Cold",         safe: false, reqSm: 12000000, mobHp: 900000,    mobAtk: 4800,  tnFactor: 7.5,  gold: 5500,  sprite: "mob_golem",     mobName: "Chiến Binh Băng",    tint: "rgba(14,116,144,0.28)", deco: "tree", prevCode: "MAP-015", nextCode: "MAP-018", platforms: [{ x: 520, y: 230, w: 220 }] },
    { code: "MAP-017", tierId: 2, name: "Võ Đài Đại Hội",         safe: true,  reqSm: 50000,    mobHp: 0,         mobAtk: 0,     tnFactor: 1.0,  gold: 0,     sprite: "mob_ape",       mobName: "Đấu Trường",         tint: "rgba(217,119,6,0.18)", deco: "palm", prevCode: "MAP-007", nextCode: null, platforms: [] },
    { code: "MAP-018", tierId: 5, name: "Đấu Trường Vũ Trụ",      safe: false, reqSm: 50000000, mobHp: 3500000,   mobAtk: 9200,  tnFactor: 12.0, gold: 12000, sprite: "boss_cosmic",   mobName: "Chiến Binh Hủy Diệt", bossName: "Thần Hủy Diệt",     hasBoss: true, tint: "rgba(69,10,10,0.42)", deco: "tree", prevCode: "MAP-016", nextCode: null, platforms: [{ x: 560, y: 225, w: 260 }] }
  ];

  const CLASS_SKILLS = {
    earth: [
      { code: "SK-TD-01", name: "Dragon",                reqSm: 0,      cost: 0,      role: "MELEE",    ki: 4,   cd: 0.28, pct1: 100, pct7: 190 },
      { code: "SK-TD-02", name: "Kamejoko",              reqSm: 5000,   cost: 5000,   role: "BEAM",     ki: 22,  cd: 0.75, pct1: 150, pct7: 310 },
      { code: "SK-TD-03", name: "Thái Dương Hạ San",     reqSm: 30000,  cost: 25000,  role: "STUN",     ki: 90,  cd: 10.0, pct1: 0,   pct7: 0   },
      { code: "SK-TD-05", name: "Đấm Kaioken",           reqSm: 50000,  cost: 40000,  role: "KAIOKEN",  ki: 48,  cd: 3.2,  pct1: 220, pct7: 420 },
      { code: "SK-TD-04", name: "Quả Cầu Kênh Khi",      reqSm: 250000, cost: 250000, role: "NUKE",     ki: 180, cd: 14.0, pct1: 420, pct7: 860 },
      { code: "SK-TD-07", name: "Dịch Chuyển Tức Thời",  reqSm: 450000, cost: 350000, role: "TELEPORT", ki: 110, cd: 7.5,  pct1: 260, pct7: 500 },
      { code: "SK-TD-06", name: "Khiên Năng Lượng",      reqSm: 150000, cost: 120000, role: "SHIELD",   ki: 140, cd: 15.0, pct1: 0,   pct7: 0   }
    ],
    namek: [
      { code: "SK-NM-01", name: "Demon",             reqSm: 0,      cost: 0,      role: "MELEE",   ki: 4,   cd: 0.28, pct1: 100, pct7: 185 },
      { code: "SK-NM-02", name: "Masenko",           reqSm: 5000,   cost: 5000,   role: "BEAM",    ki: 20,  cd: 0.65, pct1: 145, pct7: 295 },
      { code: "SK-NM-03", name: "Trị Thương",        reqSm: 25000,  cost: 20000,  role: "HEAL",    ki: 75,  cd: 8.0,  pct1: 25,  pct7: 60  },
      { code: "SK-NM-04", name: "Makankosappo",      reqSm: 200000, cost: 200000, role: "NUKE",    ki: 160, cd: 12.0, pct1: 360, pct7: 760 },
      { code: "SK-NM-05", name: "Đẻ Trứng",          reqSm: 60000,  cost: 45000,  role: "EGG",     ki: 95,  cd: 18.0, pct1: 40,  pct7: 95  },
      { code: "SK-NM-06", name: "Liên Hoàn",         reqSm: 120000, cost: 90000,  role: "BARRAGE", ki: 130, cd: 9.0,  pct1: 280, pct7: 580 },
      { code: "SK-NM-07", name: "Sô Cô La",          reqSm: 300000, cost: 240000, role: "CHOCO",   ki: 120, cd: 13.0, pct1: 90,  pct7: 190 },
      { code: "SK-NM-08", name: "Khiên Năng Lượng",  reqSm: 150000, cost: 120000, role: "SHIELD",  ki: 140, cd: 15.0, pct1: 0,   pct7: 0   },
      { code: "SK-NM-09", name: "Ma Phong Ba",       reqSm: 600000, cost: 480000, role: "MAFUBA",  ki: 220, cd: 17.0, pct1: 450, pct7: 920 }
    ],
    saiyan: [
      { code: "SK-XD-01", name: "Galick",                reqSm: 0,      cost: 0,      role: "MELEE",   ki: 5,   cd: 0.28, pct1: 108, pct7: 205 },
      { code: "SK-XD-02", name: "Antomic",               reqSm: 5000,   cost: 5000,   role: "BEAM",    ki: 24,  cd: 0.72, pct1: 155, pct7: 320 },
      { code: "SK-XD-03", name: "Tái Tạo Năng Lượng",    reqSm: 25000,  cost: 20000,  role: "REGEN",   ki: 60,  cd: 8.5,  pct1: 30,  pct7: 65  },
      { code: "SK-XD-04", name: "Biến Khỉ",              reqSm: 120000, cost: 120000, role: "APE",     ki: 140, cd: 20.0, pct1: 150, pct7: 220 },
      { code: "SK-XD-05", name: "Tự Phát Nổ",            reqSm: 400000, cost: 300000, role: "NUKE",    ki: 200, cd: 18.0, pct1: 500, pct7: 1100 },
      { code: "SK-XD-06", name: "Huýt Sáo",              reqSm: 80000,  cost: 60000,  role: "WHISTLE", ki: 90,  cd: 14.0, pct1: 25,  pct7: 55  },
      { code: "SK-XD-07", name: "Trói",                  reqSm: 200000, cost: 160000, role: "BIND",    ki: 110, cd: 11.0, pct1: 80,  pct7: 180 },
      { code: "SK-XD-08", name: "Khiên Năng Lượng",      reqSm: 150000, cost: 120000, role: "SHIELD",  ki: 140, cd: 15.0, pct1: 0,   pct7: 0   },
      { code: "SK-XD-09", name: "Cađíc Liên Hoàn Chưởng",reqSm: 800000, cost: 650000, role: "BARRAGE", ki: 240, cd: 16.0, pct1: 620, pct7: 1250 }
    ]
  };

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

  const EXT_ITEMS = [
    { code: "IT-QN-01", slot: "quan", name: "Quần Vải Thô",    hp: 220,   ki: 0,     atk: 0, def: 4,   currency: "GOLD", price: 300 },
    { code: "IT-QN-02", slot: "quan", name: "Quần Giáp Chiến", hp: 2400,  ki: 0,     atk: 0, def: 35,  currency: "GOLD", price: 4500 },
    { id: "IT-QN-03", slot: "quan", name: "Quần Thần Linh",  hp: 28000, ki: 0,     atk: 0, def: 180, currency: "GOLD", price: 48000 },
    { code: "IT-GI-01", slot: "giay", name: "Giày Nhựa",       hp: 0,     ki: 180,   atk: 0, def: 3,   currency: "GOLD", price: 300 },
    { code: "IT-GI-02", slot: "giay", name: "Giày Chiến Binh", hp: 0,     ki: 1800,  atk: 0, def: 28,  currency: "GOLD", price: 4200 },
    { code: "IT-GI-03", slot: "giay", name: "Giày Thần Linh",  hp: 0,     ki: 22000, atk: 0, def: 140, currency: "GOLD", price: 44000 },
    { code: "IT-FLY-01",slot: "bay",  name: "Cân Đẩu Vân",     hp: 500,   ki: 500,   atk: 0, def: 0,   currency: "GEM",  price: 15 }
  ];

  const MAIN_QUESTS = [
    { code: "Q-001", title: "Làm quen thế giới",            desc: "Đánh trúng Mộc Nhân / Bia Tập 5 lần",               type: "HIT",     qty: 5,  gold: 500,      gem: 2,   sm: 500,       next: "Q-002" },
    { code: "Q-002", title: "Hái Đậu Thần tại nhà",         desc: "Hái/Ăn Đậu Thần 1 lần [Nút ❤ góc phải]",          type: "BEAN",    qty: 1,  gold: 600,      gem: 2,   sm: 800,       next: "Q-003", unlock: "MAP-005" },
    { code: "Q-003", title: "Săn quái sơ cấp",              desc: "Hạ 10 quái ở Rừng Bamboo / Thung Lũng / Núi Appule",type: "KILL",    qty: 10, gold: 1500,     gem: 3,   sm: 2500,      next: "Q-004" },
    { code: "Q-004", title: "Trang bị hành trang đầu tiên", desc: "Mua 1 món đồ bất kỳ trong [🛒 Shop/Đập]",          type: "BUY",     qty: 1,  gold: 2000,     gem: 5,   sm: 4000,      next: "Q-005", unlock: "MAP-009" },
    { code: "Q-005", title: "Gặp Quy Lão tại Đảo Kame",     desc: "Dịch chuyển tới Đảo Kame (MAP-007)",                type: "VISIT",   target: "MAP-007", qty: 1, gold: 3000, gem: 5, sm: 6000,   next: "Q-006", unlock: "MAP-011" },
    { code: "Q-006", title: "Thử thách Đông Karin",         desc: "Hạ 20 quái bất kỳ để rèn luyện",                    type: "KILL",    qty: 20, gold: 8000,     gem: 8,   sm: 18000,     next: "Q-007", unlock: "MAP-010" },
    { code: "Q-007", title: "Lĩnh ngộ Chiêu thức Chưởng",   desc: "Học/Nâng cấp 1 chiêu thức trong [📘 Chiêu]",        type: "SKILL",   qty: 1,  gold: 10000,    gem: 10,  sm: 25000,     next: "Q-008" },
    { code: "Q-008", title: "Vượt Rừng Đá",                 desc: "Hạ 30 quái bất kỳ",                                 type: "KILL",    qty: 30, gold: 22000,    gem: 12,  sm: 60000,     next: "Q-009", unlock: "MAP-013" },
    { code: "Q-009", title: "Bái kiến Thượng Đế",           desc: "Đến Tháp Karin & Thần Điện (MAP-010)",              type: "VISIT",   target: "MAP-010", qty: 1, gold: 30000, gem: 15, sm: 80000, next: "Q-010", unlock: "MAP-012" },
    { code: "Q-010", title: "Chạm trán Super Broly",        desc: "Hạ 1 Boss (Super Broly ở Rừng Đá hoặc Boss khác)",  type: "BOSS",    qty: 1,  gold: 50000,    gem: 20,  sm: 150000,    next: "Q-011" },
    { code: "Q-011", title: "Tiến quân Thung Lũng Nappa",   desc: "Hạ 50 quái ở Nappa / Vực Cấm",                      type: "KILL",    qty: 50, gold: 80000,    gem: 20,  sm: 250000,    next: "Q-012", unlock: "MAP-014" },
    { code: "Q-012", title: "Hạ Kuku / Mập / Rambo",        desc: "Hạ 3 Boss bất kỳ",                                  type: "BOSS",    qty: 3,  gold: 150000,   gem: 25,  sm: 500000,    next: "Q-013" },
    { code: "Q-013", title: "Đối đầu Tiểu Đội Sát Thủ",     desc: "Hạ 1 Boss ở Vực Cấm hoặc nâng cấp Cây Đậu Thần",    type: "BOSS",    qty: 1,  gold: 350000,   gem: 35,  sm: 1200000,   next: "Q-014", unlock: "MAP-015" },
    { code: "Q-014", title: "Thỉnh giáo Thần Vũ Trụ",       desc: "Đến Hành Tinh Kaio (MAP-012)",                      type: "VISIT",   target: "MAP-012", qty: 1, gold: 400000, gem: 40, sm: 1800000, next: "Q-015" },
    { code: "Q-015", title: "Đánh bại Fide Đại Ca",         desc: "Hạ Boss ở Thành Phố Vegeta (MAP-015)",              type: "BOSS",    qty: 1,  gold: 800000,   gem: 50,  sm: 4500000,   next: "Q-016" },
    { code: "Q-016", title: "Bí mật Thành Phố Vegeta",      desc: "Đạt 3.5M SM & Hạ 1 Boss",                           type: "BOSS",    qty: 1,  gold: 1500000,  gem: 60,  sm: 9000000,   next: "Q-017", unlock: "MAP-016" },
    { code: "Q-017", title: "Chinh phục Hành Tinh Cold",    desc: "Hạ 80 quái bất kỳ",                                 type: "KILL",    qty: 80, gold: 3500000,  gem: 80,  sm: 25000000,  next: "Q-018" },
    { code: "Q-018", title: "Đập Sao Pha Lê đầu tiên",      desc: "Đập lỗ Sao Pha Lê tại Bà Hạt Mít",                  type: "SOCKET",  qty: 1,  gold: 5000000,  gem: 80,  sm: 30000000,  next: "Q-019", unlock: "MAP-018" },
    { code: "Q-019", title: "Thu thập 7 Ngọc Rồng",         desc: "Triệu hồi Rồng Thần 1 lần",                         type: "WISH",    qty: 1,  gold: 10000000, gem: 120, sm: 60000000,  next: "Q-020" },
    { code: "Q-020", title: "Chiến Binh Vũ Trụ Tối Thượng", desc: "Hạ Boss Hủy Diệt tại Đấu Trường Vũ Trụ (MAP-018)",  type: "BOSS",    qty: 1,  gold: 25000000, gem: 200, sm: 150000000, next: "DONE" }
  ];

  const SPRITES = {};
  SimPcKit.preloadImages({
    bg_namek: "assets/bg_namek_env.png",
    hero_idle: "assets/hero_idle.png", hero_run: "assets/hero_run.png",
    hero_blast: "assets/hero_blast.png", hero_fly: "assets/hero_fly.png",
    hero_punch: "assets/hero_punch.png", hero_kick: "assets/hero_kick.png",
    hero_dragon_10f: "assets/hero_dragon_10f.png",
    nro_mocnhan: "assets/nro_mocnhan.png", nro_khunglong: "assets/nro_khunglong.png",
    nro_lonloi: "assets/nro_lonloi.png", nro_quybay: "assets/nro_quybay.png",
    nro_tree: "assets/nro_tree.png", nro_palm: "assets/nro_palm.png",
    nro_bamboo: "assets/nro_bamboo.png", nro_tiles: "assets/nro_tiles.png",
    nro_player_earth: "assets/nro_player_earth.png",
    nro_player_namek: "assets/nro_player_namek.png",
    nro_player_saiyan: "assets/nro_player_saiyan.png",
    mob_dino: "assets/mob_dino.png", mob_ape: "assets/mob_ape.png",
    mob_golem: "assets/mob_golem.png", boss_cosmic: "assets/boss_cosmic.png"
  }).then((imgs) => Object.assign(SPRITES, imgs));

  function makeDefaultChar() {
    return {
      created: false, charName: "Chiến Binh", planet: "earth",
      mapCode: "MAP-002", unlockedMaps: ["MAP-001", "MAP-002", "MAP-003", "MAP-004", "MAP-005", "MAP-006", "MAP-007", "MAP-008"],
      x: 260, y: 330, vx: 0, vy: 0, facing: 1,
      sm: 1500, tn: 800, gold: 600, gem: 25,
      baseHp: 220, baseKi: 180, baseAtk: 24, baseDef: 6, critChance: 10,
      gear: { ao: null, gang: null, rada: null, ct: null },
      extGear: { quan: null, giay: null, bay: null },
      owned: [], extOwned: [], homeChest: [],
      itemSockets: {},
      learnedSkills: {},
      stars: 0, beanTreeLevel: 1, beans: 3, treeBeans: 2, lastBeanAt: Date.now(),
      dragonBalls: [0, 0, 0, 0, 0, 0, 0],
      hasDisciple: false, discipleSm: 2000, discipleAi: "PROTECT", discipleStamina: 100, porataOwned: false, isFused: false,
      x2BuffUntil: 0, apeUntil: 0, shieldUntil: 0, kaiokenUntil: 0, whistleUntil: 0, x2Scrolls: 0, auto: false,
      activeQuestCode: "Q-001", activeQuestProgress: 0, completedQuests: [],
      tutorialStep: 0
    };
  }

  let st = makeDefaultChar();
  let mobs = [], blasts = [], skillAnims = [], drops = [];
  let hp = 220, ki = 180, selectedMob = null, portalCooldownUntil = 0;
  let charging = false, modalOpen = false, gameReady = false, lowPerf = false;
  let pendingKills = 0, pendingBossKills = 0, lastRewardFlushMs = Date.now(), lastSnapQueuedMs = Date.now();
  const cd = { sk1: 0, sk2: 0, sk3: 0, sk4: 0, sk5: 0, sk6: 0, sk7: 0, sk8: 0, sk9: 0 };
  let attackAnimUntil = 0, attackPose = "punch", meleeCombo = 0, dragonAnimStart = 0, heroHiddenUntil = 0, shieldFlashUntil = 0, shieldWasActive = false, namekMinionUntil = 0, namekMinionAtkTimer = 0;
  const WORLD_W = 1600, GROUND_Y = 330, TREE_X = 115, NPC_X = 240;

  function curMapObj() { return MAPS.find((m) => m.code === st.mapCode) || MAPS[1]; }
  function curQuestObj() { return MAIN_QUESTS.find((q) => q.code === st.activeQuestCode) || null; }

  function applyCloudState(data) {
    if (!data || !data.character) return;
    const c = data.character;
    st.created = !!c.created;
    st.charName = c.char_name || "Chiến Binh";
    st.planet = c.planet || "earth";
    st.mapCode = c.current_map_code || MAPS[Math.min(5, Number(c.map_id || 0))].code;
    if (Array.isArray(c.unlocked_maps_json)) st.unlockedMaps = c.unlocked_maps_json;
    st.x = Number(c.x || 260);
    st.y = Math.min(GROUND_Y, Math.max(70, Number(c.y || 330)));
    st.sm = Number(c.sm || 1500); st.tn = Number(c.tn || 0);
    st.gold = Number(c.gold || 0); st.gem = Number(c.gem || 0);
    st.baseHp = Number(c.base_hp || 220); st.baseKi = Number(c.base_ki || 180);
    st.baseAtk = Number(c.base_atk || 24); st.baseDef = Number(c.base_def || 6); st.critChance = Number(c.crit_chance || 10);
    st.stars = Number(c.stars || 0);
    st.beanTreeLevel = Number(c.bean_tree_level || 1);
    st.beans = Number(c.beans || 0); st.treeBeans = Number(c.tree_beans || 0);
    st.hasDisciple = !!c.has_disciple; st.discipleSm = Number(c.disciple_sm || 2000);
    st.discipleAi = c.disciple_ai_mode || "PROTECT";
    st.discipleStamina = Number(c.disciple_stamina ?? 100);
    st.porataOwned = !!c.porata_owned; st.isFused = !!c.is_fused;
    st.auto = !!c.auto_farm;
    st.x2BuffUntil = c.x2_buff_until ? Date.parse(c.x2_buff_until) : 0;
    st.gear = Object.assign({ ao: null, gang: null, rada: null, ct: null }, data.gear || {});
    st.extGear = Object.assign({ quan: null, giay: null, bay: null }, c.ext_gear_json || {});
    st.owned = Array.isArray(data.inventory) ? data.inventory.map((it) => it.item_id) : [];
    st.extOwned = Array.isArray(c.ext_inventory_json) ? c.ext_inventory_json : [];
    st.homeChest = Array.isArray(c.home_chest_json) ? c.home_chest_json : [];
    st.itemSockets = c.item_sockets_json || {};
    st.learnedSkills = c.learned_skills_json || {};
    st.activeQuestCode = c.active_quest_code || "Q-001";
    st.activeQuestProgress = Number(c.active_quest_progress || 0);
    st.completedQuests = Array.isArray(c.completed_quests_json) ? c.completed_quests_json : [];
    if (Array.isArray(data.dragonBalls) && data.dragonBalls.length === 7) st.dragonBalls = data.dragonBalls.map((n) => Number(n || 0));

    const derived = getDerivedStats();
    hp = Math.min(derived.maxHp, hp || derived.maxHp);
    ki = Math.min(derived.maxKi, ki || derived.maxKi);
    updateSkillLabels(); updateTutorialBanner(); syncHud();
  }

  function saveLocalOnly() {
    if (!SimPcKit.cloud.isCloudActive()) SimPcKit.save("dragonsoul", { ...st, lastBeanAt: Date.now() });
  }
  function queueCloudSnapshot(immediate = false) {
    const m = curMapObj();
    if (SimPcKit.cloud.isCloudActive()) {
      SimPcKit.cloud.queueSnapshot({ map_id: m.tierId, x: Math.round(st.x), y: Math.round(st.y), auto_farm: !!st.auto }, immediate);
    } else saveLocalOnly();
  }

  async function flushPendingRewards() {
    if (pendingKills <= 0 && pendingBossKills <= 0) return;
    if (!SimPcKit.cloud.isCloudActive()) { saveLocalOnly(); return; }
    const mk = pendingKills, bk = pendingBossKills;
    pendingKills = 0; pendingBossKills = 0; lastRewardFlushMs = Date.now();
    const res = await SimPcKit.cloud.runRpc("rpc_ds_claim_rewards", {
      p_map_id: curMapObj().tierId, p_mob_kills: mk, p_boss_kills: bk, p_operation_id: SimPcKit.uuid()
    });
    if (res.ok && res.data?.state) applyCloudState(res.data.state);
    else { pendingKills += mk; pendingBossKills += bk; }
  }

  async function runEconomyRpc(fn, args, offlineFn) {
    if (SimPcKit.cloud.isCloudActive()) {
      await flushPendingRewards();
      const res = await SimPcKit.cloud.runRpc(fn, args);
      if (res.ok && res.data) { if (res.data.state) applyCloudState(res.data.state); return res; }
      showToast(res.error || "Thao tác bị từ chối trên Cloud");
      return res;
    }
    const out = offlineFn();
    saveLocalOnly(); syncHud();
    return out;
  }

  function getDerivedStats() {
    let maxHp = st.baseHp, maxKi = st.baseKi, atk = st.baseAtk, def = st.baseDef, mult = 1.0;
    if (st.planet === "namek") maxHp = Math.floor(maxHp * 1.2);
    if (st.planet === "saiyan") atk = Math.floor(atk * 1.2);
    ["ao", "gang", "rada", "ct"].forEach((s) => {
      const it = SHOP_ITEMS.find((x) => x.id === st.gear[s]);
      if (it) { maxHp += it.hp; maxKi += it.ki; atk += it.atk; def += it.def; mult *= it.mult; }
    });
    ["quan", "giay", "bay"].forEach((s) => {
      const it = EXT_ITEMS.find((x) => x.code === st.extGear[s]);
      if (it) { maxHp += it.hp; maxKi += it.ki; atk += it.atk; def += it.def; }
    });
    const starBonus = 1 + st.stars * 0.14;
    const totalSockets = Object.values(st.itemSockets || {}).reduce((a, b) => a + Number(b || 0), 0);
    const socketMult = 1 + totalSockets * 0.05;
    const fusionAtk = (st.hasDisciple && st.isFused) ? Math.floor(st.discipleSm * 0.005) : 0;
    const apeMult = Date.now() < st.apeUntil ? 1.55 : 1.0;
    const whistleMult = Date.now() < st.whistleUntil ? 1.35 : 1.0;
    const isX2 = SimPcKit.cloud.serverNowMs() < st.x2BuffUntil;
    if (isX2) mult *= 2.0;
    if (st.planet === "earth") mult *= 1.15;
    return {
      maxHp: Math.floor(maxHp * starBonus * socketMult * apeMult * whistleMult),
      maxKi: Math.floor(maxKi * starBonus * socketMult),
      atk: Math.floor((atk * starBonus * socketMult + fusionAtk) * apeMult),
      def: Math.floor(def * starBonus),
      crit: Math.min(85, st.critChance + (st.planet === "saiyan" ? 6 : 0) + (Date.now() < st.apeUntil ? 15 : 0)),
      tnsmMult: mult, isX2
    };
  }

  function advanceQuestEvent(type, targetCode = null, amt = 1) {
    const q = curQuestObj();
    if (!q || q.type !== type) return;
    if (q.target && q.target !== targetCode) return;
    st.activeQuestProgress = Math.min(q.qty, st.activeQuestProgress + amt);
    if (st.activeQuestProgress >= q.qty) {
      showToast(`✅ Đã xong điều kiện [${q.title}]! Mở [💬 NV] để nhận thưởng!`);
    }
    syncHud();
  }

  function updateSkillLabels() {
    const list = CLASS_SKILLS[st.planet] || CLASS_SKILLS.earth;
    const btnIds = ["skPunch", "skBlast", "skSpec1", "skSpec2", "skSpec3", "skSpec4", "skSpec5", "skSpec6", "skSpec7"];
    ["sk1Lbl", "sk2Lbl", "sk3Lbl", "sk4Lbl", "sk5Lbl", "sk6Lbl", "sk7Lbl", "sk8Lbl", "sk9Lbl"].forEach((id, idx) => {
      const el = document.getElementById(id);
      const btn = document.getElementById(btnIds[idx]);
      if (btn) btn.style.display = list[idx] ? "flex" : "none";
      if (el && list[idx]) {
        const short = list[idx].name
          .replace("Đấm ", "")
          .replace("Thái Dương Hạ San", "Thái")
          .replace("Quả Cầu Kênh Khi", "KênhKhi")
          .replace("Dịch Chuyển Tức Thời", "DịchCh")
          .replace("Khiên Năng Lượng", "Khiên")
          .replace("Tái Tạo Năng Lượng", "TáiTạo")
          .replace("Cađíc Liên Hoàn Chưởng", "Cađíc")
          .replace("Trị Thương", "TrịThg")
          .replace("Makankosappo", "Makanko")
          .replace("Đẻ Trứng", "ĐẻTrứng")
          .replace("Liên Hoàn", "LiênHoàn")
          .replace("Sô Cô La", "SôCôLa")
          .replace("Ma Phong Ba", "MaPhong");
        el.textContent = short.split(" ")[0];
      }
    });
  }

  function updateTutorialBanner() {
    const el = document.getElementById("tutorialBar");
    const q = curQuestObj();
    if (!st.created || !q || st.tutorialStep >= 5) { el.style.display = "none"; return; }
    el.style.display = "block";
    el.innerHTML = `<b>${q.code}:</b> ${q.desc} (${st.activeQuestProgress}/${q.qty}) <button id="btnSkipTut" class="btn" style="padding:1px 5px;margin-left:4px">Ẩn</button>`;
    el.querySelector("#btnSkipTut").onclick = () => { st.tutorialStep = 5; updateTutorialBanner(); };
  }

  function syncHud() {
    const d = getDerivedStats();
    const m = curMapObj(), q = curQuestObj();
    document.getElementById("hudTitle").textContent = `${st.charName}${st.isFused ? "⚡HợpThể" : ""} • ${st.stars}★`;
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
    document.getElementById("mapBadge").textContent = m.name.split("(")[0].trim();
    document.getElementById("questDot").textContent = q ? `${q.code} (${st.activeQuestProgress}/${q.qty})` : "Xong";
    document.getElementById("discipleHud").textContent = st.hasDisciple ? `🤝 Đệ(${st.discipleAi[0]}): ${SimPcKit.fmtNum(st.discipleSm)}` : "";
    const autoBtn = document.getElementById("btnAuto");
    autoBtn.textContent = st.auto ? "🤖 AUTO: BẬT" : "🤖 AUTO [Q]";
    autoBtn.classList.toggle("active", st.auto);
    document.getElementById("dbRow").innerHTML = st.dragonBalls.map((c, idx) => `<span class="db-dot ${c > 0 ? "owned" : ""}">${c > 0 ? (idx + 1) : ""}</span>`).join("");
    const btnIds = ["skPunch", "skBlast", "skSpec1", "skSpec2", "skSpec3", "skSpec4", "skSpec5", "skSpec6", "skSpec7"];
    for (let i = 0; i < 9; i++) {
      const rem = cd[`sk${i + 1}`] || 0;
      const mask = document.getElementById(`cd${i + 1}`);
      const btn = document.getElementById(btnIds[i]);
      if (mask) {
        if (rem > 0.05) { mask.style.display = "flex"; mask.textContent = `${rem >= 10 ? Math.ceil(rem) : rem.toFixed(1)}s`; }
        else { mask.style.display = "none"; }
      }
      if (btn) btn.classList.toggle("on-cd", rem > 0.05);
    }
  }

  function spawnMobs() {
    mobs = [];
    const m = curMapObj();
    if (m.mobHp <= 0) return;
    const count = m.safe ? 2 : 4;
    for (let i = 0; i < count; i++) mobs.push(makeMob(m, 440 + i * 260, false));
    if (m.hasBoss) mobs.push(makeMob(m, 1260, true));
  }

  function makeMob(m, x, isBoss) {
    const mult = isBoss ? 8 : 1;
    return {
      x, y: GROUND_Y, homeX: x,
      hp: m.mobHp * mult, maxHp: m.mobHp * mult,
      atk: m.mobAtk * (isBoss ? 2.4 : 1),
      tnFactor: m.tnFactor * (isBoss ? 2.5 : 1),
      gold: m.gold * (isBoss ? 14 : 1),
      spriteKey: isBoss ? "boss_cosmic" : m.sprite,
      isBoss, stunUntil: 0,
      name: isBoss ? `👑 ${m.bossName}` : m.mobName,
      hitFlash: 0, atkTimer: 0.6 + Math.random(), respawn: 0, facing: -1
    };
  }

  function switchMap(mapCode, spawnX = 200) {
    const target = MAPS.find((x) => x.code === mapCode);
    if (!target) return;
    if (st.sm < target.reqSm) { showToast(`Cần ${SimPcKit.fmtNum(target.reqSm)} SM để vào ${target.name}!`); return; }
    flushPendingRewards();
    st.mapCode = mapCode; st.x = spawnX; st.y = GROUND_Y;
    blasts = []; drops = []; selectedMob = null;
    portalCooldownUntil = performance.now() + 1400;
    advanceQuestEvent("VISIT", mapCode, 1);
    spawnMobs();
    queueCloudSnapshot(true);
    syncHud();
    showToast(`Đã dịch chuyển tới ${target.name}`);
  }

  // Per-Hit TNSM Formula from core-formulas.md!
  function dealDamage(mob, dmg, isCrit, byDisciple = false) {
    if (mob.respawn > 0) return;
    const d = getDerivedStats();
    const actual = Math.max(1, Math.min(mob.hp, dmg));
    mob.hp -= actual;
    mob.hitFlash = 0.16;

    // TNSM ngay mỗi đòn đánh!
    const gapFactor = st.sm <= mob.maxHp * 25 ? 1.0 : st.sm <= mob.maxHp * 120 ? 0.55 : 0.18;
    const hitTn = Math.max(1, Math.round(actual * mob.tnFactor * gapFactor * d.tnsmMult * (byDisciple ? 0.5 : 1)));
    st.sm += hitTn; st.tn += hitTn;
    if (byDisciple) st.discipleSm += hitTn * 2;
    advanceQuestEvent("HIT", null, 1);

    fx.floatText(mob.x, mob.y - (mob.isBoss ? 84 : 56), (isCrit ? "💥 " : "-") + SimPcKit.fmtNum(actual), isCrit ? "#facc15" : "#ffffff", isCrit ? 15 : 12);
    fx.floatText(st.x, st.y - 84, `+${SimPcKit.fmtNum(hitTn)} TN`, "#38bdf8", 11);
    fx.burst(mob.x, mob.y - 30, isCrit ? "#facc15" : "#38bdf8", isCrit ? 12 : 6, 130, 3);
    if (mob.hp <= 0) onMobKilled(mob);
  }

  function onMobKilled(mob) {
    const gainGold = mob.gold + (st.planet === "earth" ? Math.ceil(mob.gold * 0.15) : 0);
    if (mob.isBoss) { pendingBossKills++; advanceQuestEvent("BOSS", null, 1); }
    else { pendingKills++; advanceQuestEvent("KILL", null, 1); }

    drops.push({ type: "gold", amount: gainGold, x: mob.x + (Math.random() * 24 - 12), y: mob.y, vy: -140, life: 22 });
    if (Math.random() < (mob.isBoss ? 0.85 : 0.14)) {
      drops.push({ type: "bean", amount: 1, x: mob.x + 18, y: mob.y, vy: -160, life: 22 });
    }
    const tier = curMapObj().tierId;
    if (Math.random() < (mob.isBoss ? 0.92 : 0.05 + tier * 0.015)) {
      const starIdx = Math.min(6, Math.floor(Math.random() * (mob.isBoss ? 7 : Math.min(7, tier + 2))));
      drops.push({ type: "db", starIdx, x: mob.x - 16, y: mob.y, vy: -175, life: 28 });
    }
    if (mob === selectedMob) selectedMob = null;
    SimPcKit.sfx.coin();
    mob.respawn = mob.isBoss ? 7.0 : 2.3;
    if (Date.now() - lastRewardFlushMs >= 30000) flushPendingRewards();
    syncHud();
  }

  function getSkillPowerPct(sk) {
    const lv = Math.max(1, Number(st.learnedSkills[sk.code] || 1));
    return sk.pct1 + ((sk.pct7 - sk.pct1) * (lv - 1)) / 6;
  }

  function triggerClassSkill(slotIdx) {
    if (modalOpen || !st.created) return;
    const list = CLASS_SKILLS[st.planet] || CLASS_SKILLS.earth;
    const sk = list[slotIdx];
    if (!sk) return;
    if (slotIdx > 0 && !st.learnedSkills[sk.code] && st.sm < sk.reqSm) {
      showToast(`Cần ${SimPcKit.fmtNum(sk.reqSm)} SM & học ở [📘 Chiêu]!`); return;
    }
    const cdKey = `sk${slotIdx + 1}`;
    if (cd[cdKey] > 0) return;
    const d = getDerivedStats();
    if (ki < sk.ki) { showToast("Không đủ KI! Bấm [R / Tụ KI]."); return; }

    ki -= sk.ki;
    cd[cdKey] = sk.cd;

    const planetColors = st.planet === "namek"
      ? { main: "#34d399", glow: "#10b981", core: "#ecfdf5" }
      : st.planet === "saiyan"
        ? { main: "#f43f5e", glow: "#a855f7", core: "#fff1f2" }
        : { main: "#fbbf24", glow: "#f97316", core: "#fefce8" };

    if (sk.role === "MELEE") {
      const tgt = (selectedMob && selectedMob.respawn <= 0) ? selectedMob : mobs.filter((m) => m.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
      if (tgt && Math.abs(tgt.x - st.x) > 76 && Math.abs(tgt.x - st.x) < 260) {
        st.facing = Math.sign(tgt.x - st.x) || st.facing;
        st.x = Math.max(28, Math.min(WORLD_W - 28, tgt.x - st.facing * 54));
        st.y = tgt.y;
      } else if (tgt) {
        st.facing = Math.sign(tgt.x - st.x) || st.facing;
      }
      meleeCombo = (meleeCombo + 1) % 3;
      const useDragonSheet = st.planet === "earth" && SPRITES.hero_dragon_10f && SPRITES.hero_dragon_10f.complete && SPRITES.hero_dragon_10f.naturalWidth > 0 && meleeCombo !== 2;
      const isKick = meleeCombo === 2;
      attackPose = useDragonSheet ? "dragon10" : isKick ? "kick" : "punch";
      if (useDragonSheet) dragonAnimStart = performance.now();
      attackAnimUntil = performance.now() + (useDragonSheet ? 340 : 260);
      st.x = Math.max(28, Math.min(WORLD_W - 28, st.x + st.facing * (isKick ? 12 : 7)));

      const hitX = st.x + st.facing * 52;
      const hitY = st.y - 34;
      skillAnims.push({
        type: "melee_slash", x: hitX, y: hitY, facing: st.facing,
        isKick, color: planetColors.main, glow: planetColors.glow,
        t: 0, dur: 0.26
      });

      let hitAny = false;
      for (const m of mobs) {
        if (m.respawn > 0) continue;
        if (Math.abs(m.x - st.x) < 118 && Math.abs(m.y - st.y) < 96) {
          const crit = Math.random() * 100 < d.crit;
          dealDamage(m, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2 : 1)), crit);
          skillAnims.push({
            type: "impact_ring", x: m.x, y: m.y - 30,
            color: crit ? "#fef08a" : planetColors.main, t: 0, dur: 0.26, maxR: crit ? 46 : 32
          });
          hitAny = true;
        }
      }
      if (hitAny && isKick) fx.shake(4, 0.12);
      SimPcKit.sfx.hit();
    } else if (sk.role === "REGEN") {
      attackPose = "idle";
      attackAnimUntil = performance.now() + 500;
      const pct = getSkillPowerPct(sk) / 100;
      hp = Math.min(d.maxHp, hp + Math.floor(d.maxHp * pct));
      ki = Math.min(d.maxKi, ki + Math.floor(d.maxKi * pct));
      skillAnims.push({ type: "heal_pillar", x: st.x, y: st.y, t: 0, dur: 0.78 });
      fx.floatText(st.x, st.y - 84, `+${Math.round(pct * 100)}% HP/KI`, "#4ade80", 12);
      SimPcKit.sfx.heal();
      showToast("💚 Tái Tạo Năng Lượng!");
    } else if (sk.role === "WHISTLE") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 420;
      st.whistleUntil = Date.now() + 20000;
      const dNew = getDerivedStats();
      hp = Math.min(dNew.maxHp, Math.floor(hp * 1.35));
      skillAnims.push({ type: "whistle_wave", x: st.x, y: st.y - 38, t: 0, dur: 0.65 });
      fx.floatText(st.x, st.y - 86, "+35% MAX HP!", "#fde047", 13);
      SimPcKit.sfx.heal();
      showToast("📣 Huýt Sáo! +35% Max HP cho bản thân & Đệ!");
    } else if (sk.role === "BIND") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 480;
      const tgt = (selectedMob && selectedMob.respawn <= 0) ? selectedMob : mobs.filter((m) => m.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
      if (tgt) {
        st.facing = Math.sign(tgt.x - st.x) || st.facing;
        tgt.stunUntil = Date.now() + 4000;
        tgt.boundUntil = Date.now() + 4000;
        const dmg = Math.floor(d.atk * (getSkillPowerPct(sk) / 100));
        dealDamage(tgt, dmg, false);
        skillAnims.push({ type: "bind_rings", x: st.x + st.facing * 24, y: st.y - 34, tx: tgt.x, ty: tgt.y - 30, t: 0, dur: 0.72 });
        fx.floatText(tgt.x, tgt.y - 84, "TRÓI 4s!", "#c084fc", 12);
      } else {
        showToast("Không có mục tiêu để Trói!");
      }
      SimPcKit.sfx.beam();
    } else if (sk.role === "BARRAGE") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 650;
      skillAnims.push({ type: "cadic_barrage", x: st.x + st.facing * 32, y: st.y - 36, facing: st.facing, t: 0, dur: 0.75 });
      for (let k = 0; k < 5; k++) {
        blasts.push({
          kind: "antomic", x: st.x + st.facing * 34, y: st.y - 46 + k * 6, vx: st.facing * (540 + k * 45),
          dmg: Math.floor((d.atk * (getSkillPowerPct(sk) / 100)) / 5),
          r: k === 4 ? 26 : 12, color: "#fde047", glow: "#f97316", life: 1.4, trail: [], delay: k * 0.08
        });
      }
      fx.shake(9, 0.35);
      SimPcKit.sfx.beam();
      showToast("💥 Cađíc Liên Hoàn Chưởng!");
    } else if (sk.role === "KAIOKEN") {
      attackPose = "punch";
      attackAnimUntil = performance.now() + 420;
      st.kaiokenUntil = Date.now() + 2600;
      const startX = st.x;
      st.x = Math.max(28, Math.min(WORLD_W - 28, st.x + st.facing * 42));
      skillAnims.push({
        type: "kaioken_punch", x: startX, endX: st.x, y: st.y - 34,
        facing: st.facing, t: 0, dur: 0.56
      });
      for (const m of mobs) {
        if (m.respawn > 0) continue;
        if (Math.abs(m.x - st.x) < 140 && Math.abs(m.y - st.y) < 96) {
          const crit = Math.random() * 100 < Math.min(95, d.crit + 20);
          dealDamage(m, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2 : 1)), crit);
          skillAnims.push({ type: "impact_ring", x: m.x, y: m.y - 32, color: "#ef4444", t: 0, dur: 0.36, maxR: 58 });
        }
      }
      fx.shake(7, 0.22);
      SimPcKit.sfx.hit();
      showToast("🔥 Đấm Kaioken!");
    } else if (sk.role === "TELEPORT") {
      const target = mobs.filter((m) => m.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
      const fromX = st.x, fromY = st.y - 34;
      const toX = target ? Math.max(36, Math.min(WORLD_W - 36, target.x - (target.facing || 1) * 56)) : Math.max(36, Math.min(WORLD_W - 36, st.x + st.facing * 180));
      const toY = target ? target.y : st.y;
      heroHiddenUntil = performance.now() + 240;
      attackPose = "kick";
      attackAnimUntil = performance.now() + 540;
      st.x = toX; st.y = toY;
      if (target) st.facing = Math.sign(target.x - st.x) || 1;
      skillAnims.push({
        type: "teleport_strike", fromX, fromY, toX: st.x, toY: st.y - 34, facing: st.facing, t: 0, dur: 0.62
      });
      if (target) {
        const crit = Math.random() * 100 < Math.min(95, d.crit + 25);
        dealDamage(target, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2 : 1)), crit);
        target.stunUntil = Date.now() + 2000;
        fx.floatText(target.x, target.y - 84, "CHOÁNG 2s!", "#38bdf8", 11);
      }
      fx.shake(6, 0.18);
      SimPcKit.sfx.hit();
    } else if (sk.role === "SHIELD") {
      const lv = st.learnedSkills[sk.code] || 1;
      st.shieldUntil = Date.now() + 5000 + lv * 600;
      shieldWasActive = true;
      skillAnims.push({ type: "shield_activate", x: st.x, y: st.y - 34, t: 0, dur: 0.45 });
      SimPcKit.sfx.heal();
      showToast(`🛡 Khiên Năng Lượng (${((5000 + lv * 600) / 1000).toFixed(1)}s)!`);
    } else if (sk.role === "EGG") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 450;
      namekMinionUntil = Date.now() + 25000;
      skillAnims.push({ type: "egg_hatch", x: st.x + st.facing * 44, y: st.y, t: 0, dur: 0.72 });
      SimPcKit.sfx.heal();
      showToast("🥚 Đẻ Trứng! Lính Namếc hỗ trợ chiến đấu 25s!");
    } else if (sk.role === "CHOCO") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 460;
      const tgt = (selectedMob && selectedMob.respawn <= 0) ? selectedMob : mobs.filter((m) => m.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
      if (tgt) {
        st.facing = Math.sign(tgt.x - st.x) || st.facing;
        tgt.chocoUntil = Date.now() + 5000;
        tgt.stunUntil = Date.now() + 5000;
        dealDamage(tgt, Math.floor(d.atk * (getSkillPowerPct(sk) / 100)), false);
        skillAnims.push({ type: "choco_ray", x: st.x + st.facing * 26, y: st.y - 34, tx: tgt.x, ty: tgt.y - 30, t: 0, dur: 0.55 });
        fx.floatText(tgt.x, tgt.y - 84, "🍫 SÔ CÔ LA 5s!", "#f472b6", 12);
      }
      SimPcKit.sfx.beam();
    } else if (sk.role === "MAFUBA") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 620;
      const tgt = (selectedMob && selectedMob.respawn <= 0) ? selectedMob : mobs.filter((m) => m.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
      if (tgt) {
        st.facing = Math.sign(tgt.x - st.x) || st.facing;
        tgt.mafubaUntil = Date.now() + 6000;
        tgt.stunUntil = Date.now() + 6000;
        const crit = Math.random() * 100 < d.crit;
        dealDamage(tgt, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2 : 1)), crit);
        skillAnims.push({ type: "mafuba_vortex", x: st.x + st.facing * 32, y: st.y, tx: tgt.x, ty: tgt.y, t: 0, dur: 0.85 });
        fx.floatText(tgt.x, tgt.y - 86, "🌀 PHONG ẤN 6s!", "#4ade80", 12);
      }
      fx.shake(8, 0.3);
      SimPcKit.sfx.beam();
    } else if (sk.role === "BEAM") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 560;
      const beamKind = sk.code === "SK-NM-02" ? "beam_masenko" : sk.code === "SK-XD-02" ? "antomic" : "beam_kame";
      if (beamKind === "antomic") {
        blasts.push({
          kind: "antomic", x: st.x + st.facing * 36, y: st.y - 36, vx: st.facing * 640,
          dmg: Math.floor(d.atk * (getSkillPowerPct(sk) / 100)),
          r: 16, color: "#f43f5e", glow: "#c084fc", life: 1.35, trail: []
        });
      } else {
        const beamLen = 380;
        skillAnims.push({
          type: beamKind, x: st.x + st.facing * 34, y: st.y - 36,
          facing: st.facing, len: beamLen, t: 0, dur: 0.68
        });
        for (const m of mobs) {
          if (m.respawn > 0) continue;
          const dx = (m.x - st.x) * st.facing;
          if (dx >= -20 && dx <= beamLen + 36 && Math.abs((m.y - 32) - (st.y - 36)) < 68) {
            const crit = Math.random() * 100 < d.crit;
            dealDamage(m, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2.0 : 1)), crit);
            skillAnims.push({
              type: "impact_ring", x: m.x, y: m.y - 32,
              color: beamKind === "beam_masenko" ? "#fde047" : "#38bdf8", t: 0, dur: 0.36, maxR: 52
            });
          }
        }
      }
      SimPcKit.sfx.beam();
    } else if (sk.role === "NUKE") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 620;
      if (sk.code === "SK-NM-04") {
        const beamLen = 460;
        skillAnims.push({
          type: "beam_makanko", x: st.x + st.facing * 34, y: st.y - 38,
          facing: st.facing, len: beamLen, t: 0, dur: 0.48
        });
        for (const m of mobs) {
          if (m.respawn > 0) continue;
          const dx = (m.x - st.x) * st.facing;
          if (dx >= -20 && dx <= beamLen + 42 && Math.abs((m.y - 32) - (st.y - 38)) < 74) {
            const crit = Math.random() * 100 < d.crit;
            dealDamage(m, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2.0 : 1)), crit);
            skillAnims.push({ type: "impact_ring", x: m.x, y: m.y - 32, color: "#e879f9", t: 0, dur: 0.4, maxR: 60 });
          }
        }
        fx.shake(7, 0.25);
      } else if (sk.code === "SK-XD-05") {
        skillAnims.push({ type: "self_destruct", x: st.x, y: st.y - 34, t: 0, dur: 0.65, maxR: 250 });
        for (const m of mobs) {
          if (m.respawn > 0) continue;
          if (Math.hypot(m.x - st.x, m.y - st.y) <= 250) {
            const crit = Math.random() * 100 < d.crit;
            dealDamage(m, Math.floor(d.atk * (getSkillPowerPct(sk) / 100) * (crit ? 2.0 : 1)), crit);
          }
        }
        fx.shake(12, 0.4);
      } else {
        skillAnims.push({ type: "spirit_charge", x: st.x, y: st.y - 34, facing: st.facing, t: 0, dur: 0.42 });
        blasts.push({
          kind: "spirit_bomb", x: st.x + st.facing * 24, y: st.y - 84, vx: st.facing * 430, vy: 34,
          dmg: Math.floor(d.atk * (getSkillPowerPct(sk) / 100)),
          r: 36, color: "#38bdf8", glow: "#a5f3fc", life: 1.7, trail: [], delay: 0.34
        });
        fx.shake(6, 0.25);
      }
      SimPcKit.sfx.beam();
    } else if (sk.role === "STUN") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 480;
      skillAnims.push({ type: "solar_flare", x: st.x, y: st.y - 38, t: 0, dur: 0.68 });
      for (const m of mobs) if (m.respawn <= 0 && Math.abs(m.x - st.x) < 280) m.stunUntil = Date.now() + 3800;
      fx.burst(st.x, st.y - 36, "#fef08a", 24, 220, 4);
      showToast("☀ Thái Dương Hạ San! Làm choáng toàn bộ quái!");
    } else if (sk.role === "HEAL") {
      attackPose = "idle";
      attackAnimUntil = performance.now() + 260;
      skillAnims.push({ type: "heal_pillar", x: st.x, y: st.y, t: 0, dur: 0.7 });
      hp = Math.min(d.maxHp, hp + Math.floor(d.maxHp * 0.45));
      fx.burst(st.x, st.y - 30, "#4ade80", 18, 130, 4);
      SimPcKit.sfx.heal();
      showToast("💚 Trị Thương hồi 45% HP!");
    } else if (sk.role === "APE") {
      attackPose = "blast";
      attackAnimUntil = performance.now() + 450;
      skillAnims.push({ type: "ape_transform", x: st.x, y: st.y - 40, t: 0, dur: 0.8 });
      st.apeUntil = Date.now() + 35000;
      hp = Math.floor(hp * 1.5);
      fx.shake(10, 0.35);
      showToast("🦍 Biến Khỉ Khổng Lồ! +55% Sức Đánh & Máu!");
    }
    syncHud();
  }

  async function useBean() {
    if (st.beans <= 0 && st.treeBeans <= 0) { showToast("Chưa có Đậu Thần trên cây!"); return; }
    const res = await runEconomyRpc("rpc_ds_harvest_and_eat_bean", { p_action: "EAT" }, () => {
      if (st.beans <= 0 && st.treeBeans > 0) { st.beans += st.treeBeans; st.treeBeans = 0; }
      if (st.beans <= 0) return { ok: false }; st.beans--; return { ok: true };
    });
    if (res.ok) {
      const d = getDerivedStats();
      const healPct = Math.min(1.0, 0.35 + st.beanTreeLevel * 0.08);
      hp = Math.min(d.maxHp, hp + Math.floor(d.maxHp * healPct));
      ki = Math.min(d.maxKi, ki + Math.floor(d.maxKi * healPct));
      if (res.data && typeof res.data.beans === "number") { st.beans = res.data.beans; st.treeBeans = res.data.tree_beans; }
      advanceQuestEvent("BEAN", null, 1);
      fx.burst(st.x, st.y - 26, "#4ade80", 16, 130, 4);
      SimPcKit.sfx.heal();
      showToast(`💚 Ăn Đậu Thần (Cây Lv.${st.beanTreeLevel})! Hồi ${Math.round(healPct * 100)}% HP & KI!`);
      syncHud();
    }
  }

  // --- Modals ---
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  function openModal(t, html) { modalOpen = true; modalTitle.textContent = t; modalBody.innerHTML = html; modalBackdrop.classList.add("open"); }
  function closeModal() { modalOpen = false; modalBackdrop.classList.remove("open"); }
  document.getElementById("btnModalClose").onclick = () => { if (!st.created) showToast("Hãy tạo nhân vật trước!"); else closeModal(); };

  function openCharacterCreatorModal() {
    let selectedPlanet = st.planet || "earth";
    openModal("Tạo Chiến Binh Mới • Ngọc Rồng v0.2", `
      <input id="dsCharName" class="auth-input" value="Chiến Binh" maxlength="18" />
      <div class="grid-3" style="margin-bottom:10px">${Object.entries(PLANETS).map(([k, p]) => `
        <div class="item-card ds-planet-card" data-planet="${k}" style="cursor:pointer;border-color:${k === selectedPlanet ? p.badge : "#1e293b"}">
          <b style="color:${p.badge}">${p.name}</b><div style="font-size:10px;color:#94a3b8;margin-top:3px">${p.bonusDesc}</div>
        </div>`).join("")}</div>
      <button id="btnConfirmCreateChar" class="btn btn-green" style="width:100%;padding:9px">🚀 Khởi hành</button>
    `);
    modalBody.querySelectorAll(".ds-planet-card").forEach((c) => {
      c.onclick = () => {
        selectedPlanet = c.dataset.planet;
        modalBody.querySelectorAll(".ds-planet-card").forEach((x) => { x.style.borderColor = x.dataset.planet === selectedPlanet ? PLANETS[x.dataset.planet].badge : "#1e293b"; });
      };
    });
    modalBody.querySelector("#btnConfirmCreateChar").onclick = async () => {
      const charName = (modalBody.querySelector("#dsCharName").value || "Chiến Binh").trim();
      const res = await runEconomyRpc("rpc_ds_create_character", { p_planet: selectedPlanet, p_char_name: charName }, () => {
        st.created = true; st.planet = selectedPlanet; st.charName = charName; st.mapCode = PLANETS[selectedPlanet].homeCode; return { ok: true };
      });
      if (res.ok) { st.created = true; const d = getDerivedStats(); hp = d.maxHp; ki = d.maxKi; closeModal(); updateSkillLabels(); spawnMobs(); updateTutorialBanner(); syncHud(); }
    };
  }

  document.getElementById("btnMap").onclick = () => {
    openModal("Bản Đồ Vũ Trụ (18 Khu Vực NRO v0.2)", `<div class="grid-3">${MAPS.map((m) => {
      const locked = st.sm < m.reqSm;
      return `<div class="item-card" style="border-color:${m.code === st.mapCode ? "#38bdf8" : "#1e293b"}"><div style="font-weight:700;font-size:10.5px;color:${locked ? "#64748b" : "#f8fafc"}">${m.name}</div><div style="font-size:9.5px;color:#94a3b8">${m.mobName}</div><button data-map="${m.code}" class="btn ${m.code === st.mapCode ? "btn-blue" : locked ? "" : "btn-green"}" style="width:100%;margin-top:4px">${m.code === st.mapCode ? "Đang ở" : locked ? `${SimPcKit.fmtNum(m.reqSm)} SM` : "Tới"}</button></div>`;
    }).join("")}</div>`);
    modalBody.querySelectorAll("[data-map]").forEach((b) => { b.onclick = () => { closeModal(); switchMap(b.dataset.map); }; });
  };

  function openCharModal() {
    const d = getDerivedStats(), starCost = 600 + st.stars * 900;
    const treeCost = st.beanTreeLevel < 10 ? [0, 5000, 15000, 45000, 120000, 350000, 900000, 2500000, 7000000, 18000000][st.beanTreeLevel] : 0;
    openModal(`Chỉ Số & Cây Đậu Thần (${st.charName})`, `
      <div class="item-card" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
        <div><b>HP:</b> ${SimPcKit.fmtNum(d.maxHp)} | <b>KI:</b> ${SimPcKit.fmtNum(d.maxKi)} | <b>SĐ:</b> ${SimPcKit.fmtNum(d.atk)} | <b>TN:</b> <b style="color:#38bdf8">${SimPcKit.fmtNum(st.tn)}</b></div>
        <div style="display:flex;gap:5px">
          <button id="btnDsStarUp" class="btn btn-amber">★ ${st.stars}★→${st.stars + 1}★ (${SimPcKit.fmtNum(starCost)}V)</button>
          <button id="btnBeanTreeUp" class="btn btn-green" ${treeCost === 0 ? "disabled" : ""}>🌱 Cây Đậu Lv.${st.beanTreeLevel} ${treeCost ? `(${SimPcKit.fmtNum(treeCost)}V)` : "(MAX)"}</button>
        </div>
      </div>
      <div class="grid-2">${[
        { k: "hp", n: "+40 HP Gốc", c: Math.floor(st.baseHp * 1.2) }, { k: "ki", n: "+35 KI Gốc", c: Math.floor(st.baseKi * 1.2) },
        { k: "atk", n: "+5 Sức Đánh", c: Math.floor(st.baseAtk * 18) }, { k: "def", n: "+3 Giáp", c: Math.floor(500 + st.baseDef * 90) },
        { k: "crit", n: "+1% Chí mạng", c: Math.floor(1500 + st.critChance * 900) }
      ].map((r) => `<div class="item-card"><b>${r.n}</b> (~${SimPcKit.fmtNum(r.c)} TN)<div style="display:flex;gap:4px;margin-top:4px"><button data-stat="${r.k}" data-cnt="1" class="btn btn-blue" style="flex:1">+1</button><button data-stat="${r.k}" data-cnt="10" class="btn btn-green" style="flex:1">+10</button></div></div>`).join("")}</div>
    `);
    modalBody.querySelectorAll("[data-stat]").forEach((btn) => {
      btn.onclick = async () => {
        const stat = btn.dataset.stat, cnt = Number(btn.dataset.cnt);
        const res = await runEconomyRpc("rpc_ds_spend_tn", { p_stat: stat, p_count: cnt, p_operation_id: SimPcKit.uuid() }, () => {
          for (let i = 0; i < cnt; i++) {
            const cost = stat === "hp" ? Math.floor(st.baseHp * 1.2) : stat === "ki" ? Math.floor(st.baseKi * 1.2) : stat === "atk" ? Math.floor(st.baseAtk * 18) : stat === "def" ? Math.floor(500 + st.baseDef * 90) : Math.floor(1500 + st.critChance * 900);
            if (st.tn < cost || (stat === "crit" && st.critChance >= 65)) break;
            st.tn -= cost; if (stat === "hp") st.baseHp += 40; else if (stat === "ki") st.baseKi += 35; else if (stat === "atk") st.baseAtk += 5; else if (stat === "def") st.baseDef += 3; else st.critChance++;
          }
          return { ok: true };
        });
        if (res.ok) { SimPcKit.sfx.coin(); openCharModal(); }
      };
    });
    modalBody.querySelector("#btnDsStarUp").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_upgrade_star", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.gold < starCost || st.stars >= 7) return { ok: false }; st.gold -= starCost;
        if (Math.random() * 100 < Math.max(25, 92 - st.stars * 10)) st.stars++;
        return { ok: true };
      });
      if (res.ok) openCharModal();
    };
    modalBody.querySelector("#btnBeanTreeUp").onclick = async () => {
      if (!treeCost) return;
      const res = await runEconomyRpc("rpc_ds_upgrade_bean_tree", { p_operation_id: SimPcKit.uuid() }, () => {
        if (st.gold < treeCost || st.beanTreeLevel >= 10) return { ok: false };
        st.gold -= treeCost; st.beanTreeLevel++; return { ok: true };
      });
      if (res.ok) { showToast(`🌱 Đã nâng Cây Đậu lên Lv.${st.beanTreeLevel}!`); openCharModal(); }
    };
  }
  document.getElementById("btnChar").onclick = openCharModal;

  document.getElementById("btnSkills").onclick = () => {
    const list = CLASS_SKILLS[st.planet] || CLASS_SKILLS.earth;
    openModal(`Kỹ Năng Tộc ${PLANETS[st.planet].name} (Lv.1–7)`, `<div class="grid-2">${list.map((sk) => {
      const curLv = Number(st.learnedSkills[sk.code] || (sk.reqSm === 0 ? 1 : 0));
      const cost = sk.cost === 0 && curLv === 0 ? 0 : Math.max(1000, sk.cost * (curLv + 1));
      return `<div class="item-card"><b>${sk.name} (Lv.${curLv}/7)</b><div style="font-size:10px;color:#94a3b8">Mốc: ${SimPcKit.fmtNum(sk.reqSm)} SM • KI: ${sk.ki}</div><button data-learn-sk="${sk.code}" class="btn ${curLv >= 7 ? "" : "btn-green"}" style="width:100%;margin-top:4px" ${curLv >= 7 ? "disabled" : ""}>${curLv >= 7 ? "Tối đa" : curLv === 0 ? `Học (${SimPcKit.fmtNum(cost)}V)` : `Nâng Lv.${curLv + 1} (${SimPcKit.fmtNum(cost)}V)`}</button></div>`;
    }).join("")}</div>`);
    modalBody.querySelectorAll("[data-learn-sk]").forEach((b) => {
      b.onclick = async () => {
        const code = b.dataset.learnSk, sk = list.find((x) => x.code === code);
        const curLv = Number(st.learnedSkills[code] || (sk.reqSm === 0 ? 1 : 0));
        const cost = sk.cost === 0 && curLv === 0 ? 0 : Math.max(1000, sk.cost * (curLv + 1));
        const res = await runEconomyRpc("rpc_ds_learn_or_upgrade_skill", { p_skill_code: code, p_operation_id: SimPcKit.uuid() }, () => {
          if (st.sm < sk.reqSm || st.gold < cost || curLv >= 7) return { ok: false };
          st.gold -= cost; st.learnedSkills[code] = curLv + 1; return { ok: true };
        });
        if (res.ok) { advanceQuestEvent("SKILL", null, 1); SimPcKit.sfx.levelUp(); document.getElementById("btnSkills").click(); }
      };
    });
  };

  function itemLabelByKey(k) {
    const base = SHOP_ITEMS.find((x) => x.id === k);
    if (base) return base.name;
    const ext = EXT_ITEMS.find((x) => x.code === k);
    return ext ? ext.name : k;
  }

  function formatItemStats(it) {
    const parts = [];
    if (it.hp) parts.push(`+${SimPcKit.fmtNum(it.hp)} HP`);
    if (it.ki) parts.push(`+${SimPcKit.fmtNum(it.ki)} KI`);
    if (it.atk) parts.push(`+${SimPcKit.fmtNum(it.atk)} SĐ`);
    if (it.def) parts.push(`+${SimPcKit.fmtNum(it.def)} Giáp`);
    if (it.mult && it.mult > 1) parts.push(`x${it.mult} TN`);
    return parts.join(" • ") || "Trang bị đặc biệt";
  }

  function openBagModal() {
    const dbReady = st.dragonBalls.every((n) => n > 0);
    openModal("6+1 Trang Bị, Túi Đồ & Vật Phẩm Sử Dụng", `
      <div class="grid-3" style="margin-bottom:8px">
        ${["ao", "gang", "rada", "ct"].map((s) => {
          const it = SHOP_ITEMS.find((x) => x.id === st.gear[s]);
          return `<div class="item-card"><b>${s.toUpperCase()} (${st.itemSockets[s] || 0}★):</b><br>${it ? `${it.name} <button data-uneq-base="${s}" class="btn" style="padding:1px 5px;margin-top:3px">Tháo</button>` : "<span style='color:#64748b'>Trống</span>"}</div>`;
        }).join("")}
        ${["quan", "giay", "bay"].map((s) => {
          const it = EXT_ITEMS.find((x) => x.code === st.extGear[s]);
          return `<div class="item-card"><b>${s.toUpperCase()} (${st.itemSockets[s] || 0}★):</b><br>${it ? `${it.name} <button data-uneq-ext="${s}" class="btn" style="padding:1px 5px;margin-top:3px">Tháo</button>` : "<span style='color:#64748b'>Trống</span>"}</div>`;
        }).join("")}
      </div>
      <div style="font-size:11px;color:#4ade80;margin-bottom:4px">Vật Phẩm Sử Dụng Ngay:</div>
      <div class="grid-2" style="margin-bottom:8px">
        <div class="item-card"><b>🌱 Đậu Thần (${st.beans} hạt)</b><div style="font-size:10px;color:#94a3b8">Hồi HP & KI tức thì</div><button id="btnBagBean" class="btn btn-green" style="width:100%;margin-top:4px" ${st.beans <= 0 && st.treeBeans <= 0 ? "disabled" : ""}>Ăn Đậu</button></div>
        <div class="item-card"><b>⚡ Bùa x2 TN (${st.x2Scrolls || 0} cuộn)</b><div style="font-size:10px;color:#94a3b8">${SimPcKit.cloud.serverNowMs() < st.x2BuffUntil ? "Đang bật x2 TN" : "Tăng x2 TNSM trong 5 phút"}</div><button id="btnBagX2" class="btn btn-amber" style="width:100%;margin-top:4px" ${(st.x2Scrolls || 0) <= 0 ? "disabled" : ""}>Dùng Bùa</button></div>
        ${st.porataOwned ? `<div class="item-card"><b>✨ Bông Tai Porata</b><div style="font-size:10px;color:#94a3b8">Hợp thể với Đệ Tử</div><button id="btnBagPorata" class="btn btn-blue" style="width:100%;margin-top:4px" ${!st.hasDisciple ? "disabled" : ""}>${st.isFused ? "Tách Hợp Thể" : "Hợp Thể Ngay"}</button></div>` : ""}
        <div class="item-card"><b>🐉 Ngọc Rồng (${st.dragonBalls.filter((n) => n > 0).length}/7)</b><div style="font-size:10px;color:#94a3b8">Đủ 7 viên để gọi Rồng Thần</div><button id="btnBagWish" class="btn btn-amber" style="width:100%;margin-top:4px" ${!dbReady ? "disabled" : ""}>Ước Rồng Thần</button></div>
      </div>
      <div style="font-size:11px;color:#38bdf8;margin-bottom:4px">Trang Bị Trong Túi (${st.owned.length + st.extOwned.length}):</div>
      <div class="grid-2" style="margin-bottom:8px">
        ${st.owned.map((id) => {
          const it = SHOP_ITEMS.find((x) => x.id === id); if (!it) return "";
          const eq = st.gear[it.slot] === it.id;
          return `<div class="item-card"><b>${it.name}</b><div style="font-size:9.5px;color:#94a3b8">${formatItemStats(it)}</div><div style="display:flex;gap:4px;margin-top:4px"><button data-eq="${it.id}" class="btn ${eq ? "btn-green" : "btn-blue"}" style="flex:1" ${eq ? "disabled" : ""}>${eq ? "✓ Đang mặc" : "Mặc"}</button><button data-store="${it.id}" class="btn" style="flex:1">Cất Rương</button></div></div>`;
        }).join("")}
        ${st.extOwned.map((code) => {
          const it = EXT_ITEMS.find((x) => x.code === code); if (!it) return "";
          const eq = st.extGear[it.slot] === it.code;
          return `<div class="item-card"><b>${it.name}</b><div style="font-size:9.5px;color:#94a3b8">${formatItemStats(it)}</div><div style="display:flex;gap:4px;margin-top:4px"><button data-eq-ext="${it.code}" class="btn ${eq ? "btn-green" : "btn-blue"}" style="flex:1" ${eq ? "disabled" : ""}>${eq ? "✓ Đang mặc" : "Mặc"}</button><button data-store="${it.code}" class="btn" style="flex:1">Cất Rương</button></div></div>`;
        }).join("")}
      </div>
      <div style="font-size:11px;color:#fde047;margin-bottom:4px">Rương Đồ Tại Nhà (${st.homeChest.length}):</div>
      <div class="grid-2">${st.homeChest.length ? st.homeChest.map((c) => `<div class="item-card"><b>${itemLabelByKey(c)}</b> <button data-withdraw="${c}" class="btn btn-green" style="margin-top:4px">Rút ra</button></div>`).join("") : "<small style='color:#64748b'>Rương trống</small>"}</div>
    `);

    modalBody.querySelector("#btnBagBean").onclick = async () => { await useBean(); openBagModal(); };
    modalBody.querySelector("#btnBagX2").onclick = () => {
      if ((st.x2Scrolls || 0) <= 0) return;
      st.x2Scrolls--;
      st.x2BuffUntil = Math.max(Date.now(), st.x2BuffUntil) + 300000;
      saveLocalOnly(); syncHud(); SimPcKit.sfx.heal();
      showToast("⚡ Đã kích hoạt Bùa x2 TN (5 phút)!");
      openBagModal();
    };
    const porBtn = modalBody.querySelector("#btnBagPorata");
    if (porBtn) porBtn.onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_disciple_action", { p_action: "TOGGLE_FUSE", p_ai_mode: null, p_operation_id: SimPcKit.uuid() }, () => {
        if (!st.hasDisciple || !st.porataOwned) return { ok: false };
        st.isFused = !st.isFused; return { ok: true };
      });
      if (res.ok) { SimPcKit.sfx.levelUp(); showToast(st.isFused ? "✨ Đã Hợp Thể Porata!" : "Tách Hợp Thể!"); openBagModal(); }
    };
    modalBody.querySelector("#btnBagWish").onclick = () => { closeModal(); document.getElementById("btnWish").click(); };

    modalBody.querySelectorAll("[data-eq]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.eq, it = SHOP_ITEMS.find((x) => x.id === id);
        if (!it) return;
        const res = await runEconomyRpc("rpc_ds_equip_item", { p_item_id: id }, () => { st.gear[it.slot] = it.id; return { ok: true }; });
        if (!res.ok) { st.gear[it.slot] = it.id; saveLocalOnly(); }
        syncHud(); SimPcKit.sfx.coin();
        showToast(`✅ Đã trang bị ${it.name}!`);
        openBagModal();
      };
    });
    modalBody.querySelectorAll("[data-eq-ext]").forEach((b) => {
      b.onclick = async () => {
        const c = b.dataset.eqExt, it = EXT_ITEMS.find((x) => x.code === c);
        if (!it) return;
        const res = await runEconomyRpc("rpc_ds_ext_gear_action", { p_action: "EQUIP_EXT", p_item_code: c, p_operation_id: SimPcKit.uuid() }, () => { st.extGear[it.slot] = c; return { ok: true }; });
        if (res.ok) { syncHud(); SimPcKit.sfx.coin(); showToast(`✅ Đã trang bị ${it.name}!`); }
        openBagModal();
      };
    });
    modalBody.querySelectorAll("[data-uneq-base]").forEach((b) => {
      b.onclick = () => {
        const s = b.dataset.uneqBase;
        st.gear[s] = null; saveLocalOnly(); syncHud();
        showToast(`🔓 Đã tháo ${s.toUpperCase()}!`);
        openBagModal();
      };
    });
    modalBody.querySelectorAll("[data-uneq-ext]").forEach((b) => {
      b.onclick = async () => {
        const s = b.dataset.uneqExt;
        await runEconomyRpc("rpc_ds_ext_gear_action", { p_action: "UNEQUIP_EXT", p_item_code: s, p_operation_id: SimPcKit.uuid() }, () => { st.extGear[s] = null; return { ok: true }; });
        syncHud(); showToast(`🔓 Đã tháo ${s.toUpperCase()}!`);
        openBagModal();
      };
    });
    modalBody.querySelectorAll("[data-store]").forEach((b) => {
      b.onclick = async () => {
        const c = b.dataset.store;
        await runEconomyRpc("rpc_ds_ext_gear_action", { p_action: "STORE_CHEST", p_item_code: c, p_operation_id: SimPcKit.uuid() }, () => {
          if (!st.homeChest.includes(c)) st.homeChest.push(c);
          st.owned = st.owned.filter((x) => x !== c);
          st.extOwned = st.extOwned.filter((x) => x !== c);
          const base = SHOP_ITEMS.find((x) => x.id === c); if (base && st.gear[base.slot] === c) st.gear[base.slot] = null;
          const ext = EXT_ITEMS.find((x) => x.code === c); if (ext && st.extGear[ext.slot] === c) st.extGear[ext.slot] = null;
          return { ok: true };
        });
        syncHud(); showToast(`📦 Đã cất ${itemLabelByKey(c)} vào Rương!`);
        openBagModal();
      };
    });
    modalBody.querySelectorAll("[data-withdraw]").forEach((b) => {
      b.onclick = async () => {
        const c = b.dataset.withdraw;
        await runEconomyRpc("rpc_ds_ext_gear_action", { p_action: "WITHDRAW_CHEST", p_item_code: c, p_operation_id: SimPcKit.uuid() }, () => {
          st.homeChest = st.homeChest.filter((x) => x !== c);
          if (SHOP_ITEMS.some((x) => x.id === c) && !st.owned.includes(c)) st.owned.push(c);
          if (EXT_ITEMS.some((x) => x.code === c) && !st.extOwned.includes(c)) st.extOwned.push(c);
          return { ok: true };
        });
        syncHud(); showToast(`🎒 Đã rút ${itemLabelByKey(c)} về Túi!`);
        openBagModal();
      };
    });
  }
  document.getElementById("btnBag").onclick = openBagModal;

  function openShopModal() {
    openModal("Cửa Hàng & Bà Hạt Mít (Đập Sao Pha Lê)", `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        <button id="btnBuyBuff" class="btn btn-amber">⚡ Bùa x2 TN (10 Ngọc)</button>
        <button id="btnUnlockDisciple" class="btn btn-blue" ${st.hasDisciple ? "disabled" : ""}>${st.hasDisciple ? "✓ Đã có Đệ" : "🤝 Tuyển Đệ (30 Ngọc)"}</button>
      </div>
      <div class="item-card" style="margin-bottom:8px;border-color:#a855f7">
        <b>🔮 Bà Hạt Mít — Đập Lỗ Sao Pha Lê (+5% SĐ & HP mỗi lỗ, tối đa 7 lỗ/ô):</b>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px">
          ${["ao", "quan", "gang", "giay", "rada"].map((s) => {
            const cur = Number(st.itemSockets[s] || 0);
            return `<button data-sock="${s}" class="btn btn-blue">${s.toUpperCase()} (${cur}/7★)</button>`;
          }).join("")}
        </div>
      </div>
      <div class="grid-2">
        ${SHOP_ITEMS.map((it) => { const own = st.owned.includes(it.id); return `<div class="item-card"><b>${it.name}</b><button data-buy="${it.id}" class="btn ${own ? "btn-green" : "btn-amber"}" style="width:100%;margin-top:4px" ${own ? "disabled" : ""}>${own ? "✓ Có" : `${SimPcKit.fmtNum(it.price)} ${it.currency}`}</button></div>`; }).join("")}
        ${EXT_ITEMS.map((it) => { const own = st.extOwned.includes(it.code); return `<div class="item-card"><b>${it.name}</b><button data-buy-ext="${it.code}" class="btn ${own ? "btn-green" : "btn-amber"}" style="width:100%;margin-top:4px" ${own ? "disabled" : ""}>${own ? "✓ Có" : `${SimPcKit.fmtNum(it.price)} ${it.currency}`}</button></div>`; }).join("")}
      </div>
    `);
    modalBody.querySelector("#btnBuyBuff").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_buy_buff", { p_operation_id: SimPcKit.uuid() }, () => { if (st.gem < 10) return { ok: false }; st.gem -= 10; st.x2BuffUntil = Math.max(Date.now(), st.x2BuffUntil) + 300000; return { ok: true }; });
      if (res.ok) { showToast("⚡ Đã bật Bùa x2 TN!"); openShopModal(); }
    };
    modalBody.querySelector("#btnUnlockDisciple").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_unlock_disciple", { p_operation_id: SimPcKit.uuid() }, () => { if (st.gem < 30 || st.hasDisciple) return { ok: false }; st.gem -= 30; st.hasDisciple = true; return { ok: true }; });
      if (res.ok) { showToast("🤝 Đã chiêu mộ Đệ Tử!"); openShopModal(); }
    };
    modalBody.querySelectorAll("[data-sock]").forEach((b) => {
      b.onclick = async () => {
        const s = b.dataset.sock, cur = Number(st.itemSockets[s] || 0), cost = 5000 * (cur + 1) * (cur + 1);
        const res = await runEconomyRpc("rpc_ds_socket_star", { p_slot: s, p_operation_id: SimPcKit.uuid() }, () => {
          if (st.gold < cost || cur >= 7) return { ok: false }; st.gold -= cost;
          const ok = Math.random() < [0.75, 0.5, 0.3, 0.18, 0.1, 0.05, 0.02][cur];
          if (ok) st.itemSockets[s] = cur + 1;
          return { ok: true, data: { success: ok } };
        });
        if (res.ok) { advanceQuestEvent("SOCKET", null, 1); showToast(res.data?.success ? `✨ Đập Sao Pha Lê ${s.toUpperCase()} THÀNH CÔNG!` : "💨 Đập xịt (không mất đồ)!"); openShopModal(); }
      };
    });
    modalBody.querySelectorAll("[data-buy]").forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.buy, it = SHOP_ITEMS.find((x) => x.id === id);
        const res = await runEconomyRpc("rpc_ds_buy_item", { p_item_id: id, p_operation_id: SimPcKit.uuid() }, () => {
          if ((it.currency === "GEM" ? st.gem : st.gold) < it.price) return { ok: false };
          if (it.currency === "GEM") st.gem -= it.price; else st.gold -= it.price;
          if (!st.owned.includes(id)) st.owned.push(id); st.gear[it.slot] = id; return { ok: true };
        });
        if (res.ok) { advanceQuestEvent("BUY", null, 1); SimPcKit.sfx.coin(); openShopModal(); }
      };
    });
    modalBody.querySelectorAll("[data-buy-ext]").forEach((b) => {
      b.onclick = async () => {
        const code = b.dataset.buyExt, it = EXT_ITEMS.find((x) => x.code === code);
        const res = await runEconomyRpc("rpc_ds_ext_gear_action", { p_action: "BUY_EXT", p_item_code: code, p_operation_id: SimPcKit.uuid() }, () => {
          if ((it.currency === "GEM" ? st.gem : st.gold) < it.price) return { ok: false };
          if (it.currency === "GEM") st.gem -= it.price; else st.gold -= it.price;
          if (!st.extOwned.includes(code)) st.extOwned.push(code); st.extGear[it.slot] = code; return { ok: true };
        });
        if (res.ok) { advanceQuestEvent("BUY", null, 1); SimPcKit.sfx.coin(); openShopModal(); }
      };
    });
  }
  document.getElementById("btnShop").onclick = openShopModal;

  document.getElementById("btnDisciple").onclick = () => {
    if (!st.hasDisciple) { showToast("Bạn chưa có Đệ tử! Hãy tuyển ở [🛒 Shop] hoặc săn Super Broly."); return; }
    openModal(`Quản Lý Đệ Tử (${st.discipleType}) & Hợp Thể Porata`, `
      <div class="item-card" style="margin-bottom:8px">
        SM Đệ Tử: <b>${SimPcKit.fmtNum(st.discipleSm)}</b> • Thể lực: <b>${Math.round(st.discipleStamina)}%</b> • Trạng thái AI: <b>${st.discipleAi}</b>
      </div>
      <div class="grid-2" style="margin-bottom:8px">
        ${["FOLLOW", "PROTECT", "ATTACK", "HOME"].map((m) => `<button data-ai="${m}" class="btn ${st.discipleAi === m ? "btn-green" : "btn-blue"}">${m}</button>`).join("")}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button id="btnFeedPet" class="btn btn-green">💚 Cho Đệ Ăn Đậu (Hồi 100% TL)</button>
        ${!st.porataOwned
          ? `<button id="btnBuyPorata" class="btn btn-amber">💍 Mua Bông Tai Porata (50 Ngọc)</button>`
          : `<button id="btnToggleFusion" class="btn btn-amber">${st.isFused ? "⚡ Đang Hợp Thể (Bấm tách)" : "💍 Hợp Thể Porata Ngay!"}</button>`}
      </div>
    `);
    modalBody.querySelectorAll("[data-ai]").forEach((b) => {
      b.onclick = async () => { await runEconomyRpc("rpc_ds_disciple_action", { p_action: "SET_AI", p_ai_mode: b.dataset.ai }, () => { st.discipleAi = b.dataset.ai; return { ok: true }; }); document.getElementById("btnDisciple").click(); };
    });
    modalBody.querySelector("#btnFeedPet").onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_disciple_action", { p_action: "FEED_STAMINA" }, () => { if (st.beans <= 0) return { ok: false }; st.beans--; st.discipleStamina = 100; return { ok: true }; });
      if (res.ok) document.getElementById("btnDisciple").click();
    };
    const bp = modalBody.querySelector("#btnBuyPorata");
    if (bp) bp.onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_disciple_action", { p_action: "BUY_PORATA" }, () => { if (st.gem < 50) return { ok: false }; st.gem -= 50; st.porataOwned = true; return { ok: true }; });
      if (res.ok) { showToast("💍 Đã mua Bông Tai Porata!"); document.getElementById("btnDisciple").click(); }
    };
    const tf = modalBody.querySelector("#btnToggleFusion");
    if (tf) tf.onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_disciple_action", { p_action: "TOGGLE_FUSION" }, () => { st.isFused = !st.isFused; return { ok: true }; });
      if (res.ok) { showToast(st.isFused ? "⚡ Đã Hợp Thể Porata! +100% chỉ số Đệ!" : "Đã tách Hợp Thể."); document.getElementById("btnDisciple").click(); }
    };
  };

  document.getElementById("btnQuest").onclick = () => {
    const q = curQuestObj();
    openModal("Chuỗi 20 Nhiệm Vụ Chính Tuyến NRO v0.2", `
      ${q ? `<div class="item-card" style="border-color:#38bdf8;margin-bottom:8px">
        <b>${q.code}: ${q.title}</b> (${st.activeQuestProgress}/${q.qty})<br>
        <small>${q.desc}</small><br>
        <small style="color:#fde047">Thưởng: ${SimPcKit.fmtNum(q.gold)} Vàng • ${q.gem} Ngọc • +${SimPcKit.fmtNum(q.sm)} SM/TN</small>
        ${st.activeQuestProgress >= q.qty ? `<button id="btnClaimMainQ" class="btn btn-green" style="width:100%;margin-top:6px">🎉 Hoàn Thành &amp; Nhận Thưởng</button>` : ""}
      </div>` : `<div class="item-card">🏆 Bạn đã hoàn thành toàn bộ 20 Nhiệm Vụ Chính Tuyến!</div>`}
      <div style="font-size:11px;color:#94a3b8">Đã hoàn thành: ${st.completedQuests.length}/20 nhiệm vụ</div>
    `);
    const cb = modalBody.querySelector("#btnClaimMainQ");
    if (cb && q) cb.onclick = async () => {
      const res = await runEconomyRpc("rpc_ds_advance_quest", {
        p_quest_code: q.code, p_progress: st.activeQuestProgress, p_claim: true, p_operation_id: SimPcKit.uuid()
      }, () => {
        st.gold += q.gold; st.gem += q.gem; st.sm += q.sm; st.tn += q.sm;
        st.completedQuests.push(q.code);
        if (q.unlock && !st.unlockedMaps.includes(q.unlock)) st.unlockedMaps.push(q.unlock);
        st.activeQuestCode = q.next; st.activeQuestProgress = 0;
        return { ok: true };
      });
      if (res.ok) { SimPcKit.sfx.levelUp(); showToast(`🎉 Hoàn thành ${q.title}!`); document.getElementById("btnQuest").click(); }
    };
  };

  document.getElementById("btnWish").onclick = () => {
    const canWish = st.dragonBalls.every((c) => c >= 1);
    openModal("Triệu Hồi Rồng Thần (7 Ngọc Rồng)", `
      <div class="item-card" style="margin-bottom:8px">${st.dragonBalls.map((c, i) => `${i + 1}★(${c})`).join(" • ")}</div>
      <div class="grid-2">${[
        { w: "tnsm", t: "🔥 +500K SM & TN" }, { w: "gem", t: "💎 +120 Ngọc" },
        { w: "disciple", t: "🤝 Mở & +150K SM Đệ" }, { w: "atk", t: "⚔️ +35% ATK Gốc" }
      ].map((o) => `<button data-wish="${o.w}" class="btn ${canWish ? "btn-amber" : ""}" style="padding:10px" ${canWish ? "" : "disabled"}>${o.t}</button>`).join("")}</div>
    `);
    modalBody.querySelectorAll("[data-wish]").forEach((b) => {
      b.onclick = async () => {
        const w = b.dataset.wish;
        const res = await runEconomyRpc("rpc_ds_summon_dragon", { p_wish_code: w, p_operation_id: SimPcKit.uuid() }, () => {
          if (!st.dragonBalls.every((c) => c >= 1)) return { ok: false };
          st.dragonBalls = st.dragonBalls.map((c) => c - 1);
          if (w === "tnsm") { st.sm += 500000; st.tn += 500000; } else if (w === "gem") st.gem += 120;
          else if (w === "disciple") { st.hasDisciple = true; st.discipleSm += 150000; } else st.baseAtk = Math.floor(st.baseAtk * 1.35 + 150);
          return { ok: true };
        });
        if (res.ok) { advanceQuestEvent("WISH", null, 1); fx.shake(12, 0.45); showToast("🐉 Rồng Thần đã ban điều ước!"); closeModal(); }
      };
    });
  };

  // --- Controls ---
  document.getElementById("skPunch").onclick = () => triggerClassSkill(0);
  document.getElementById("skBlast").onclick = () => triggerClassSkill(1);
  document.getElementById("skSpec1").onclick = () => triggerClassSkill(2);
  document.getElementById("skSpec2").onclick = () => triggerClassSkill(3);
  document.getElementById("skSpec3").onclick = () => triggerClassSkill(4);
  document.getElementById("skSpec4").onclick = () => triggerClassSkill(5);
  document.getElementById("skSpec5").onclick = () => triggerClassSkill(6);
  document.getElementById("skSpec6").onclick = () => triggerClassSkill(7);
  document.getElementById("skSpec7").onclick = () => triggerClassSkill(8);
  let flyHold = false;
  const jumpBtn = document.getElementById("skJump");
  jumpBtn.onpointerdown = () => { flyHold = true; if (st.created && st.vy >= 0) st.vy = -300; };
  jumpBtn.onpointerup = () => { flyHold = false; };
  jumpBtn.onpointercancel = () => { flyHold = false; };
  document.getElementById("skBean").onclick = useBean;
  const chargeBtn = document.getElementById("skCharge");
  chargeBtn.onpointerdown = () => { charging = true; };
  chargeBtn.onpointerup = () => { charging = false; };
  chargeBtn.onpointercancel = () => { charging = false; };
  document.getElementById("btnAuto").onclick = () => { st.auto = !st.auto; queueCloudSnapshot(false); syncHud(); };
  document.getElementById("btnAudio").onclick = (e) => { SimPcKit.setMuted(!SimPcKit.isMuted()); e.currentTarget.textContent = SimPcKit.isMuted() ? "🔇" : "🔊"; };

  canvas.addEventListener("pointerdown", (e) => {
    if (!st.created || modalOpen) return;
    const rect = canvas.getBoundingClientRect();
    const camX = Math.max(0, Math.min(WORLD_W - canvasMetric.w, st.x - canvasMetric.w * 0.42));
    const wx = (e.clientX - rect.left) + camX;
    const wy = (e.clientY - rect.top) - (canvasMetric.h - GROUND_Y - 58);
    // Check NPC click
    if (["MAP-001", "MAP-002", "MAP-003", "MAP-004"].includes(curMapObj().code)) {
      if (Math.abs(wx - NPC_X) < 42 && Math.abs(wy - (GROUND_Y - 30)) < 56) { document.getElementById("btnQuest").click(); return; }
      if (Math.abs(wx - TREE_X) < 48 && Math.abs(wy - (GROUND_Y - 50)) < 75) { useBean(); return; }
    }
    if (Math.abs(wx - 360) < 42 && Math.abs(wy - (GROUND_Y - 30)) < 56) { openShopModal(); return; }
    // Check mob click to target lock
    for (const mob of mobs) {
      if (mob.respawn > 0) continue;
      if (Math.abs(wx - mob.x) < 52 && Math.abs(wy - (mob.y - 34)) < 58) {
        selectedMob = mob;
        fx.floatText(mob.x, mob.y - 78, "🎯 Đã chọn", "#fde047", 10);
        return;
      }
    }
  });

  window.addEventListener("keydown", (e) => {
    if (!st.created || modalOpen) return;
    if (e.code === "KeyJ" || e.code === "Digit1") triggerClassSkill(0);
    if (e.code === "KeyK" || e.code === "Digit2") triggerClassSkill(1);
    if (e.code === "KeyL" || e.code === "Digit3") triggerClassSkill(2);
    if (e.code === "KeyU" || e.code === "Digit4") triggerClassSkill(3);
    if (e.code === "KeyI" || e.code === "Digit5") triggerClassSkill(4);
    if (e.code === "KeyO" || e.code === "Digit6") triggerClassSkill(5);
    if (e.code === "KeyP" || e.code === "Digit7") triggerClassSkill(6);
    if (e.code === "KeyY" || e.code === "Digit8") triggerClassSkill(7);
    if (e.code === "KeyH" || e.code === "Digit9") triggerClassSkill(8);
    if (e.code === "Space") { flyHold = true; if (st.vy >= 0) st.vy = -300; }
    if (e.code === "KeyE") useBean();
    if (e.code === "KeyR") charging = true;
    if (e.code === "KeyQ") document.getElementById("btnAuto").click();
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "KeyR") charging = false;
    if (e.code === "Space") flyHold = false;
  });
  window.addEventListener("simpc-focus-changed", (e) => { lowPerf = !!(e.detail && e.detail.focused === false); });

  function drawSprite(img, x, y, w, h, facing, bob = 0) {
    ctx.save();
    ctx.translate(x, y + bob);
    if (facing < 0) ctx.scale(-1, 1);
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -w / 2, -h, w, h);
    else { ctx.fillStyle = "#f97316"; ctx.fillRect(-w / 3, -h, (w * 2) / 3, h); }
    ctx.restore();
  }

  function drawNroPlayer(ctx, planet, x, y, facing, scale, state, now) {
    let img = SPRITES.hero_idle;
    if (state === "run") img = SPRITES.hero_run;
    else if (state === "fly") img = SPRITES.hero_fly;
    else if (state === "punch") img = SPRITES.hero_punch || SPRITES.hero_blast;
    else if (state === "kick") img = SPRITES.hero_kick || SPRITES.hero_blast;
    else if (state === "blast") img = SPRITES.hero_blast;

    const w = 70 * scale, h = 70 * scale;
    let ox = 0, oy = 0, rot = 0, sx = 1, sy = 1;
    if (state === "idle") {
      sy = 1 + Math.sin(now * 0.005) * 0.03;
      sx = 1 - Math.sin(now * 0.005) * 0.02;
    } else if (state === "run") {
      oy = -Math.abs(Math.sin(now * 0.018)) * 6;
      rot = 0.14;
      sy = 1 + Math.sin(now * 0.036) * 0.05;
      sx = 1 - Math.sin(now * 0.036) * 0.04;
    } else if (state === "fly") {
      oy = Math.sin(now * 0.009) * 5;
      rot = 0.18;
    } else if (state === "punch" || state === "kick") {
      ox = 6 * scale;
      rot = state === "kick" ? -0.06 : 0.08;
      sx = 1.05; sy = 0.96;
    } else if (state === "blast") {
      rot = -0.05;
      sx = 1.04;
    }

    const filter = planet === "namek"
      ? "hue-rotate(92deg) saturate(1.18)"
      : planet === "saiyan"
        ? "hue-rotate(205deg) saturate(1.2)"
        : "none";

    ctx.save();
    ctx.translate(x, y + oy);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.translate(ox, 0);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.filter = filter;
    if (img && img.complete && img.naturalWidth > 0) {
      // Motion afterimage on punch/kick/run
      if (state === "punch" || state === "kick") {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.drawImage(img, -w / 2 - 12, -h, w, h);
        ctx.restore();
      }
      ctx.drawImage(img, -w / 2, -h, w, h);
    } else {
      ctx.fillStyle = "#f97316"; ctx.fillRect(-w / 3, -h, (w * 2) / 3, h);
    }
    ctx.restore();
  }

  function drawNameplate(x, y, label, color = "#facc15") {
    ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
    ctx.strokeStyle = "#000"; ctx.lineWidth = 3; ctx.strokeText(label, x, y);
    ctx.fillStyle = color; ctx.fillText(label, x, y);
  }

  const canvasMetric = SimPcKit.setupCanvas(canvas);
  let lastTs = performance.now(), frameSkip = 0, discipleAtkTimer = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (lowPerf && (++frameSkip % 3 !== 0)) return;

    const vw = canvasMetric.w, vh = canvasMetric.h;
    ctx.setTransform(canvasMetric.dpr, 0, 0, canvasMetric.dpr, 0, 0);
    const m = curMapObj();

    const treeInterval = Math.max(6000, 21000 - st.beanTreeLevel * 1500);
    if (Date.now() - st.lastBeanAt >= treeInterval && st.treeBeans < 5 + st.beanTreeLevel) {
      st.treeBeans++; st.lastBeanAt = Date.now();
    }

    if (gameReady && st.created) {
      const d = getDerivedStats();
      cd.sk1 = Math.max(0, cd.sk1 - dt); cd.sk2 = Math.max(0, cd.sk2 - dt);
      cd.sk3 = Math.max(0, cd.sk3 - dt); cd.sk4 = Math.max(0, cd.sk4 - dt);
      cd.sk5 = Math.max(0, cd.sk5 - dt); cd.sk6 = Math.max(0, cd.sk6 - dt);
      cd.sk7 = Math.max(0, cd.sk7 - dt); cd.sk8 = Math.max(0, cd.sk8 - dt); cd.sk9 = Math.max(0, cd.sk9 - dt);
      if (shieldWasActive && Date.now() >= st.shieldUntil) {
        shieldWasActive = false;
        skillAnims.push({ type: "shield_shatter", x: st.x, y: st.y - 34, t: 0, dur: 0.4 });
      }

      const ax = input.axis();
      let moveX = ax.x;
      const wantFlyUp = flyHold || ax.y < -0.45 || input.keys["Space"];
      if (wantFlyUp && st.extGear.bay) ki = Math.min(d.maxKi, ki + d.maxKi * 0.05 * dt);

      if (st.auto && !modalOpen && Math.abs(moveX) < 0.1) {
        const nearDrop = drops[0];
        if (nearDrop && Math.abs(nearDrop.x - st.x) > 30) {
          moveX = Math.sign(nearDrop.x - st.x);
        } else {
          const alive = (selectedMob && selectedMob.respawn <= 0) ? selectedMob : mobs.filter((x) => x.respawn <= 0).sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))[0];
          if (alive) {
            const dx = alive.x - st.x;
            if (Math.abs(dx) > 54) moveX = Math.sign(dx);
            else { st.facing = Math.sign(dx) || 1; if (ki > d.maxKi * 0.25 && cd.sk2 <= 0) triggerClassSkill(1); else triggerClassSkill(0); }
          }
        }
        if (hp < d.maxHp * 0.3 && st.beans > 0) useBean();
      }

      if (Math.abs(moveX) > 0.05) { st.x = Math.max(24, Math.min(WORLD_W - 24, st.x + moveX * 265 * dt)); st.facing = Math.sign(moveX); }
      if (charging) { hp = Math.min(d.maxHp, hp + d.maxHp * 0.18 * dt); ki = Math.min(d.maxKi, ki + d.maxKi * 0.3 * dt); fx.burst(st.x, st.y - 26, "#facc15", 1, 60, 3); }
      else ki = Math.min(d.maxKi, ki + d.maxKi * 0.025 * dt);

      // Hovering Flight (Khinh công) + Platform Landing
      const prevY = st.y;
      if (wantFlyUp && ki > 2) {
        st.vy = Math.max(-220, st.vy - 920 * dt);
        if (st.y < GROUND_Y - 12 && Math.abs(moveX) > 0.05 && st.vy > 0) st.vy = 0; // hover level while flying sideways
        ki = Math.max(0, ki - 2.5 * dt);
      } else {
        st.vy += 880 * dt;
      }
      st.y = Math.max(60, Math.min(GROUND_Y, st.y + st.vy * dt));
      if (!wantFlyUp && st.vy >= 0 && Array.isArray(m.platforms)) {
        for (const p of m.platforms) {
          if (st.x >= p.x && st.x <= p.x + p.w && prevY <= p.y + 4 && st.y >= p.y) {
            st.y = p.y; st.vy = 0; break;
          }
        }
      }
      if (st.y >= GROUND_Y) st.vy = 0;

      // 2-Way Map Portals
      if (now >= portalCooldownUntil && !st.auto) {
        if (m.prevCode && st.x <= 42) { switchMap(m.prevCode, WORLD_W - 88); }
        else if (m.nextCode && st.x >= WORLD_W - 42) { switchMap(m.nextCode, 88); }
      }

      // Ground Drops update & pickup
      for (let i = drops.length - 1; i >= 0; i--) {
        const dr = drops[i];
        dr.life -= dt;
        dr.vy = (dr.vy || 0) + 520 * dt;
        dr.y = Math.min(GROUND_Y, dr.y + dr.vy * dt);
        if (dr.y >= GROUND_Y) dr.vy = 0;
        if (Math.abs(dr.x - st.x) < 48 && Math.abs(dr.y - st.y) < 62) {
          if (dr.type === "gold") { st.gold += dr.amount; fx.floatText(dr.x, dr.y - 24, `+${dr.amount} Vàng`, "#fde047", 11); }
          else if (dr.type === "bean") { st.beans += dr.amount; fx.floatText(dr.x, dr.y - 24, "+1 Đậu Thần", "#4ade80", 11); }
          else if (dr.type === "db") { st.dragonBalls[dr.starIdx] = (st.dragonBalls[dr.starIdx] || 0) + 1; showToast(`✨ Nhặt Ngọc Rồng ${dr.starIdx + 1} Sao!`); }
          SimPcKit.sfx.coin();
          drops.splice(i, 1);
          syncHud();
        } else if (dr.life <= 0) {
          drops.splice(i, 1);
        }
      }

      // Namek Hatched Minion AI
      if (Date.now() < namekMinionUntil) {
        namekMinionAtkTimer -= dt;
        if (namekMinionAtkTimer <= 0) {
          const tgt = mobs.filter((x) => x.respawn <= 0 && Math.abs(x.x - st.x) < 280)[0];
          if (tgt) {
            namekMinionAtkTimer = 1.0;
            dealDamage(tgt, Math.max(18, Math.floor(d.atk * 0.45)), false, true);
            skillAnims.push({ type: "impact_ring", x: tgt.x, y: tgt.y - 28, color: "#4ade80", t: 0, dur: 0.25, maxR: 28 });
          }
        }
      }

      // Disciple AI (when not fused & not HOME)
      if (st.hasDisciple && !st.isFused && st.discipleAi !== "HOME" && st.discipleStamina > 0) {
        discipleAtkTimer -= dt;
        if (discipleAtkTimer <= 0 && (st.discipleAi === "ATTACK" || st.discipleAi === "PROTECT")) {
          const target = mobs.filter((x) => x.respawn <= 0 && Math.abs(x.x - st.x) < 280)[0];
          if (target) {
            discipleAtkTimer = 1.1;
            st.discipleStamina = Math.max(0, st.discipleStamina - 0.5);
            dealDamage(target, Math.max(12, Math.floor(st.discipleSm * 0.015)), false, true);
          }
        }
      }

      for (const mob of mobs) {
        if (mob.respawn > 0) { mob.respawn -= dt; if (mob.respawn <= 0) mob.hp = mob.maxHp; continue; }
        mob.hitFlash = Math.max(0, mob.hitFlash - dt);
        if (Date.now() < mob.stunUntil) continue;
        const dx = st.x - mob.x;
        if (!m.safe && Math.abs(dx) < 260) {
          mob.facing = Math.sign(dx) || -1;
          if (Math.abs(dx) > 58) mob.x += mob.facing * 85 * dt;
          mob.atkTimer -= dt;
          if (mob.atkTimer <= 0 && Math.abs(dx) < 72 && Math.abs(st.y - mob.y) < 75) {
            mob.atkTimer = 1.25;
            if (Date.now() < st.shieldUntil) {
              shieldFlashUntil = performance.now() + 260;
              mob.x = Math.max(24, Math.min(WORLD_W - 24, mob.x - mob.facing * 24));
              fx.floatText(st.x, st.y - 74, "HẤP THỤ! -0 HP", "#38bdf8", 11);
            } else {
              const taken = Math.max(1, mob.atk - Math.floor(d.def * 0.7));
              hp -= taken;
              fx.floatText(st.x, st.y - 68, `-${SimPcKit.fmtNum(taken)}`, "#f87171", 12);
              if (hp <= 0) { hp = d.maxHp; ki = d.maxKi; st.x = 200; switchMap(PLANETS[st.planet].homeCode); showToast("💫 Kiệt sức! Hồi sinh tại nhà!"); }
            }
          }
        }
      }

      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        if (b.delay && b.delay > 0) { b.delay -= dt; continue; }
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();
        b.x += b.vx * dt;
        if (b.vy) b.y = Math.min(GROUND_Y - 18, b.y + b.vy * dt);
        b.life -= dt;
        let hit = false;
        for (const mob of mobs) {
          if (mob.respawn > 0) continue;
          if (Math.hypot(mob.x - b.x, (mob.y - 32) - b.y) < b.r + (mob.isBoss ? 44 : 28)) {
            const isCrit = Math.random() * 100 < d.crit;
            dealDamage(mob, Math.floor(b.dmg * (isCrit ? 2.0 : 1)), isCrit);
            skillAnims.push({
              type: b.kind === "spirit_bomb" ? "spirit_explode" : "impact_ring", x: b.x, y: b.y,
              color: b.color, t: 0, dur: b.kind === "spirit_bomb" ? 0.58 : 0.32, maxR: b.kind === "spirit_bomb" ? 115 : 46
            });
            if (b.kind === "spirit_bomb") fx.shake(10, 0.35);
            hit = true; break;
          }
        }
        if (hit || b.life <= 0) blasts.splice(i, 1);
      }

      for (let i = skillAnims.length - 1; i >= 0; i--) {
        skillAnims[i].t += dt;
        if (skillAnims[i].t >= skillAnims[i].dur) skillAnims.splice(i, 1);
      }

      if (Date.now() - lastSnapQueuedMs >= 15000) { lastSnapQueuedMs = Date.now(); queueCloudSnapshot(false); }
      const anyCd = Object.values(cd).some((v) => v > 0);
      if (anyCd || Math.random() < 0.25) syncHud();
    }

    fx.update(dt);

    const camX = Math.max(0, Math.min(WORLD_W - vw, st.x - vw * 0.42));
    const sh = fx.shakeOffset();

    const bg = SPRITES.bg_namek;
    if (bg && bg.complete && bg.naturalWidth > 0) {
      const tileW = Math.max(vw, vh * (bg.naturalWidth / bg.naturalHeight));
      const parallaxX = -((camX * 0.55) % tileW);
      ctx.drawImage(bg, parallaxX + sh.x * 0.4, 0, tileW, vh);
      ctx.drawImage(bg, parallaxX + tileW + sh.x * 0.4, 0, tileW, vh);
    } else {
      ctx.fillStyle = "#0ea5e9"; ctx.fillRect(0, 0, vw, vh);
    }
    if (m.tint) { ctx.fillStyle = m.tint; ctx.fillRect(0, 0, vw, vh); }

    ctx.save();
    ctx.translate(-camX + sh.x, vh - GROUND_Y - 58 + sh.y);

    // Tiled ground + Elevated platforms + Real trees/bamboo + Portals + NPCs
    if (SPRITES.nro_tiles && SPRITES.nro_tiles.complete && SPRITES.nro_tiles.naturalWidth > 0) {
      for (let tx = 0; tx < WORLD_W; tx += 32) {
        ctx.drawImage(SPRITES.nro_tiles, 0, 0, 32, 32, tx, GROUND_Y, 32, 32);
      }
      ctx.fillStyle = "#5c2d16"; ctx.fillRect(0, GROUND_Y + 32, WORLD_W, 118);
    } else {
      ctx.fillStyle = "#0d9488"; ctx.fillRect(0, GROUND_Y, WORLD_W, 8);
      ctx.fillStyle = "#78350f"; ctx.fillRect(0, GROUND_Y + 8, WORLD_W, 140);
    }

    if (Array.isArray(m.platforms)) {
      for (const p of m.platforms) {
        ctx.fillStyle = "#365314"; ctx.fillRect(p.x, p.y, p.w, 12);
        ctx.fillStyle = "#22c55e"; ctx.fillRect(p.x, p.y, p.w, 4);
      }
    }

    const decoImg = m.deco === "bamboo" ? SPRITES.nro_bamboo : m.deco === "palm" ? SPRITES.nro_palm : SPRITES.nro_tree;
    if (decoImg && decoImg.complete && decoImg.naturalWidth > 0) {
      ctx.drawImage(decoImg, 620 - 65, GROUND_Y - 140, 130, 140);
      ctx.drawImage(decoImg, 1140 - 60, GROUND_Y - 135, 120, 135);
    }

    // 2-Way Map Portals
    if (m.prevCode) {
      const pm = MAPS.find((x) => x.code === m.prevCode);
      const pg = ctx.createLinearGradient(0, GROUND_Y - 120, 48, GROUND_Y);
      pg.addColorStop(0, "rgba(56,189,248,0.55)"); pg.addColorStop(1, "rgba(56,189,248,0)");
      ctx.fillStyle = pg; ctx.fillRect(0, GROUND_Y - 120, 48, 120);
      drawNameplate(34, GROUND_Y - 126, `◀ ${pm ? pm.name : ""}`, "#38bdf8");
    }
    if (m.nextCode) {
      const nm = MAPS.find((x) => x.code === m.nextCode);
      const ng = ctx.createLinearGradient(WORLD_W - 48, GROUND_Y - 120, WORLD_W, GROUND_Y);
      ng.addColorStop(0, "rgba(56,189,248,0)"); ng.addColorStop(1, "rgba(250,204,21,0.55)");
      ctx.fillStyle = ng; ctx.fillRect(WORLD_W - 48, GROUND_Y - 120, 48, 120);
      drawNameplate(WORLD_W - 42, GROUND_Y - 126, `${nm ? nm.name : ""} ▶`, "#fde047");
    }

    if (["MAP-001", "MAP-002", "MAP-003", "MAP-004"].includes(m.code)) {
      if (SPRITES.nro_tree && SPRITES.nro_tree.complete && SPRITES.nro_tree.naturalWidth > 0) {
        ctx.drawImage(SPRITES.nro_tree, TREE_X - 58, GROUND_Y - 128, 116, 128);
      }
      drawNameplate(TREE_X, GROUND_Y - 134, `🌱 Đậu Lv.${st.beanTreeLevel} (${st.treeBeans})`, "#fde047");
      drawSprite(SPRITES.hero_idle, NPC_X, GROUND_Y + 3, 54, 54, 1, 0);
      drawNameplate(NPC_X, GROUND_Y - 56, "👴 Trưởng Lão [Click]", "#4ade80");
    }
    drawSprite(SPRITES.hero_idle, 360, GROUND_Y + 3, 52, 52, -1, 0);
    drawNameplate(360, GROUND_Y - 56, "🔮 Bà Hạt Mít / Shop", "#e879f9");

    // Ground Drops
    for (const dr of drops) {
      ctx.save();
      ctx.fillStyle = dr.type === "gold" ? "#facc15" : dr.type === "bean" ? "#4ade80" : "#f97316";
      ctx.beginPath(); ctx.arc(dr.x, dr.y - 8, dr.type === "db" ? 8 : 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.stroke();
      drawNameplate(dr.x, dr.y - 18, dr.type === "gold" ? `${dr.amount}V` : dr.type === "bean" ? "Đậu" : `${dr.starIdx + 1}★`, "#ffffff");
      ctx.restore();
    }

    for (const mob of mobs) {
      if (mob.respawn > 0) continue;
      const w = mob.isBoss ? 108 : 66, h = mob.isBoss ? 108 : 66;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(mob.x, mob.y + 2, w * 0.34, 7, 0, 0, Math.PI * 2); ctx.fill();
      if (mob.hitFlash > 0) ctx.filter = "brightness(1.8)";
      if (Date.now() < (mob.chocoUntil || 0)) {
        // Chocolate Bar transformation!
        ctx.save();
        ctx.fillStyle = "#78350f"; ctx.fillRect(mob.x - 16, mob.y - 46, 32, 46);
        ctx.strokeStyle = "#d97706"; ctx.lineWidth = 2; ctx.strokeRect(mob.x - 16, mob.y - 46, 32, 46);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(mob.x - 16, mob.y - 24, 32, 24);
        ctx.restore();
      } else if (Date.now() < (mob.mafubaUntil || 0)) {
        // Mafuba Sealed Jar!
        ctx.save();
        ctx.fillStyle = "#cbd5e1"; ctx.fillRect(mob.x - 12, mob.y - 34, 24, 34);
        ctx.fillStyle = "#16a34a"; ctx.fillRect(mob.x - 14, mob.y - 38, 28, 6);
        ctx.fillStyle = "#fef08a"; ctx.fillRect(mob.x - 4, mob.y - 26, 8, 16);
        ctx.restore();
      } else {
        drawSprite(SPRITES[mob.spriteKey], mob.x, mob.y + 4, w, h, mob.facing, Math.sin(now * 0.006 + mob.homeX) * 2.5);
      }
      ctx.filter = "none";
      ctx.fillStyle = "#0f172a"; ctx.fillRect(mob.x - 28, mob.y - h - 10, 56, 6);
      ctx.fillStyle = Date.now() < mob.stunUntil ? "#fde047" : mob.isBoss ? "#c084fc" : "#ef4444";
      ctx.fillRect(mob.x - 28, mob.y - h - 10, 56 * Math.max(0, mob.hp / mob.maxHp), 6);
      if (Date.now() < mob.stunUntil) {
        ctx.save();
        ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(mob.x, mob.y - h - 24, 16, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        const sx = mob.x + Math.cos(now * 0.012) * 16, sy = mob.y - h - 24 + Math.sin(now * 0.012) * 5;
        ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      if (mob === selectedMob) {
        ctx.save();
        ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(mob.x, mob.y + 2, w * 0.44, 10, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (Date.now() < (mob.boundUntil || 0)) {
        ctx.save();
        ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 2.6;
        for (let r = 0; r < 3; r++) {
          ctx.beginPath(); ctx.ellipse(mob.x, mob.y - 16 - r * 14, 24, 6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      drawNameplate(mob.x, mob.y - h - 16, mob.name, mob.isBoss ? "#f59e0b" : "#f8fafc");
    }

    if (Date.now() < namekMinionUntil) {
      const mx = st.x + st.facing * 44;
      drawNroPlayer(ctx, "namek", mx, GROUND_Y + 2, st.facing, 0.72, "run", now);
      drawNameplate(mx, GROUND_Y - 48, "Lính Namếc", "#4ade80");
    }

    if (st.created && st.hasDisciple && !st.isFused && st.discipleAi !== "HOME") {
      const dxPos = st.x - st.facing * 52;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath(); ctx.ellipse(dxPos, GROUND_Y + 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      drawNroPlayer(ctx, st.planet, dxPos, GROUND_Y + 3, st.facing, 0.78, "idle", now);
      drawNameplate(dxPos, GROUND_Y - 54, "Đệ tử", "#38bdf8");
    }

    if (st.created) {
      const flying = st.y < GROUND_Y - 8;
      const moving = Math.abs(input.axis().x) > 0.1 || st.auto;
      const attacking = now < attackAnimUntil;
      const kaiokenOn = Date.now() < st.kaiokenUntil;
      const shieldOn = Date.now() < st.shieldUntil;
      const scaleHero = Date.now() < st.apeUntil ? 1.45 : 1.0;

      if (now >= heroHiddenUntil) {
        if (kaiokenOn || charging || st.isFused || st.sm >= 15000) {
          ctx.save();
          const pulse = Math.sin(now * 0.025) * 5;
          const ag = ctx.createRadialGradient(st.x, st.y - 34, 8, st.x, st.y - 34, (46 + pulse) * scaleHero);
          ag.addColorStop(0, kaiokenOn ? "rgba(239,68,68,0.68)" : st.isFused ? "rgba(192,132,252,0.62)" : "rgba(253,224,71,0.55)");
          ag.addColorStop(1, "rgba(249,115,22,0)");
          ctx.fillStyle = ag;
          ctx.beginPath(); ctx.ellipse(st.x, st.y - 34, (36 + pulse) * scaleHero, (48 + pulse) * scaleHero, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.beginPath(); ctx.ellipse(st.x, GROUND_Y + 2, 22 * scaleHero, 6, 0, 0, Math.PI * 2); ctx.fill();

        if (Date.now() < st.apeUntil && SPRITES.mob_ape && SPRITES.mob_ape.complete && SPRITES.mob_ape.naturalWidth > 0) {
          drawSprite(SPRITES.mob_ape, st.x, st.y + 4, 88 * scaleHero, 88 * scaleHero, st.facing, Math.sin(now * 0.008) * 2);
        } else {
          const animState = attacking
            ? (attackPose === "kick" ? "kick" : attackPose === "punch" ? "punch" : "blast")
            : flying ? "fly" : moving ? "run" : "idle";
          drawNroPlayer(ctx, st.planet, st.x, st.y + 4, st.facing, scaleHero, animState, now);
        }

        if (shieldOn) {
          const sFlash = now < shieldFlashUntil;
          const sr = 44 * scaleHero;
          ctx.save();
          const sg = ctx.createRadialGradient(st.x, st.y - 34, sr * 0.45, st.x, st.y - 34, sr);
          sg.addColorStop(0, "rgba(56,189,248,0.06)");
          sg.addColorStop(0.75, sFlash ? "rgba(250,204,21,0.38)" : "rgba(56,189,248,0.28)");
          sg.addColorStop(1, sFlash ? "rgba(254,240,138,0.75)" : "rgba(125,211,252,0.7)");
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.arc(st.x, st.y - 34, sr, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = sFlash ? "#fde047" : "#7dd3fc";
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(st.x, st.y - 34, sr, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = "rgba(186,230,253,0.45)";
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(st.x, st.y - 34, sr * 0.92, sr * 0.36, now * 0.003, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(st.x, st.y - 34, sr * 0.92, sr * 0.36, -now * 0.003, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        drawNameplate(st.x, st.y - 72 * scaleHero, st.charName, st.isFused ? "#e879f9" : "#fde047");
      }
    }

    drawBlastsAndSkillAnims(ctx, now);
    fx.draw(ctx);
    ctx.restore();
  }

  function drawBlastsAndSkillAnims(ctx, now) {
    for (const b of blasts) {
      if (b.delay && b.delay > 0) continue;
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 0; i < b.trail.length; i++) {
        const pt = b.trail[i];
        const ratio = (i + 1) / (b.trail.length + 1);
        ctx.fillStyle = b.glow || b.color;
        ctx.globalAlpha = ratio * 0.45;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, b.r * ratio * 0.85, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const grad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * 1.45);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.38, b.color);
      grad.addColorStop(0.75, b.glow || b.color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * 1.25, b.r * 0.45, now * 0.015, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const a of skillAnims) {
      const p = Math.min(1, a.t / a.dur);
      const alpha = 1 - Math.pow(p, 1.8);
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = alpha;

      if (a.type === "melee_slash") {
        ctx.translate(a.x, a.y);
        ctx.scale(a.facing, 1);
        const startA = a.isKick ? -0.95 : -0.75;
        const endA = a.isKick ? 0.95 : 0.75;
        const rad = (a.isKick ? 38 : 28) + p * 12;
        ctx.strokeStyle = a.glow;
        ctx.lineWidth = (a.isKick ? 12 : 9) * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(-10, 0, rad, startA, endA); ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5 * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(-8, 0, rad - 2, startA + 0.12, endA - 0.12); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ang = -0.5 + k * 0.34;
          const d0 = 12 + p * 22, d1 = d0 + 14;
          ctx.strokeStyle = a.color; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * d0, Math.sin(ang) * d0);
          ctx.lineTo(Math.cos(ang) * d1, Math.sin(ang) * d1);
          ctx.stroke();
        }
      } else if (a.type === "impact_ring") {
        const r = 8 + p * a.maxR;
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 5 * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(a.x, a.y, r * 0.65, 0, Math.PI * 2); ctx.stroke();
      } else if (a.type === "beam_kame" || a.type === "beam_masenko") {
        const isMasenko = a.type === "beam_masenko";
        const cOuter = isMasenko ? "#f59e0b" : "#0ea5e9";
        const cMid = isMasenko ? "#fde047" : "#38bdf8";
        if (!isMasenko && p < 0.24) {
          // Phase 1: Charge blue orb at hands + swirling arcs
          const cp = p / 0.24;
          const orbR = 8 + cp * 18;
          ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
          for (let k = 0; k < 3; k++) {
            const ang = cp * 8 + k * 2.1;
            ctx.beginPath(); ctx.arc(a.x, a.y, orbR + 10, ang, ang + 1.4); ctx.stroke();
          }
          const cg = ctx.createRadialGradient(a.x, a.y, 2, a.x, a.y, orbR * 1.4);
          cg.addColorStop(0, "#ffffff"); cg.addColorStop(0.5, "#38bdf8"); cg.addColorStop(1, "rgba(14,165,233,0)");
          ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(a.x, a.y, orbR * 1.4, 0, Math.PI * 2); ctx.fill();
        } else {
          // Phase 2 & 3: Full beam + radial spikes + taper
          const bp = isMasenko ? p : (p - 0.24) / 0.76;
          const reach = a.len * Math.min(1, bp * 3.8);
          const ex = a.x + a.facing * reach;
          const w = (isMasenko ? 22 : 34) * (1 - bp * 0.45);
          ctx.strokeStyle = cOuter; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
          ctx.strokeStyle = cMid; ctx.lineWidth = w * 0.62;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = w * 0.28;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
          if (!isMasenko) {
            ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 2.5;
            for (let s = 0; s < 8; s++) {
              const ang = (Math.PI * 2 * s) / 8 + bp * 4;
              ctx.beginPath();
              ctx.moveTo(a.x + Math.cos(ang) * 10, a.y + Math.sin(ang) * 10);
              ctx.lineTo(a.x + Math.cos(ang) * (w * 1.15), a.y + Math.sin(ang) * (w * 1.15));
              ctx.stroke();
            }
          }
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(a.x, a.y, w * 0.68, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex, a.y, w * 0.88, 0, Math.PI * 2); ctx.fill();
        }
      } else if (a.type === "beam_makanko") {
        const reach = a.len * Math.min(1, p * 3.2);
        const ex = a.x + a.facing * reach;
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 10 * (1 - p * 0.35);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
        ctx.strokeStyle = "#d946ef"; ctx.lineWidth = 5;
        ctx.beginPath();
        const steps = 28;
        for (let s = 0; s <= steps; s++) {
          const sx = a.x + a.facing * (reach * s / steps);
          const sy = a.y + Math.sin(s * 0.9 - now * 0.03) * 14;
          if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      } else if (a.type === "solar_flare") {
        if (p < 0.22) {
          // Phase 1: Forehead golden glint
          const r = 6 + (p / 0.22) * 26;
          ctx.fillStyle = "#fef08a";
          ctx.beginPath(); ctx.arc(a.x, a.y - 24, r * 0.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(a.x - r, a.y - 24); ctx.lineTo(a.x + r, a.y - 24); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(a.x, a.y - 24 - r); ctx.lineTo(a.x, a.y - 24 + r); ctx.stroke();
        } else {
          // Phase 2 & 3: 16-ray blinding sun + sparkle particles
          const fp = (p - 0.22) / 0.78;
          const maxR = 230 * Math.min(1, fp * 1.6) + 24;
          const grad = ctx.createRadialGradient(a.x, a.y, 4, a.x, a.y, maxR);
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.35, "rgba(254,240,138,0.9)");
          grad.addColorStop(1, "rgba(250,204,21,0)");
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(a.x, a.y, maxR, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 3.2;
          for (let r = 0; r < 16; r++) {
            const ang = (Math.PI * 2 * r) / 16 + fp * 0.4;
            ctx.beginPath();
            ctx.moveTo(a.x + Math.cos(ang) * 14, a.y + Math.sin(ang) * 14);
            ctx.lineTo(a.x + Math.cos(ang) * maxR, a.y + Math.sin(ang) * maxR);
            ctx.stroke();
          }
        }
      } else if (a.type === "kaioken_punch") {
        // Crimson dash streaks + jagged red-white starburst at endX
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 4;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y + k * 9);
          ctx.lineTo(a.endX + a.facing * 26, a.y + k * 9);
          ctx.stroke();
        }
        if (p >= 0.22) {
          const ip = (p - 0.22) / 0.78;
          const ix = a.endX + a.facing * 42;
          const rad = 22 + ip * 44;
          ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 4.5 * (1 - ip * 0.5);
          for (let s = 0; s < 10; s++) {
            const ang = (Math.PI * 2 * s) / 10;
            ctx.beginPath();
            ctx.moveTo(ix + Math.cos(ang) * 8, a.y + Math.sin(ang) * 8);
            ctx.lineTo(ix + Math.cos(ang) * rad, a.y + Math.sin(ang) * rad);
            ctx.stroke();
          }
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(ix, a.y, 14 * (1 - ip * 0.5), 0, Math.PI * 2); ctx.fill();
        }
      } else if (a.type === "spirit_charge") {
        // Overhead growing Spirit Bomb + rising blue energy motes + ground dust
        const orbY = a.y - 54;
        const r = 6 + p * 34;
        ctx.fillStyle = "rgba(226,232,240,0.45)";
        ctx.beginPath(); ctx.ellipse(a.x - 16 - p * 18, a.y + 30, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(a.x + 16 + p * 18, a.y + 30, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 6; k++) {
          const mx = a.x + Math.sin(k * 1.3 + p * 6) * (36 * (1 - p * 0.6));
          const my = a.y + 20 - p * 74 - k * 5;
          ctx.fillStyle = "#7dd3fc"; ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fill();
        }
        const g = ctx.createRadialGradient(a.x, orbY, 2, a.x, orbY, r * 1.45);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, "#38bdf8"); g.addColorStop(1, "rgba(14,165,233,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, orbY, r * 1.45, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#e0f2fe"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(a.x, orbY, r * 1.25, r * 0.4, p * 8, 0, Math.PI * 2); ctx.stroke();
      } else if (a.type === "spirit_explode") {
        const r = 20 + p * a.maxR;
        const g = ctx.createRadialGradient(a.x, a.y, 4, a.x, a.y, r);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.4, "rgba(56,189,248,0.85)"); g.addColorStop(1, "rgba(14,165,233,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#bae6fd"; ctx.lineWidth = 5 * (1 - p);
        ctx.beginPath(); ctx.arc(a.x, a.y, r * 0.85, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#78350f";
        for (let k = 0; k < 6; k++) {
          const ang = -Math.PI + (Math.PI * k) / 5;
          const rx = a.x + Math.cos(ang) * r * 0.75;
          const ry = a.y + Math.sin(ang) * r * 0.55;
          ctx.fillRect(rx - 4, ry - 4, 8, 8);
        }
      } else if (a.type === "teleport_strike") {
        // Vanish rings -> diagonal cyan streak -> reappear rings + impact burst
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(a.fromX, a.fromY, 24 * (1 - p * 0.4), 8, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#e0f2fe"; ctx.lineWidth = 5 * (1 - p);
        ctx.beginPath(); ctx.moveTo(a.fromX, a.fromY); ctx.lineTo(a.toX, a.toY); ctx.stroke();
        if (p >= 0.35) {
          const ip = (p - 0.35) / 0.65;
          const hx = a.toX + a.facing * 42;
          ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(hx, a.toY, 12 + ip * 36, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(hx, a.toY, 10 * (1 - ip), 0, Math.PI * 2); ctx.fill();
        }
      } else if (a.type === "whistle_wave") {
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const wr = 18 + ((p * 140 + k * 28) % 140);
          ctx.beginPath(); ctx.arc(a.x, a.y, wr, -0.7, 0.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(a.x, a.y, wr, Math.PI - 0.7, Math.PI + 0.7); ctx.stroke();
        }
      } else if (a.type === "bind_rings") {
        const rx = a.x + (a.tx - a.x) * Math.min(1, p * 2.2);
        const ry = a.y + (a.ty - a.y) * Math.min(1, p * 2.2);
        ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(rx, ry); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(rx, ry, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (a.type === "cadic_barrage") {
        const reach = 320 * Math.min(1, p * 2.4);
        const ex = a.x + a.facing * reach;
        const g = ctx.createLinearGradient(a.x, a.y, ex, a.y);
        g.addColorStop(0, "rgba(250,204,21,0.9)"); g.addColorStop(1, "rgba(249,115,22,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 26 * (1 - p * 0.4);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 8 * (1 - p * 0.5);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, a.y); ctx.stroke();
      } else if (a.type === "egg_hatch") {
        ctx.fillStyle = "#ecfdf5";
        ctx.beginPath(); ctx.ellipse(a.x, a.y - 18, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = "#86efac";
        ctx.beginPath(); ctx.arc(a.x, a.y - 18, 18 + p * 36, 0, Math.PI * 2); ctx.stroke();
      } else if (a.type === "choco_ray") {
        ctx.strokeStyle = "#f472b6"; ctx.lineWidth = 8 * (1 - p * 0.4);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.tx, a.ty); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.tx, a.ty); ctx.stroke();
        ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.arc(a.tx, a.ty, 18 + p * 22, 0, Math.PI * 2); ctx.fill();
      } else if (a.type === "mafuba_vortex") {
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 4;
        for (let r = 0; r < 5; r++) {
          const vy = a.ty - 14 - r * 22;
          const vr = 14 + r * 8;
          ctx.beginPath(); ctx.ellipse(a.tx, vy, vr, 6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.strokeStyle = "#86efac"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 34); ctx.lineTo(a.tx, a.ty - 40); ctx.stroke();
      } else if (a.type === "shield_activate" || a.type === "shield_shatter") {
        const isShatter = a.type === "shield_shatter";
        ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 3;
        for (let k = 0; k < 8; k++) {
          const ang = (Math.PI * 2 * k) / 8 + p * 2;
          const d0 = isShatter ? 36 + p * 46 : 64 * (1 - p) + 32;
          ctx.beginPath();
          ctx.moveTo(a.x + Math.cos(ang) * d0, a.y + Math.sin(ang) * d0);
          ctx.lineTo(a.x + Math.cos(ang) * (d0 + 10), a.y + Math.sin(ang) * (d0 + 10));
          ctx.stroke();
        }
      } else if (a.type === "heal_pillar") {
        const g = ctx.createLinearGradient(a.x - 36, a.y, a.x + 36, a.y);
        g.addColorStop(0, "rgba(16,185,129,0)");
        g.addColorStop(0.5, "rgba(74,222,128,0.55)");
        g.addColorStop(1, "rgba(16,185,129,0)");
        ctx.fillStyle = g;
        ctx.fillRect(a.x - 36, a.y - 160, 72, 165);
        ctx.fillStyle = "#bbf7d0";
        ctx.font = "bold 18px sans-serif";
        for (let k = 0; k < 5; k++) {
          const ox = Math.sin(p * 8 + k * 1.4) * 26;
          const oy = -15 - ((p * 110 + k * 28) % 120);
          ctx.fillText("+", a.x + ox - 5, a.y + oy);
        }
      } else if (a.type === "ape_transform") {
        ctx.fillStyle = "rgba(254,240,138,0.85)";
        ctx.beginPath(); ctx.arc(a.x, a.y - 80, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#f97316"; ctx.lineWidth = 6 * (1 - p);
        ctx.beginPath(); ctx.arc(a.x, a.y, 28 + p * 120, 0, Math.PI * 2); ctx.stroke();
      } else if (a.type === "self_destruct") {
        const r = 20 + p * a.maxR;
        const grad = ctx.createRadialGradient(a.x, a.y, 4, a.x, a.y, r);
        grad.addColorStop(0, "rgba(255,255,255,0.95)");
        grad.addColorStop(0.45, "rgba(251,191,36,0.65)");
        grad.addColorStop(0.8, "rgba(239,68,68,0.4)");
        grad.addColorStop(1, "rgba(239,68,68,0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 6 * (1 - p);
        ctx.beginPath(); ctx.arc(a.x, a.y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  SimPcKit.cloud.initSessionOverlay({
    gameId: "dragonsoul",
    gameTitle: "Dragon Soul • Ngọc Rồng v0.2",
    onCloudStateLoaded: (data) => {
      st = makeDefaultChar(); applyCloudState(data); gameReady = true;
      if (!st.created) openCharacterCreatorModal(); else { updateSkillLabels(); spawnMobs(); syncHud(); }
    },
    onPlayOffline: () => {
      const saved = SimPcKit.load("dragonsoul", null);
      st = Object.assign(makeDefaultChar(), saved || {});
      gameReady = true;
      if (!st.created) openCharacterCreatorModal();
      else { const d = getDerivedStats(); hp = d.maxHp; ki = d.maxKi; updateSkillLabels(); spawnMobs(); syncHud(); updateTutorialBanner(); }
    }
  });

  window.addEventListener("beforeunload", () => { flushPendingRewards(); queueCloudSnapshot(true); });
  requestAnimationFrame(loop);
})();
