# 대신고 성과공유회 방탈출 — 개발 인수인계

2026 대전대신고등학교 성과공유회(참가 약 700명, A/B 두 조)에서 학생들이 **자기 휴대폰·아이패드**로 하는 방탈출 게임입니다.
학교 3D 배치도에서 존을 눌러 들어가, 그 존에 전시된 **포스터 속 단서**로 문제를 풀고 존마다 다른 자물쇠를 열어 탈출합니다.
돌발 미션, 포스터 숨은 코드, 발표 코드, 인기 포스터 투표, 미니게임, **QR 협동 미션**으로 **점수**를 모으고, 기록은 구글 시트로 모입니다.

> **700명 동시 진행 구조 (2026-12 추가)** — 혼자 하는 미션은 전부 각자 폰에서, 같이 하는 미션만 QR로 서버의 작은 방에 잠깐 들어갔다가 결과만 들고 나옵니다.
> 서버(Cloudflare Workers, `server/`)는 협동 방과 기록 저장만 맡고, 기록은 1분마다 구글 시트로 한 번에 복사됩니다.
> 서버가 안 닿으면 협동 미션은 **QR 교환 모드**(서로 QR을 찍어 조각 모으기)로 인터넷 없이 끝납니다.
> 설계와 근거: [`docs/시스템설계_700명.md`](docs/시스템설계_700명.md) · 배포 순서: [9-1장](#9-1-게임-서버-배포-cloudflare)

- 미리보기 (예시 데이터, 기록 전송·오프라인 기능은 꺼진 상태): https://claude.ai/artifact/VPXgm7WbEm5YZdNg1HGH8F
- 선생님용 운영 안내: [`docs/운영안내_선생님용.md`](docs/운영안내_선생님용.md)

---

## 1. 지금 상태와 남은 일

| 구분 | 상태 |
|---|---|
| 게임 화면 · 자물쇠 5종 · 문제 형식 5종 · 팀 미션 | ✅ 완성 (휴대폰 / 아이패드 세로·가로 E2E 통과) |
| 미션 5종 · 점수 · 도감 · 인증서 | ✅ 완성 |
| 게임 서버 (협동 방 + 기록, `server/`) | ✅ 완성 · 로컬 시험 통과 (가상 학생 702명·협동 방 263개 동시 100% 성공) — **Cloudflare 배포는 아직** (`serverUrl` 비어 있음) |
| QR 협동 미션 (방 · 카메라 스캔 · QR 교환 모드) | ✅ 완성 (`tests/e2e_coop.py`, 가짜 카메라로 실제 QR 읽기까지 확인) |
| 운영 대시보드 `admin.html` | ✅ 완성 (실시간 순위·존별 탈출·협동 성공·CSV) |
| 구글 시트 기록 (Apps Script) | ✅ 코드 완성 — 서버가 1분마다 복사. **실제 시트 배포·연결은 아직** |
| 인쇄 페이지 (코드 스티커 · 발표 카드 · 정답표) | ✅ 완성 |
| 포스터 올리기 → 안내·퀴즈 자동 생성 (`admin.html` 포스터·퀴즈 탭) | ✅ 완성 · 가짜 AI로 E2E 통과 (`tests/e2e_posters.py`). 실제 AI는 배포 후 확인 |
| 교표 · 색 | ✅ 대신고 교표(`source/대신고_로고.png`) 적용, 교표의 짙은 초록·회색에 맞춤 |
| **문제 내용** | ⚠️ **예시.** 포스터를 관리자 화면에 올리면 그 존은 `[예시]` 문제 대신 포스터 퀴즈로 바뀜 |
| **포스터 · 부스 목록과 코드** | ⚠️ 1·2학년은 반별로 들어 있음. 동아리·외부대회·독서&통계는 이름이 예시 |
| 배포 (정적 호스팅) | ⏳ 아직. Netlify Drop 권장 ([8장](#8-배포)) |
| 포스터 양식 4종 (PowerPoint) | ✅ 완성 — `posters/` |

## 2. 폴더 구조

```
daeshin-escape/
├─ app/                         ← 그대로 정적 호스팅에 올리는 게임 (빌드 단계 없음)
│  ├─ index.html                게임 전체 (HTML + CSS + JS 한 파일, 프레임워크 없음) — 협동 미션 QR·스캐너 포함
│  ├─ admin.html                운영 대시보드 (서버의 ADMIN_PIN 으로 열림)
│  ├─ vendor/                   QR 만들기(qrcode-generator, MIT) · QR 읽기(jsQR, Apache-2.0)
│  ├─ img/                      학교 엠블럼(황동·종이색), 앱 아이콘 (tools/brand 로 생성)
│  ├─ questions.js              ★ 설정·문제·미션·코드·점수표 (운영자가 고치는 유일한 파일)
│  ├─ print.html                코드 스티커 · 발표 코드 카드 · 교사용 정답표 인쇄 (questions.js 를 읽음)
│  ├─ sw.js                     서비스 워커 (오프라인 대비)
│  ├─ map.svg, map-bg.jpg       학교 지도 (tools/map 으로 생성)
│  ├─ fonts/                    페이퍼로지 웹 글꼴 3종 (tools/fonts 로 생성, SIL OFL)
│  └─ apps-script.gs            구글 시트 기록 서버 (시트의 Apps Script 에 붙여 넣음, 호스팅에는 필요 없음)
├─ server/                      게임 서버 (Cloudflare Workers + Durable Objects + D1)
│  ├─ src/index.js              협동 방 · 기록 받기 · 대시보드 API · 1분마다 시트 복사
│  ├─ src/coop.js               ★ 협동 미션 문제·정답 (서버에만 있음)
│  ├─ schema.sql, wrangler.toml
│  └─ test/                     coop.test.mjs (기능 15개), load.mjs (1000명 부하)
├─ tools/
│  ├─ brand/                    학교 엠블럼 → 웹용 엠블럼·아이콘
│  ├─ map/                      교실 안내도 HWPX → map.svg / map-bg.jpg
│  ├─ fonts/                    페이퍼로지 → 웹 글꼴 줄이기
│  └─ posters/                  성과공유회 포스터 양식 4종(.pptx) 생성기
├─ tests/                       Playwright E2E 테스트 + 가짜 기록 서버
├─ posters/                     만들어 둔 포스터 양식 4종 (.pptx) + 미리보기
├─ source/                      학교에서 받은 원본 (교실 안내도 HWPX, 포스터 양식 HWPX/HWP/PPTX)
└─ docs/                        선생님용 운영 안내, 인쇄 예시 PDF
```

## 3. 바로 실행하기

```bash
python3 -m http.server 8765 -d app
# 브라우저: http://localhost:8765   (휴대폰 화면은 개발자 도구의 기기 모드로)
```

`file://` 로 열면 `map.svg` 를 fetch 하지 못해 지도가 안 나옵니다. 꼭 로컬 서버로 여세요.

- **선생님 메뉴**: 제목을 2.5초 안에 5번 누르기 → 비밀번호 `adminPin`(기본 `2026`).
  정답 보기, 존 강제 클리어, 돌발 미션 즉시 띄우기, 기기 초기화, 인쇄 페이지 링크.
- **디버그 훅**: 콘솔에서 `__game` (`zoneSetup`, `zstate`, `doEscape`, `tick`, `total`, `S`, `view`). 테스트가 이것을 씁니다.

## 4. 구조

빌드 도구·프레임워크·서버 없이 **정적 파일 + 구글 Apps Script 한 개**로 돌아갑니다. 700명이 동시에 접속해도 화면은 CDN이 내보내고, 서버(Apps Script)는 기록만 받습니다.

```
학생 폰 ──(정적 파일)── Netlify 등
   │  localStorage 에 진행·점수 저장
   └─(POST, 모아서)──▶ Apps Script 웹 앱 ──▶ 구글 시트 ‘기록’ 탭 ──(수식)──▶ ‘현황’ 탭
```

### 4-1. `index.html` 안의 흐름
`<script>` 하나를 `{ }` 블록으로 감싸 전역을 오염시키지 않습니다. 주요 함수:

| 영역 | 함수 |
|---|---|
| 화면 | `render()` → `renderLogin / renderHome / renderZone / renderScore / renderFinal` |
| 학생별 존 구성 | `zoneSetup(z)` — 출제 문제, 자물쇠 답, 단서 자리, 팀 조각, 돌발 미션 목록 |
| 문제 입력 | `qInputs()`(그리기) + `H[key]` 처리기 + 문서 전체 클릭 위임 (`data-key`, `data-opt`, `data-check`, `data-ord`) |
| 자물쇠 | `openDoor(id)` — 다이얼은 위/아래 버튼, 나머지는 버튼 패드 |
| 미션 | `tick()`(1초마다: 돌발 미션 발동·만료), `alarm()`, `openSurprise()`, `openCodeInput()`, `openVote()`, `openMini()` |
| 점수 | `addPts(key, pts, record, urgent)` — 같은 key 는 한 번만 |
| 기록 | `queue()` → `flushSoon()` → `flush()` |
| 지도 | `loadMap()` (map.svg fetch) → `paintMap()` (존 색칠, 완료·잠금 배지) |

### 4-2. 학생별로 달라지는 것 (결정적 난수)
`hash(학번|존id|salt)` 로 시드를 만들어 **같은 학번이면 언제 열어도 같은** 구성이 나옵니다.

- `pool` 에서 `pick` 개 출제 (+ 팀 미션 1개) → 문제 수 = 자물쇠 자릿수
- 자물쇠 답 (낱말 자물쇠는 `words` 중 하나), 문제별로 공개되는 자리(`pos`)
- 팀 미션에서 내 조각 번호, 돌발 미션 목록, 객관식·순서 보기의 섞임 순서
- 인증 코드 `verifyCode()` (시트 기록과 대조용)

⚠️ 그래서 **행사 중에 `pool` 의 문제 수·순서나 `salt` 를 바꾸면** 이미 진행 중인 학생의 문제·단서가 어긋납니다. 오타 수정, 정답 표기 추가는 괜찮습니다.

### 4-3. 저장 상태 (`localStorage["dsescape-v3"]`)
```js
{
  player: { sid, name, group, startedAt },
  zones: { [zoneId]: { solved:[], found:[], cool:{}, wrong:{}, dis:{}, enteredAt, clearedAt, sec,
                       sur: { fired, active:{n, deadline}|null, due, res:{n:"ok"|"miss"} } } },
  pts: { [key]: 점수 },          // 총점 = 값의 합
  outbox: [ 기록… ],             // 아직 못 보낸 기록
  allAt, codeWrong, codeCool
}
```
저장 형식을 바꾸면 `KEY` 를 올리세요(예: `dsescape-v4`). 이전 진행은 버려집니다.

점수 key 규칙 (한 번만 들어가게 하는 장치이기도 함):

| key | 뜻 | 기본 점수 (`scoring`) |
|---|---|---|
| `zone:<id>` / `all` | 존 탈출 / 5개 모두 | 100 / 100 |
| `sur:<id>:<n>` | 돌발 미션 성공 | 30 |
| `hid:<코드>` / `set:<id>` | 숨은 코드 / 한 존 전부 | 10 / 50 |
| `talk:<코드>` | 발표 코드 | 20 |
| `vote:<id>` | 인기 포스터 투표 | 5 |
| `mini:<id>` | 미니게임 첫 기록 | 최대 10 |

### 4-4. 기록 전송
- 기록 하나 = `{ type, sid, name, group, zone, zoneName, item, pts, total, sec?, code?, manual?, at }`
- 평소에는 **40~60초 모았다가** 최대 25개씩 배열로 한 번에 POST. 존 탈출·최종 탈출·돌발 미션·코드 완성은 바로 보냅니다.
- `fetch(recordUrl, { mode:"no-cors", "Content-Type":"text/plain" })` — 사전 요청(CORS preflight)을 피하려는 것. 대신 응답을 읽을 수 없어서, 네트워크 오류가 없으면 보낸 것으로 칩니다.
- 실패하면 `outbox` 에 남아 30초 뒤, 온라인 복귀 시, 화면 복귀 시 다시 보냅니다.
- `apps-script.gs` 는 배열을 받아 `LockService` 로 잠그고 `setValues` 로 한 번에 씁니다. ‘현황’ 탭은 `setup()` 이 만든 수식(QUERY/COUNTUNIQUE)으로 계산합니다. 순위는 학생별 `max(총점)` 이라 중복·순서 뒤바뀜에 강합니다.
- Apps Script 는 사용자당 동시 실행 30개 제한이 있어, 모아 보내기와 무작위 지연으로 몰림을 줄였습니다.

### 4-5. 오프라인 (`sw.js`)
https 에서만 등록됩니다. html/js 는 **네트워크 우선**(문제 수정이 바로 반영), 지도·글꼴은 **캐시 우선**.
`map-bg.jpg`·글꼴처럼 캐시 우선 파일을 바꾸면 `sw.js` 의 `CACHE` 이름을 올리세요.

## 5. `questions.js` 데이터

파일 맨 위 주석에 형식이 모두 있습니다. 존 하나의 필드:

| 필드 | 설명 |
|---|---|
| `id`, `name`, `place`, `color`, `story` | 기본 정보. `id` 는 지도(`hwpx_map.py` 의 `ZONES`)와 같아야 함: `g1 g2 read club contest` |
| `lock` | `{ type: "word"|"arrow"|"color"|"symbol"|"dial", words?: [...] }` 낱말은 글자 수 = 문제 수 |
| `pick`, `pool` | 출제 수, 문제 목록 (`text` `number` `choice` `ox` `order`, `chosung:true` 로 초성 힌트) |
| `event` | 팀 미션 `{ size: 2|4, title, text, pieces }` — 정답은 `pieces` 를 이어 붙인 것 |
| `posters` | 숨은 코드 + 투표 대상 `[{ name, code }]` |
| `booths` | 발표 코드 `[{ name, code }]` |
| `surprise` | 돌발 미션 (문제 형식 + `seconds`) |
| `mini` | `{ type:"memory", pairs }` 또는 `{ type:"speedox", items:[{q,a}] }` |

전체 설정: `recordUrl`, `adminPin`, `salt`, `orderMode`(`free`/`fixed`), `routes`(조별 추천 순서), `scoring`, `surpriseCount`, `surpriseAt`.
코드(`code`)는 전체에서 겹치면 안 됩니다(비교 시 띄어쓰기·대소문자 무시).

## 6. 도구

| 할 일 | 명령 (프로젝트 루트에서) |
|---|---|
| 지도 다시 만들기 | `python3 tools/map/make_map.py source/map/대신고_교실안내도_3D_A3_배치도추가.hwpx app` |
| 존에 교실 더하기·빼기 | `tools/map/hwpx_map.py` 의 `ZONES` 표 수정 → 위 명령 |
| 보이는 영역 바꾸기 | `tools/map/make_map.py` 의 `VIEW` |
| 웹 글꼴 다시 만들기 | `git clone https://github.com/Freesentation/paperlogy.git /tmp/paperlogy` → `python3 tools/fonts/make_web_fonts.py /tmp/paperlogy/woff2 app/fonts` |
| 포스터 양식 다시 만들기 | `cd tools/posters && npm install && npm run build` (결과: `tools/posters/out/`) |

- 지도: HWPX 1쪽(남쪽 벽면용)의 도형 좌표를 그대로 SVG 로 옮깁니다. 교실 칸은 반 번호만 남기고 **담임 이름은 일부러 지웁니다**. 현재 `app/map.svg` 와 바이트 단위로 같게 다시 만들어지는 것을 확인했습니다.
- 포스터: `build.js`(pptxgenjs) → `finish_pptx.py`(테마 색 기록 + ETA 원본에 심겨 있던 페이퍼로지 글꼴을 옮겨 심기). 테마 색을 쓰기 때문에 PowerPoint [디자인 → 변형]에서 색만 바꿔도 포스터 전체 색이 바뀝니다.

필요한 것: Python 3.9+ (`pip install -r requirements-dev.txt`), Node 18+ (포스터만).

## 7. 테스트

```bash
pip install -r requirements-dev.txt && playwright install chromium
python3 -m http.server 8765 -d app &            # 게임
python3 tests/mock_record_server.py &           # 가짜 기록 서버 (8766, tests/posts.log 에 기록)

python3 tests/e2e_all_zones.py                  # 5개 존 × 자물쇠 5종, 휴대폰/아이패드 세로/가로
python3 tests/e2e_missions.py 390 844 phone     # 돌발 미션·코드·미니게임·투표·점수·기록 전송
python3 tests/e2e_missions.py 820 1180 ipad
```
스크린샷은 `tests/shots/`. `BASE_URL`, `MOCK_URL`, `SHOTS` 환경 변수로 바꿀 수 있습니다.
돌발 미션은 무작위 시각(4~15초 뒤)에 떠서, 테스트에는 알림이 클릭을 가로막으면 닫고 다시 누르는 도우미가 들어 있습니다.

## 8. 배포

1. **기록 시트**: 새 구글 시트 → 확장 프로그램 → Apps Script → `app/apps-script.gs` 붙여 넣기 → `setup` 실행 → 배포(웹 앱, 실행: 나, 액세스: 모든 사용자) → URL 을 `questions.js` 의 `recordUrl` 에.
   스크립트를 고친 뒤에는 **배포 관리 → 기존 배포 편집 → 새 버전** (새 배포를 만들면 URL 이 바뀜).
   학교 Google Workspace 계정은 "모든 사용자" 공개가 막혀 있을 수 있어요. 막혀 있으면 개인 계정을 쓰세요.
2. **정적 호스팅**: `app/` 폴더를 그대로 올립니다. 권장은 Netlify Drop(로그인 후 app.netlify.com/drop 에 폴더를 끌어다 놓기, 다시 올릴 때는 사이트의 Deploys 탭에 끌어다 놓기). https 여야 서비스 워커가 켜집니다.
   GitHub Pages 무료판은 저장소가 공개여야 해서 정답이 든 `questions.js` 가 그대로 드러납니다.
3. **리허설**: 학교 와이파이에서 접속 확인(학교 필터가 `netlify.app` 을 막는 경우가 있음) → 한 존 클리어 → 시트 ‘현황’ 확인 → 선생님 메뉴에서 기기 초기화.
4. **인쇄**: `https://<주소>/print.html` (선생님 비밀번호) → 숨은 코드 스티커 · 발표 코드 카드 · 정답표.

claude.ai 미리보기 페이지는 외부 전송과 서비스 워커가 막혀 있어서 실제 행사에는 쓸 수 없습니다.

## 9-1. 게임 서버 배포 (Cloudflare)

처음 한 번만 하면 됩니다. Node 18+ 필요. 무료 계정으로 되지만, 행사 달에는 Workers 유료($5/월)를 켜 두면 하루 요청 한도가 10만 → 1,000만 건이 됩니다.

```bash
cd server && npm install
npx wrangler login                                   # 브라우저에서 Cloudflare 로그인
npx wrangler d1 create daeshin-escape                # 나온 database_id 를 wrangler.toml 에 붙여 넣기
npm run db:remote                                    # 기록 표 만들기
npx wrangler secret put SIGN_KEY                     # 아무 긴 글자 (협동 성공 서명용)
npx wrangler secret put ADMIN_PIN                    # 운영 대시보드 비밀번호
npx wrangler secret put SHEET_URL                    # apps-script.gs 웹 앱 URL (…/exec)
npm run deploy                                       # → https://daeshin-escape.<계정>.workers.dev
```
1. 나온 주소를 `app/questions.js` 의 `serverUrl` 에 넣습니다.
2. `app/` 을 Cloudflare Pages 에 올립니다 (대시보드 → Workers & Pages → Pages → 폴더 업로드). 카메라는 https 에서만 켜집니다.
3. `wrangler.toml` 의 `ALLOW_ORIGIN` 을 게임 주소(https://….pages.dev)로 바꾸고 다시 `npm run deploy`.
4. `https://<게임 주소>/admin.html` → ADMIN_PIN 으로 운영 현황 확인.
5. 실서버 부하 시험(행사 전 한 번): `BASE=https://….workers.dev node test/load.mjs 1000` (`GAME=https://게임주소` 를 같이 주면 화면 파일 받기도 시험) → 끝나면 D1 에서 시험 기록 지우기: `npx wrangler d1 execute daeshin-escape --remote --command "DELETE FROM records WHERE name='부하'"`

로컬 개발: `npm run db:local && npm run dev` (8787), `.dev.vars` 에 `SIGN_KEY=… ADMIN_PIN=…`.
테스트: `npm test` (서버 기능), `npm run load` (700명), `python tests/e2e_coop.py` (브라우저 두 대 + 가짜 카메라), `python tests/e2e_posters.py` (포스터 → 퀴즈).
`npm run dev` 는 AI 연결 때문에 Cloudflare 로그인이 필요해요. 로그인 없이 시험할 때는 `npm run dev:local` (AI 빼고, `AI_PROVIDER=mock`).

### 포스터 올리기 (안내 + 퀴즈 자동 생성)
`admin.html` → **포스터·퀴즈** 탭 → 존 고르기 → 포스터 사진(JPG·PNG)이나 PDF를 끌어다 놓기.
1. 서버가 사진을 Cloudflare Workers AI 의 무료 오픈 모델(`wrangler.toml` 의 `AI_MODEL`, 기본 Google Gemma 4)에 보내 제목·요약·핵심 내용·퀴즈 5개 **초안**을 만듭니다. 무료 한도는 하루 약 70장.
2. 선생님이 고친 뒤 **게임에 올리기**. 학생 폰은 2분 안에(또는 다시 열 때) `GET /api/content` 로 받아 존 화면에 ‘이 존의 포스터’ 안내를 띄우고, 포스터 퀴즈를 그 존 문제 풀에 넣습니다. 포스터 퀴즈가 있는 존은 `[예시]` 문제가 빠집니다 (`app/content.js`).
3. 포스터마다 숨은 코드가 자동으로 붙고, `print.html` 스티커·정답표에 함께 나옵니다. `questions.js` 에 이미 있는 스티커 코드를 넣으면 같은 포스터로 합쳐집니다.
4. 학생이 한 번 들어간 존은 그 순간 내용이 폰에 고정됩니다(단서가 어긋나지 않게). 행사 시작 전에 **행사용 잠금**을 켜세요.

배포 뒤 처음 한 번: `npm run db:remote` 로 포스터 표도 만들어야 합니다(기록 표와 같은 파일).
로컬 시험은 AI 없이: `.dev.vars` 에 `AI_PROVIDER=mock` → `npm run dev:local` → `python tests/e2e_posters.py`.

### 협동 미션 바꾸기
`server/src/coop.js` 의 존별 `variants` — 방마다 하나가 무작위로 나오고, `clues` 가 사람 수대로 나뉩니다. 고친 뒤 `npm run deploy`.
서버가 없을 때 쓰는 조각(`questions.js` 의 `event.pieces`)도 같이 맞춰 두세요.

## 9. 알려진 한계 · 주의

- 협동 미션(서버 방) 정답은 서버에만 있고, 성공하면 학생별 서명(`proof`)이 기록에 붙습니다. QR 교환 모드·직접 입력으로 푼 경우는 서명이 비어 있습니다.
- 협동 점수(+20)는 QR로 푼 경우에만 들어갑니다. 조각을 손으로 이어 붙여 풀면 단서만 얻습니다.
- **정답과 코드가 브라우저에 있습니다.** `questions.js` 를 직접 열면 다 보입니다. `adminPin` 과 `print.html` 잠금도 화면에서만 막는 장치입니다. 상품이 걸린 순위는 시트 ‘기록’의 시각(예: 1분에 코드 수십 개)으로 확인하는 운영을 전제로 했습니다. 막아야 한다면 정답 확인을 Apps Script 로 옮기는 게 다음 단계인데, 700명 동시 접속에서 Apps Script 30개 동시 실행 제한을 넘기기 쉬우니 다른 백엔드를 고려하세요.
- 기록의 점수·총점은 학생 기기가 계산해 보냅니다 (서버 검증 없음).
- **돌발 미션 알림은 게임 화면이 켜져 있을 때만** 뜹니다 (웹 푸시 없음). 화면을 끄면 제한 시간은 계속 흐르고, 다시 켜면 진행 중인 미션이 위에 보입니다.
- 진행 상황은 그 기기의 브라우저에만 있습니다. 기기를 바꾸면 선생님 메뉴의 ‘이 존 클리어 처리’로 이어 줍니다 (시트에 ‘수동’으로 남음).
- `orderMode:"fixed"` 는 조별 순서대로만 존이 열립니다. 기본 `free` 는 추천 순서만 보여 줍니다.
- 글꼴은 KS X 1001 2,350자만 담았습니다. 드문 한글은 기기 기본 글꼴로 보입니다.

## 10. 라이선스 · 자료

- 페이퍼로지(Paperlogy): SIL Open Font License 1.1 — `app/fonts/OFL-license.txt`
- pptxgenjs: MIT
- `source/` 의 교실 안내도·포스터 양식과 학교 엠블럼은 대전대신고등학교 자료입니다. 학교 밖으로 공개하지 마세요.
