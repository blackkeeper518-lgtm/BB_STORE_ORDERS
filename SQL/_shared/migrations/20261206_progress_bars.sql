-- ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
-- ⭐⭐⭐V14 · PROGRESS BAR CATALOG · 76 NEON STYLES
-- รันใน ROOM 04 / Vault project ก่อนเปิดตัวเลือกใน Appearance Control Room
-- ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
create table if not exists public.app_progress_bars (
  id text primary key,
  name text not null,
  category text not null,
  css_class text not null,
  sort_order int4 not null,
  is_active boolean not null default true
);

create table if not exists public.appearance_settings (
  id integer primary key default 1,
  active_progress_bar_id text default 'pb-01',
  updated_at timestamptz not null default now()
);
alter table public.appearance_settings add column if not exists active_progress_bar_id text default 'pb-01';
insert into public.appearance_settings (id, active_progress_bar_id) values (1, 'pb-01') on conflict (id) do nothing;

insert into public.app_progress_bars (id, name, category, css_class, sort_order) values
('pb-01', 'Neon Plasma Beam', 'NEON', 'pb-01', 1),
('pb-02', 'Hyperion Core Glow', 'NEON', 'pb-02', 2),
('pb-03', 'Laser Edge Pulse', 'NEON', 'pb-03', 3),
('pb-04', 'Sakura Cyber Trail', 'NEON', 'pb-04', 4),
('pb-05', 'Dual Tone Overdrive', 'NEON', 'pb-05', 5),
('pb-06', 'Plasma Surge Wave', 'NEON', 'pb-06', 6),
('pb-07', 'Electric Arc Line', 'NEON', 'pb-07', 7),
('pb-08', 'Phantom Aurora Beam', 'NEON', 'pb-08', 8),
('pb-09', 'Solar Flare Streak', 'NEON', 'pb-09', 9),
('pb-10', 'Quantum Photon Rail', 'NEON', 'pb-10', 10),
('pb-11', 'Crimson Overcharge', 'NEON', 'pb-11', 11),
('pb-12', 'Ultraviolet Stream', 'NEON', 'pb-12', 12),
('pb-13', 'Liquid Neon Flow', 'NEON', 'pb-13', 13),
('pb-14', 'Hot Tip Comet', 'NEON', 'pb-14', 14),
('pb-15', 'Supernova Flash', 'NEON', 'pb-15', 15),
('pb-16', 'Cyber Segmented Micro', 'BLOCKS', 'pb-16', 16),
('pb-17', 'Heavy Armor Blocks', 'BLOCKS', 'pb-17', 17),
('pb-18', 'Tactical Grid Cells', 'BLOCKS', 'pb-18', 18),
('pb-19', 'Slanted Mech Bricks', 'BLOCKS', 'pb-19', 19),
('pb-20', 'Nano Chip Array', 'BLOCKS', 'pb-20', 20),
('pb-21', 'Energy Cell Bars', 'BLOCKS', 'pb-21', 21),
('pb-22', 'Data Packet Chunks', 'BLOCKS', 'pb-22', 22),
('pb-23', 'Cyberpunk Bricks', 'BLOCKS', 'pb-23', 23),
('pb-24', 'Reactor Fuel Rods', 'BLOCKS', 'pb-24', 24),
('pb-25', 'Stealth Dash Line', 'BLOCKS', 'pb-25', 25),
('pb-26', 'Twin Rail Segments', 'BLOCKS', 'pb-26', 26),
('pb-27', 'Pixel Fortress', 'BLOCKS', 'pb-27', 27),
('pb-28', 'Holo Brick Pulse', 'BLOCKS', 'pb-28', 28),
('pb-29', 'Modular Frame Bar', 'BLOCKS', 'pb-29', 29),
('pb-30', 'Titan Shield Gauge', 'BLOCKS', 'pb-30', 30),
('pb-31', 'LED Dot Matrix Fine', 'MATRIX', 'pb-31', 31),
('pb-32', 'LED Dot Matrix Bold', 'MATRIX', 'pb-32', 32),
('pb-33', 'Dual Row LED Strip', 'MATRIX', 'pb-33', 33),
('pb-34', 'Digital Rain Dots', 'MATRIX', 'pb-34', 34),
('pb-35', 'Micro Pinhead Array', 'MATRIX', 'pb-35', 35),
('pb-36', 'Strobe Dot Beacon', 'MATRIX', 'pb-36', 36),
('pb-37', 'Diamond Grid Matrix', 'MATRIX', 'pb-37', 37),
('pb-38', 'Crosshair Dot Rail', 'MATRIX', 'pb-38', 38),
('pb-39', 'Binary Dot Code', 'MATRIX', 'pb-39', 39),
('pb-40', 'Orbit Dot Trail', 'MATRIX', 'pb-40', 40),
('pb-41', 'Neon Honeycomb', 'MATRIX', 'pb-41', 41),
('pb-42', 'Radar Dot Sweep', 'MATRIX', 'pb-42', 42),
('pb-43', 'Cyber Hazard Stripes', 'STRIPED', 'pb-43', 43),
('pb-44', 'Reverse Barber Pole', 'STRIPED', 'pb-44', 44),
('pb-45', 'High Speed Chevron', 'STRIPED', 'pb-45', 45),
('pb-46', 'Caution Tape Glow', 'STRIPED', 'pb-46', 46),
('pb-47', 'Warp Drive Streaks', 'STRIPED', 'pb-47', 47),
('pb-48', 'Diagonal Neon Mesh', 'STRIPED', 'pb-48', 48),
('pb-49', 'Turbo Boost Stripes', 'STRIPED', 'pb-49', 49),
('pb-50', 'Laser Hatching', 'STRIPED', 'pb-50', 50),
('pb-51', 'Hyper Speed Lines', 'STRIPED', 'pb-51', 51),
('pb-52', 'Kinetic Zebra', 'STRIPED', 'pb-52', 52),
('pb-53', 'Flux Capacitor Flow', 'STRIPED', 'pb-53', 53),
('pb-54', 'Sonic Boom Stripes', 'STRIPED', 'pb-54', 54),
('pb-55', 'KITT Knight Scanner', 'SCANNER', 'pb-55', 55),
('pb-56', 'White Hot Shimmer', 'SCANNER', 'pb-56', 56),
('pb-57', 'Radar Ping Wave', 'SCANNER', 'pb-57', 57),
('pb-58', 'Cyber Glint Sweep', 'SCANNER', 'pb-58', 58),
('pb-59', 'Holo Lens Flare', 'SCANNER', 'pb-59', 59),
('pb-60', 'Biometric Scan Line', 'SCANNER', 'pb-60', 60),
('pb-61', 'X-Ray Pulse Beam', 'SCANNER', 'pb-61', 61),
('pb-62', 'Prism Light Sweep', 'SCANNER', 'pb-62', 62),
('pb-63', 'Ghost Trail Echo', 'SCANNER', 'pb-63', 63),
('pb-64', 'Laser Sight Lock', 'SCANNER', 'pb-64', 64),
('pb-65', 'Photon Torpedo', 'SCANNER', 'pb-65', 65),
('pb-66', 'Data Sync Ripple', 'SCANNER', 'pb-66', 66),
('pb-67', 'Cyber Glitch Flicker', 'HUD', 'pb-67', 67),
('pb-68', 'HUD Target Brackets', 'HUD', 'pb-68', 68),
('pb-69', 'Dual Split Center', 'HUD', 'pb-69', 69),
('pb-70', 'Equalizer Audio Wave', 'HUD', 'pb-70', 70),
('pb-71', 'Heartbeat Monitor', 'HUD', 'pb-71', 71),
('pb-72', 'Neural Link Synapse', 'HUD', 'pb-72', 72),
('pb-73', 'Matrix Code Stream', 'HUD', 'pb-73', 73),
('pb-74', 'Overclocked Voltage', 'HUD', 'pb-74', 74),
('pb-75', 'Stealth Recon Wire', 'HUD', 'pb-75', 75),
('pb-76', 'BB STORE Ultimate', 'HUD', 'pb-76', 76)
on conflict (id) do update set name = excluded.name, category = excluded.category, css_class = excluded.css_class, sort_order = excluded.sort_order, is_active = true;

create index if not exists app_progress_bars_active_order_idx on public.app_progress_bars (is_active, sort_order);
alter table public.app_progress_bars enable row level security;
alter table public.appearance_settings enable row level security;
drop policy if exists app_progress_bars_public_read on public.app_progress_bars;
create policy app_progress_bars_public_read on public.app_progress_bars for select to anon, authenticated using (is_active = true);
drop policy if exists appearance_settings_public_read on public.appearance_settings;
create policy appearance_settings_public_read on public.appearance_settings for select to anon, authenticated using (true);
notify pgrst, 'reload schema';
