-- 이미 만든 D1에 한 번만 실행: npx wrangler d1 execute daeshin-escape --remote --file=migrations_0002_view.sql
ALTER TABLE posters ADD COLUMN view TEXT;
