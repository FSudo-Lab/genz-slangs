# Gen Archives database

Run these files in the Supabase SQL editor, in order. Each file is safe to run again.

1. `migrations/001_profiles.sql`
2. `migrations/002_categories.sql`
3. `migrations/003_slangs.sql`
4. `migrations/004_notifications.sql`
5. `migrations/005_ads.sql`
6. `migrations/006_demo_admin.sql`
7. `migrations/007_seed_dictionary.sql`
8. `migrations/009_ad_media_bucket.sql`
9. `migrations/010_slang_views.sql`
10. `migrations/011_remove_ad_slots.sql`
11. `migrations/012_quiz.sql`
12. `migrations/013_spelling_bee.sql`
13. `migrations/014_part_of_speech_pronunciation.sql`

Passwords stay in Supabase Auth. This schema does not store them. `006_demo_admin.sql` creates the local demo admin (`admin@genarchives.test`, password `demo1234`, username `archivist`). Signup still cannot create an admin.

`007_seed_dictionary.sql` inserts the demo words. It matches each word to an existing username, and it skips a word that is already stored. The other demo accounts (`kyla.exe` and the rest, password `demo1234`) are created by the API seed, not by this file.

`010_slang_views.sql` adds the `slang_views` table and the `record_slang_view` function the API uses to count views. It sets every word's `views` to its recorded views, so the old demo counts go to 0. If `007_seed_dictionary.sql` is run again later, run `010` again too, so the seeded words don't bring back their demo counts.

`011_remove_ad_slots.sql` removes three ad slots (Home Below Hero, Word Below Related Words, Top 10 Below Rankings). It deletes any ads placed in them (the ads themselves are kept) and stops those slots from being used again.

`012_quiz.sql` adds the `quiz_rounds` table (GA-38 slang quiz) and the `quiz_totals` function the API uses for the quiz leaderboard. A round stores its questions with the answers, so only the API can read it.

`013_spelling_bee.sql` adds the `bee_rooms` table (GA-38 Spelling Bee, online rooms for 2 to 4 players) and the `bee_totals` function the API uses for the Spelling Bee leaderboard. A room stores every turn's word, so only the API can read it.

`014_part_of_speech_pronunciation.sql` adds two optional columns to `slangs` (GA-39): `part_of_speech` (noun, verb, adjective, adverb, interjection or phrase, or empty) and `pronunciation` (up to 60 characters, empty when not given).
