-- Seed catalog data for MinGo onboarding interests
insert into public.interests (slug, label, icon_name, sort_order)
values
  ('coffee', 'Coffee & Cafes', 'cup.and.saucer.fill', 1),
  ('food', 'Food & Dining', 'fork.knife', 2),
  ('outdoors', 'Outdoors & Hikes', 'figure.hiking', 3),
  ('music', 'Music & Nightlife', 'music.note', 4),
  ('sports', 'Sports & Fitness', 'figure.run', 5),
  ('arts', 'Arts & Culture', 'paintpalette.fill', 6),
  ('learning', 'Workshops & Talks', 'book.fill', 7),
  ('wellness', 'Wellness', 'leaf.fill', 8),
  ('weekend', 'Weekend Getaways', 'car.fill', 9),
  ('adventure', 'Adventure', 'mountain.2.fill', 10),
  ('photography', 'Photography', 'camera.fill', 11),
  ('gaming', 'Games & Hangouts', 'gamecontroller.fill', 12)
on conflict (slug) do update
set label = excluded.label,
    icon_name = excluded.icon_name,
    sort_order = excluded.sort_order;
