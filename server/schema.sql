CREATE TABLE IF NOT EXISTS records (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  rid       TEXT UNIQUE,            -- 학생 기기가 붙인 기록 번호 (다시 보내도 한 번만 저장)
  recv_at   TEXT NOT NULL,
  type      TEXT, sid TEXT, name TEXT, grp TEXT,
  zone      TEXT, zone_name TEXT, item TEXT,
  pts       INTEGER, total INTEGER, sec INTEGER,
  code      TEXT, manual INTEGER, at TEXT, proof TEXT,
  synced    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_rec_synced ON records(synced, id);
CREATE INDEX IF NOT EXISTS idx_rec_sid ON records(sid);
CREATE INDEX IF NOT EXISTS idx_rec_type ON records(type, zone);

-- 포스터: 관리자가 올린 사진 → AI 초안 → 선생님 검수 → 게임에 올리기
CREATE TABLE IF NOT EXISTS posters (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  zone       TEXT NOT NULL,
  room       TEXT,                            -- 전시된 교실 (questions.js rooms 의 id)
  category   TEXT,                            -- club | contest | class | personal
  status     TEXT NOT NULL DEFAULT 'draft',   -- analyzing | draft | published
  title TEXT, team TEXT, summary TEXT,
  points     TEXT NOT NULL DEFAULT '[]',      -- JSON 배열
  quizzes    TEXT NOT NULL DEFAULT '[]',      -- JSON 배열 (questions.js 문제 형식)
  code       TEXT,                            -- 포스터에 붙일 숨은 코드
  unreadable INTEGER NOT NULL DEFAULT 0,
  file TEXT, thumb TEXT,                      -- thumb: 미리보기 JPEG base64 (긴 변 600)
  view TEXT,                                  -- view: 학생이 확대해 읽는 사진 (긴 변 1400)
  sort INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TEXT, updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_poster_zone ON posters(status, zone, sort);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
