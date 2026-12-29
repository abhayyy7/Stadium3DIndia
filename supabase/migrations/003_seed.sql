-- =============================================================================
-- Stadium3D India — Phase 2 Migration 003: Seed Stadiums, Stands & 8 Matches
-- Values match existing js/stadiums/*.js seat IDs and dimensions exactly.
-- =============================================================================

insert into public.stadiums (id, name, short_name, city, capacity, established, description)
values
  (
    'wankhede',
    'Wankhede Stadium',
    'Wankhede',
    'Mumbai, Maharashtra',
    33108,
    1974,
    'Iconic sea-breeze venue in South Mumbai with steep, close-to-the-action stands and the historic Garware Pavilion.'
  ),
  (
    'eden-gardens',
    'Eden Gardens',
    'Eden Gardens',
    'Kolkata, West Bengal',
    68000,
    1864,
    'Historic "Mecca of Indian Cricket" featuring expansive multi-tier bowls, the B.C. Roy Club House, and sweeping sightlines.'
  ),
  (
    'narendra-modi',
    'Narendra Modi Stadium',
    'Narendra Modi',
    'Ahmedabad, Gujarat',
    132000,
    2020,
    'The world''s largest cricket stadium with an unobstructed 360° dual-tier bowl, circular LED roof ring, and grand central pitch.'
  ),
  (
    'chinnaswamy',
    'M. Chinnaswamy Stadium',
    'Chinnaswamy',
    'Bengaluru, Karnataka',
    40000,
    1969,
    'High-scoring Garden City cauldron famous for short boundaries, electric night atmospheres, and close-up lower bowls.'
  )
on conflict (id) do update set
  name = excluded.name,
  short_name = excluded.short_name,
  city = excluded.city,
  capacity = excluded.capacity,
  established = excluded.established,
  description = excluded.description;

-- Stands (IDs match js/stadiums/*.js exactly)
insert into public.stands (stadium_id, id, name, tier, price, color, rows, seats_per_row, has_roof, sort_order)
values
  -- Wankhede
  ('wankhede', 'garware-pavilion', 'Garware Pavilion', 'VIP Pavilion', 8500, '#f59e0b', 7, 22, true, 1),
  ('wankhede', 'sachin-stand', 'Sachin Tendulkar Stand', 'Club Tier', 4500, '#0ea5e9', 9, 28, true, 2),
  ('wankhede', 'north-stand', 'North Stand', 'Lower Bowl', 2200, '#22c55e', 10, 28, true, 3),
  ('wankhede', 'sunil-gavaskar-stand', 'Sunil Gavaskar Stand', 'Upper Deck', 1600, '#a855f7', 10, 28, true, 4),

  -- Eden Gardens
  ('eden-gardens', 'bc-roy-clubhouse', 'B.C. Roy Club House', 'Corporate Box', 9500, '#eab308', 7, 24, true, 1),
  ('eden-gardens', 'block-b-east', 'Block B & C (East)', 'Lower Tier', 3200, '#06b6d4', 11, 32, true, 2),
  ('eden-gardens', 'high-court-end', 'Block F & G (High Court)', 'General Bowl', 1500, '#10b981', 11, 30, true, 3),
  ('eden-gardens', 'block-k-west', 'Block K & L (West)', 'Upper Tier', 2400, '#8b5cf6', 11, 32, true, 4),

  -- Narendra Modi
  ('narendra-modi', 'adani-pavilion', 'Adani Pavilion End', 'President & VIP', 12000, '#f97316', 8, 28, true, 1),
  ('narendra-modi', 'east-lower', 'East Stand', 'Lower Bowl', 3800, '#38bdf8', 12, 34, true, 2),
  ('narendra-modi', 'reliance-end', 'Reliance End', 'Club & Upper', 2800, '#10b981', 12, 32, true, 3),
  ('narendra-modi', 'west-upper', 'West Grand Tier', 'Grand Tier', 1800, '#e11d48', 12, 34, true, 4),

  -- Chinnaswamy
  ('chinnaswamy', 'pavilion-terrace', 'Pavilion Terrace', 'Corporate & VIP', 9000, '#facc15', 7, 22, true, 1),
  ('chinnaswamy', 'p1-stand', 'P1 & Corporate Stand', 'Club Tier', 4800, '#ef4444', 9, 26, true, 2),
  ('chinnaswamy', 'beml-stand', 'B & C Lower Bowl', 'Lower Bowl', 2300, '#22c55e', 10, 28, true, 3),
  ('chinnaswamy', 'west-upper', 'D & E Upper Stand', 'Upper Deck', 1700, '#38bdf8', 10, 28, true, 4)
on conflict (stadium_id, id) do update set
  name = excluded.name,
  tier = excluded.tier,
  price = excluded.price,
  color = excluded.color,
  rows = excluded.rows,
  seats_per_row = excluded.seats_per_row,
  has_roof = excluded.has_roof,
  sort_order = excluded.sort_order;

-- 8 Sample Upcoming Matches (2 per stadium)
insert into public.matches (id, stadium_id, title, team_home, team_away, format, match_date, status)
values
  ('wankhede-m1', 'wankhede', 'Mumbai vs Chennai — T20 Night Clash', 'Mumbai', 'Chennai', 'T20', '2027-04-18T14:00:00Z', 'upcoming'),
  ('wankhede-m2', 'wankhede', 'Mumbai vs Bengaluru — Marine Drive Derby', 'Mumbai', 'Bengaluru', 'T20', '2027-04-29T14:00:00Z', 'upcoming'),

  ('eden-m1', 'eden-gardens', 'Kolkata vs Bengaluru — Evening Thriller', 'Kolkata', 'Bengaluru', 'T20', '2027-04-26T14:00:00Z', 'upcoming'),
  ('eden-m2', 'eden-gardens', 'Kolkata vs Mumbai — Eastern Classic', 'Kolkata', 'Mumbai', 'T20', '2027-05-05T14:00:00Z', 'upcoming'),

  ('modi-m1', 'narendra-modi', 'Gujarat vs Hyderabad — Grand Finale Preview', 'Gujarat', 'Hyderabad', 'T20', '2027-05-03T14:00:00Z', 'upcoming'),
  ('modi-m2', 'narendra-modi', 'India vs Australia — ODI Series Opener', 'India', 'Australia', 'ODI', '2027-05-16T08:00:00Z', 'upcoming'),

  ('chinnaswamy-m1', 'chinnaswamy', 'Bengaluru vs Mumbai — Garden City Clash', 'Bengaluru', 'Mumbai', 'T20', '2027-04-23T14:00:00Z', 'upcoming'),
  ('chinnaswamy-m2', 'chinnaswamy', 'Bengaluru vs Chennai — Southern Showdown', 'Bengaluru', 'Chennai', 'T20', '2027-05-09T14:00:00Z', 'upcoming')
on conflict (id) do update set
  stadium_id = excluded.stadium_id,
  title = excluded.title,
  team_home = excluded.team_home,
  team_away = excluded.team_away,
  format = excluded.format,
  match_date = excluded.match_date,
  status = excluded.status;
