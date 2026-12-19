-- SimPC Dragon Soul — 9 Namek Skills Expansion
INSERT INTO dragonsoul.v2_skill_catalog (skill_code, planet_class, name, unlock_sm_req, book_cost_gold)
VALUES
  ('SK-NM-01', 'namek', 'Đấm Demon',        0,       0),
  ('SK-NM-02', 'namek', 'Masenko',          5000,    5000),
  ('SK-NM-03', 'namek', 'Trị Thương',       25000,   20000),
  ('SK-NM-04', 'namek', 'Makankosappo',     200000,  200000),
  ('SK-NM-05', 'namek', 'Đẻ Trứng',         60000,   45000),
  ('SK-NM-06', 'namek', 'Liên Hoàn',        120000,  90000),
  ('SK-NM-07', 'namek', 'Sô Cô La',         300000,  240000),
  ('SK-NM-08', 'namek', 'Khiên Năng Lượng', 150000,  120000),
  ('SK-NM-09', 'namek', 'Ma Phong Ba',      600000,  480000)
ON CONFLICT (skill_code) DO UPDATE SET
  name = EXCLUDED.name,
  unlock_sm_req = EXCLUDED.unlock_sm_req,
  book_cost_gold = EXCLUDED.book_cost_gold;

