-- 이미 만든 D1에 한 번만: npx wrangler d1 execute daeshin-escape --remote --file=migrations_0003_room.sql
ALTER TABLE posters ADD COLUMN room TEXT;
ALTER TABLE posters ADD COLUMN category TEXT;
