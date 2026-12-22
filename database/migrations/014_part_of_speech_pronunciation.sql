-- GA-39: optional part of speech and pronunciation on each slang entry.
-- Run after 003_slangs.sql. Safe to run again.

alter table public.slangs
  add column if not exists part_of_speech text,
  add column if not exists pronunciation text not null default '';

alter table public.slangs drop constraint if exists slangs_part_of_speech_check;
alter table public.slangs
  add constraint slangs_part_of_speech_check
  check (part_of_speech is null or part_of_speech in ('noun', 'verb', 'adjective', 'adverb', 'interjection', 'phrase'));

alter table public.slangs drop constraint if exists slangs_pronunciation_check;
alter table public.slangs
  add constraint slangs_pronunciation_check check (char_length(pronunciation) <= 60);

notify pgrst, 'reload schema';
