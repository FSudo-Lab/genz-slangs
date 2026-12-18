-- Public Storage bucket for ad images, GIFs and videos (GA-34).
-- The API uploads with the service key, so no insert/update/delete policies are needed:
-- browsers can only read files through the public URL, never write them.
-- Limits match the API: 10 MB, PNG/JPG/GIF/WebP/MP4/WebM (no SVG, which can carry scripts).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ad-media',
  'ad-media',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
