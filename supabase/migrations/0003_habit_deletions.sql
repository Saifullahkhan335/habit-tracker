-- Deleting a habit keeps its row as a tombstone (deleted_at set) instead of
-- removing it. The client's merge is a union of local and remote rows by id,
-- so a row that simply vanished from Supabase would be restored from any
-- other device's local cache on its next pull — a tombstone is what actually
-- tells that device the habit is gone.
--
-- The habit's logs are deleted outright: nothing needs to learn about them
-- individually once the habit itself is tombstoned.

alter table public.habits add column if not exists deleted_at timestamptz;
