-- SimPC Dragon Soul — Earth 7-Skill Expansion (adds SK-TD-07 Dịch Chuyển Tức Thời)
INSERT INTO dragonsoul.v2_skill_catalog (skill_code, planet_class, name, unlock_sm_req, book_cost_gold)
VALUES
  ('SK-TD-05', 'earth', 'Đấm Kaioken',           50000,   40000),
  ('SK-TD-06', 'earth', 'Khiên Năng Lượng',      150000,  120000),
  ('SK-TD-07', 'earth', 'Dịch Chuyển Tức Thời',  450000,  350000)
ON CONFLICT (skill_code) DO UPDATE SET
  name = EXCLUDED.name,
  unlock_sm_req = EXCLUDED.unlock_sm_req,
  book_cost_gold = EXCLUDED.book_cost_gold;
