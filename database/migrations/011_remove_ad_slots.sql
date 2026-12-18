-- GA-36: remove three ad slots.
--   home:hero-bottom        Home, Below Hero
--   word:below-related      Word details, Below Related Words
--   leaderboard:below-list  Top 10, Below Rankings
-- Deletes every draft and published placement in those slots (the ads themselves stay),
-- then narrows the allowed slot list so they cannot be used again.
-- Safe to run more than once.

begin;

delete from public.ad_placements
where zone_key in ('home:hero-bottom', 'word:below-related', 'leaderboard:below-list');

alter table public.ad_placements drop constraint if exists ad_placements_zone_check;
alter table public.ad_placements
  add constraint ad_placements_zone_check check (
    zone_key in (
      'archive:above-grid',
      'archive:below-grid',
      'archive:sidebar',
      'leaderboard:above-podium',
      'word:below-hero',
      'word:below-details'
    )
  );

commit;

notify pgrst, 'reload schema';
