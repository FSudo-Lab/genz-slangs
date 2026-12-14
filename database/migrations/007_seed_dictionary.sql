-- Demo dictionary: approved, pending, and rejected words.
-- Looks up each author by username. Skips a word when that slug is already stored.
-- Run after 006_demo_admin.sql. Safe to run again.

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'rizz',
  'Rizz',
  'Short for charisma. The ability to charm or attract someone with your style and personality.',
  'Bro walked in and had the whole room smiling. Unspoken rizz.',
  'Popularized by streamer Kai Cenat around 2021–2022; Oxford''s 2023 Word of the Year.',
  category.id,
  author.id,
  'approved',
  4820,
  '2026-09-05T09:00:00Z'::timestamptz,
  '2026-09-06T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'kyla.exe'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'rizz');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'no-cap',
  'No Cap',
  'No lie. Used to stress that you''re being honest.',
  'That exam was the hardest of my life, no cap.',
  'From ''cap'' meaning lie, which grew out of Black American English and hip-hop.',
  category.id,
  author.id,
  'approved',
  4210,
  '2026-09-07T10:00:00Z'::timestamptz,
  '2026-09-08T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'migs_codes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'no-cap');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'bet',
  'Bet',
  'Okay, sure, deal. Also used to confirm a plan or accept a challenge.',
  '"Meet at 7?" "Bet."',
  'Rooted in AAVE, a short form of ''you can bet on it''.',
  category.id,
  author.id,
  'approved',
  3980,
  '2026-09-10T11:00:00Z'::timestamptz,
  '2026-09-11T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'kyla.exe'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'bet');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'slay',
  'Slay',
  'To do something exceptionally well, especially with confidence or style.',
  'She walked in with that fit and absolutely slayed.',
  'Originated in ballroom and drag culture before going mainstream.',
  category.id,
  author.id,
  'approved',
  3650,
  '2026-09-13T12:00:00Z'::timestamptz,
  '2026-09-14T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'aly.vibes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'slay');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'delulu',
  'Delulu',
  'Short for delusional. Playfully believing in an unlikely outcome, usually in romance.',
  'I''m delulu but I think he''s gonna text me back today.',
  'K-pop fandom slang; went viral on TikTok.',
  category.id,
  author.id,
  'approved',
  3420,
  '2026-09-15T13:00:00Z'::timestamptz,
  '2026-09-16T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'aly.vibes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Relationships'
  and not exists (select 1 from public.slangs existing where existing.slug = 'delulu');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'sus',
  'Sus',
  'Short for suspicious. Acting shady or untrustworthy.',
  'Why is he suddenly being nice? That''s sus.',
  'Boosted by the game Among Us in 2020.',
  category.id,
  author.id,
  'approved',
  3300,
  '2026-09-17T14:00:00Z'::timestamptz,
  '2026-09-18T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'migs_codes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Gaming'
  and not exists (select 1 from public.slangs existing where existing.slug = 'sus');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'bussin',
  'Bussin',
  'Extremely good, usually about food.',
  'Tita''s sinigang is bussin fr.',
  'AAVE; spread through TikTok food videos.',
  category.id,
  author.id,
  'approved',
  2870,
  '2026-09-20T15:00:00Z'::timestamptz,
  '2026-09-21T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'jbthegoat'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'bussin');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'mid',
  'Mid',
  'Average or underwhelming. Not good, not bad, just meh.',
  'The movie everyone hyped was honestly mid.',
  'Internet slang that exploded in 2022.',
  category.id,
  author.id,
  'approved',
  2760,
  '2026-09-25T16:00:00Z'::timestamptz,
  '2026-09-26T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'nina.nocap'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'mid');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'cooked',
  'Cooked',
  'In big trouble, or doomed. Also used when someone is out of luck.',
  'I haven''t started the thesis and it''s due Friday. I''m cooked.',
  'Gaming and streaming communities; widespread by 2023.',
  category.id,
  author.id,
  'approved',
  2540,
  '2026-11-26T09:00:00Z'::timestamptz,
  '2026-11-27T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'zed_cooked'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'cooked');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'aura',
  'Aura',
  'The overall vibe or presence a person gives off. You can gain or lose aura points.',
  'Tripped in front of everyone, minus 1000 aura.',
  'Internet meme culture; ''aura points'' trend of 2023–2024.',
  category.id,
  author.id,
  'approved',
  2480,
  '2026-10-05T10:00:00Z'::timestamptz,
  '2026-10-06T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'carlito'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'aura');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'ate',
  'Ate',
  'Did an amazing job. Often paired with ''and left no crumbs''.',
  'That performance? She ate and left no crumbs.',
  'Ballroom and drag culture slang.',
  category.id,
  author.id,
  'approved',
  2210,
  '2026-10-09T11:00:00Z'::timestamptz,
  '2026-10-10T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'aly.vibes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'ate');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'lowkey',
  'Lowkey',
  'Somewhat, quietly, or secretly.',
  'I lowkey want to skip the party and sleep.',
  'Evolved from AAVE; opposite is ''highkey''.',
  category.id,
  author.id,
  'approved',
  2130,
  '2026-10-15T12:00:00Z'::timestamptz,
  '2026-10-16T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'bea_lowkey'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'lowkey');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'highkey',
  'Highkey',
  'Very much; openly or without hiding it.',
  'I highkey love this song.',
  'Counterpart of ''lowkey''.',
  category.id,
  author.id,
  'approved',
  1760,
  '2026-10-17T13:00:00Z'::timestamptz,
  '2026-10-18T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'bea_lowkey'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'highkey');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'ick',
  'Ick',
  'A sudden feeling of disgust toward someone you were attracted to, caused by a small thing.',
  'He chewed with his mouth open and I got the ick.',
  'Popularized by reality shows and TikTok around 2020.',
  category.id,
  author.id,
  'approved',
  2390,
  '2026-10-20T14:00:00Z'::timestamptz,
  '2026-10-21T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'nina.nocap'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Relationships'
  and not exists (select 1 from public.slangs existing where existing.slug = 'ick');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'touch-grass',
  'Touch Grass',
  'A nudge to go outside and get off the internet.',
  'You''ve been arguing online for six hours. Go touch grass.',
  'Gaming and online communities.',
  category.id,
  author.id,
  'approved',
  2040,
  '2026-10-23T15:00:00Z'::timestamptz,
  '2026-10-24T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'carlito'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'touch-grass');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'main-character-energy',
  'Main Character Energy',
  'Acting like the star of your own story: confident and unapologetic.',
  'Walking to class with headphones on, main character energy.',
  'TikTok trend starting 2020.',
  category.id,
  author.id,
  'approved',
  2280,
  '2026-10-25T16:00:00Z'::timestamptz,
  '2026-10-26T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'kyla.exe'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'main-character-energy');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'its-giving',
  'It''s Giving',
  'Describes something that gives off a specific vibe or feeling.',
  'That outfit? It''s giving old money.',
  'Ballroom culture; mainstream on Twitter and TikTok around 2021.',
  category.id,
  author.id,
  'approved',
  1960,
  '2026-10-27T09:00:00Z'::timestamptz,
  '2026-10-28T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'aly.vibes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'its-giving');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'goated',
  'Goated',
  'Greatest of all time. Used to praise someone or something.',
  'Messi is goated, no debate.',
  'Acronym GOAT turned into a verb or adjective.',
  category.id,
  author.id,
  'approved',
  2590,
  '2026-10-29T10:00:00Z'::timestamptz,
  '2026-10-30T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'jbthegoat'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'goated');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'based',
  'Based',
  'Being yourself and confident in your opinions, regardless of what others think.',
  'He said it to their face. Based.',
  'Started on 4chan and Twitter; meaning shifted over time.',
  category.id,
  author.id,
  'approved',
  1500,
  '2026-11-29T11:00:00Z'::timestamptz,
  '2026-11-30T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'zed_cooked'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'based');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'glow-up',
  'Glow Up',
  'A major positive transformation in looks, confidence, or life.',
  'She came back from summer with a total glow up.',
  'Popularized through makeover videos on YouTube.',
  category.id,
  author.id,
  'approved',
  1850,
  '2026-10-31T12:00:00Z'::timestamptz,
  '2026-11-01T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'nina.nocap'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'glow-up');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'rent-free',
  'Rent Free',
  'When something lives in your head constantly without you wanting it to.',
  'That song has lived in my head rent free all week.',
  'Twitter and TikTok phrase, ''living rent free in my head''.',
  category.id,
  author.id,
  'approved',
  1420,
  '2026-11-04T13:00:00Z'::timestamptz,
  '2026-11-05T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'carlito'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'rent-free');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'brainrot',
  'Brainrot',
  'Low-quality, overly repetitive online content that rots your attention span, or the state of being consumed by it.',
  'I''ve watched 200 shorts today, brainrot is real.',
  'Chosen as Oxford Word of the Year 2024.',
  category.id,
  author.id,
  'approved',
  3150,
  '2026-11-14T14:00:00Z'::timestamptz,
  '2026-11-15T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'zed_cooked'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'brainrot');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'npc',
  'NPC',
  'Someone acting like a background character, repeating the same lines or behaviors.',
  'He says the exact same thing every morning. Total NPC.',
  'From video game ''non-player character''.',
  category.id,
  author.id,
  'approved',
  1380,
  '2026-11-06T15:00:00Z'::timestamptz,
  '2026-11-07T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'migs_codes'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Gaming'
  and not exists (select 1 from public.slangs existing where existing.slug = 'npc');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'locked-in',
  'Locked In',
  'Fully focused and determined on a task.',
  'Finals week, I''m locked in.',
  'Sports and gaming slang that spread widely in 2024.',
  category.id,
  author.id,
  'approved',
  1670,
  '2026-11-22T16:00:00Z'::timestamptz,
  '2026-11-23T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'ren.ph'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Vibes'
  and not exists (select 1 from public.slangs existing where existing.slug = 'locked-in');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'chronically-online',
  'Chronically Online',
  'Someone who spends so much time on the internet that they lose touch with real life.',
  'Referencing a meme at the family dinner? Chronically online.',
  'Twitter slang.',
  category.id,
  author.id,
  'approved',
  1290,
  '2026-11-09T09:00:00Z'::timestamptz,
  '2026-11-10T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'bea_lowkey'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'chronically-online');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'understood-the-assignment',
  'Understood the Assignment',
  'Did exactly what was needed, and did it perfectly.',
  'The cake design was on theme. She understood the assignment.',
  'Social media praise phrase, 2020s.',
  category.id,
  author.id,
  'approved',
  1120,
  '2026-11-11T10:00:00Z'::timestamptz,
  '2026-11-12T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'kyla.exe'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Compliments'
  and not exists (select 1 from public.slangs existing where existing.slug = 'understood-the-assignment');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'charot',
  'Charot',
  'Just kidding. A playful way to take back something you said.',
  'I''m single now. Charot!',
  'Filipino gay lingo (Swardspeak) that went mainstream.',
  category.id,
  author.id,
  'approved',
  2910,
  '2026-10-13T11:00:00Z'::timestamptz,
  '2026-10-14T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'ren.ph'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Pinoy'
  and not exists (select 1 from public.slangs existing where existing.slug = 'charot');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'lodi',
  'Lodi',
  'Idol, spelled backwards. Used to praise someone you admire.',
  'You''re so good, lodi!',
  'Filipino slang from reversing syllables (''idol'').',
  category.id,
  author.id,
  'approved',
  2660,
  '2026-10-14T12:00:00Z'::timestamptz,
  '2026-10-15T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'jbthegoat'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Pinoy'
  and not exists (select 1 from public.slangs existing where existing.slug = 'lodi');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'petmalu',
  'Petmalu',
  'Awesome or impressive. Comes from ''malupit'', spelled in syllable-reverse.',
  'Your edit is petmalu, boss!',
  'Filipino syllable-reversal slang that peaked around 2016.',
  category.id,
  author.id,
  'approved',
  1980,
  '2026-10-16T13:00:00Z'::timestamptz,
  '2026-10-17T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'carlito'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Pinoy'
  and not exists (select 1 from public.slangs existing where existing.slug = 'petmalu');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'sana-all',
  'Sana All',
  'Wishing you also had what someone else has.',
  'Bes got a new phone? Sana all.',
  'Filipino social media phrase that went viral around 2020.',
  category.id,
  author.id,
  'approved',
  3480,
  '2026-10-19T14:00:00Z'::timestamptz,
  '2026-10-20T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'bea_lowkey'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Pinoy'
  and not exists (select 1 from public.slangs existing where existing.slug = 'sana-all');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'werpa',
  'Werpa',
  'Power, spelled in syllable-reverse. Used to hype someone up.',
  'Your werpa today is unreal!',
  'Filipino syllable-reversal slang.',
  category.id,
  author.id,
  'approved',
  940,
  '2026-12-02T15:00:00Z'::timestamptz,
  '2026-12-03T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'zed_cooked'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Pinoy'
  and not exists (select 1 from public.slangs existing where existing.slug = 'werpa');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'sigma',
  'Sigma',
  'A self-reliant, independent person who doesn''t follow the crowd.',
  'He studies alone and ignores the drama. Sigma behavior.',
  'Spun out of ''sigma male'' internet memes, now mostly used ironically.',
  category.id,
  author.id,
  'approved',
  1210,
  '2026-11-18T16:00:00Z'::timestamptz,
  '2026-11-19T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'tin.dev'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'sigma');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'yeet',
  'Yeet',
  'To throw something with force, or an exclamation of excitement.',
  'I yeeted my bag onto the couch and fell asleep.',
  'Started in dance and meme culture around 2014; spread widely on Vine.',
  category.id,
  author.id,
  'approved',
  1090,
  '2026-11-20T09:00:00Z'::timestamptz,
  '2026-11-21T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'tin.dev'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'yeet');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'hugot',
  'Hugot',
  'Words drawn from deep emotions, usually about love or heartbreak.',
  'Ate is posting hugot lines in her caption again.',
  'Filipino pop culture; ''hugot lines'' craze after 2014.',
  category.id,
  author.id,
  'approved',
  1750,
  '2026-10-21T10:00:00Z'::timestamptz,
  '2026-10-22T15:00:00Z'::timestamptz,
  reviewer.id,
  null
from public.categories category
join public.profiles author on author.username = 'nina.nocap'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Pinoy'
  and not exists (select 1 from public.slangs existing where existing.slug = 'hugot');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'fanum-tax',
  'Fanum Tax',
  'Playfully taking a bite or share of a friend''s food.',
  'Gonna need to fanum tax your fries.',
  'Named after streamer Fanum; spread through his friend group''s streams.',
  category.id,
  author.id,
  'pending',
  0,
  '2026-12-13T09:00:00Z'::timestamptz,
  null,
  null,
  null
from public.categories category
join public.profiles author on author.username = 'kyla.exe'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'fanum-tax');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'pookie',
  'Pookie',
  'A term of endearment for someone you care about.',
  'Good morning pookie!',
  'Social media pet name, 2023.',
  category.id,
  author.id,
  'pending',
  0,
  '2026-12-14T10:00:00Z'::timestamptz,
  null,
  null,
  null
from public.categories category
join public.profiles author on author.username = 'ren.ph'
where category.name = 'Relationships'
  and not exists (select 1 from public.slangs existing where existing.slug = 'pookie');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'mewing',
  'Mewing',
  'Pressing your tongue to the roof of your mouth to supposedly sharpen your jawline; also used jokingly.',
  'He''s been mewing since morning for the group photo.',
  'Popularized by TikTok trends in 2023.',
  category.id,
  author.id,
  'pending',
  0,
  '2026-12-12T11:00:00Z'::timestamptz,
  null,
  null,
  null
from public.categories category
join public.profiles author on author.username = 'zed_cooked'
where category.name = 'Internet'
  and not exists (select 1 from public.slangs existing where existing.slug = 'mewing');

insert into public.slangs (
  slug, word, meaning, example, origin, category_id, author_id,
  status, views, created_at, reviewed_at, reviewed_by, rejection_reason
)
select
  'banana-tuesday',
  'Banana Tuesday',
  'When everything goes wrong on a Tuesday.',
  'Banana Tuesday again, my laptop died.',
  'Made up by me and my friends.',
  category.id,
  author.id,
  'rejected',
  0,
  '2026-12-09T09:00:00Z'::timestamptz,
  '2026-12-10T15:00:00Z'::timestamptz,
  reviewer.id,
  'This isn''t widely used outside your friend group yet. Please add a source or examples from social media, then resubmit.'
from public.categories category
join public.profiles author on author.username = 'bea_lowkey'
join public.profiles reviewer on reviewer.username = 'archivist'
where category.name = 'Other'
  and not exists (select 1 from public.slangs existing where existing.slug = 'banana-tuesday');

delete from public.notifications as notice
using public.slangs as slang
where notice.slang_id = slang.id
  and slang.slug in ('rizz', 'no-cap', 'bet', 'slay', 'delulu', 'sus', 'bussin', 'mid', 'cooked', 'aura', 'ate', 'lowkey', 'highkey', 'ick', 'touch-grass', 'main-character-energy', 'its-giving', 'goated', 'based', 'glow-up', 'rent-free', 'brainrot', 'npc', 'locked-in', 'chronically-online', 'understood-the-assignment', 'charot', 'lodi', 'petmalu', 'sana-all', 'werpa', 'sigma', 'yeet', 'hugot', 'fanum-tax', 'pookie', 'mewing', 'banana-tuesday')
  and notice.type = 'submitted'
  and slang.status in ('approved', 'rejected');
