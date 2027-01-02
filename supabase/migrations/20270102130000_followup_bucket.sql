-- Public Storage bucket for carded guestbook follow-up videos.
--
-- The follow-up runner (src/lib/builder/endcard.ts) uploads each
-- finished follow-up MP4 — generated video + the agent's 5-second end
-- card — to this bucket at `<jobId>.mp4` with the service-role client,
-- and stores the public URL on the job. Guests reach the video through
-- their unguessable watch-token page, and the bucket is public-read so
-- the <video> on that page can stream it without signed URLs.

insert into storage.buckets (id, name, public)
values ('followups', 'followups', true)
on conflict (id) do nothing;

-- Public read for objects in the followups bucket (idempotent: drop
-- any earlier policy of the same name first).
drop policy if exists "followups_public_read" on storage.objects;

create policy "followups_public_read"
  on storage.objects
  for select
  using (bucket_id = 'followups');
