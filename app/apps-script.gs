/**
 * 대신고 성과공유회 방탈출 — 기록·점수 받기 (Google Apps Script)
 *
 * 설치 방법
 *  1. 새 구글 시트를 만들고 [확장 프로그램] → [Apps Script] 를 엽니다.
 *  2. 이 파일 내용을 모두 붙여 넣고 저장합니다.
 *  3. 위쪽 함수 목록에서 setup 을 고르고 [실행] → 권한 허용.
 *     (‘Google에서 확인하지 않은 앱’ 경고가 나오면 [고급] → [이동])
 *     시트에 ‘기록’, ‘현황’ 탭이 생깁니다.
 *  4. [배포] → [새 배포] → 유형: 웹 앱 / 다음 사용자로 실행: 나 / 액세스 권한: 모든 사용자
 *     → 나오는 ‘웹 앱 URL’(…/exec)을 questions.js 의 recordUrl 에 붙여 넣습니다.
 *  5. 스크립트를 나중에 고치면 [배포] → [배포 관리] → 연필 → 버전: 새 버전 → [배포]  (주소가 그대로 유지됨)
 *
 * 기록하는 것: 학번, 이름, 조, 존, 미션 종류와 이름, 얻은 점수, 그때의 총점.  (학생이 쓴 답은 저장하지 않습니다)
 * ‘현황’ 탭: 점수 순위 · 존별 탈출 인원 · 인기 포스터 투표 · 최종 탈출 순서
 */

const ZONE_NAMES = ["1학년존", "2학년존", "독서&통계 전시관", "동아리존", "외부대회존"];
const TYPE_NAMES = { coop: "협동 미션", zone: "존 탈출", ALL: "최종 탈출", surprise: "돌발 미션", hidden: "숨은 코드", hiddenSet: "코드 완성 보너스", talk: "발표 코드", vote: "투표", mini: "미니게임" };
const HEAD = ["받은 시각", "종류", "학번", "이름", "조", "존", "내용", "얻은 점수", "총점", "걸린 시간(초)", "인증 코드", "비고", "폰 시각", "협동 서명"];

function doPost(e) {
  let list;
  try {
    const d = JSON.parse(e.postData.contents);
    list = Array.isArray(d) ? d : [d];
  } catch (err) {
    return ContentService.createTextOutput("bad json");
  }
  const now = new Date();
  // 게임 서버(Cloudflare)가 1분마다 최대 1500개씩 한 번에 보냅니다. (예전 방식: 학생 폰이 직접 25개씩)
  const rows = list.slice(0, 2000).map(d => [
    d.recvAt ? new Date(d.recvAt) : now, TYPE_NAMES[d.type] || d.type, String(d.sid || ""), d.name || "", d.group || "",
    d.zoneName || "", d.item || "", Number(d.pts) || 0, Number(d.total) || 0,
    d.sec == null ? "" : Number(d.sec) || 0, d.code || "", d.manual ? "수동" : "", d.at || "", d.proof || "",
  ]);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName("기록");
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEAD.length).setValues(rows);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput("ok");
}

function doGet() {
  return ContentService.createTextOutput("대신고 방탈출 기록 서버가 켜져 있어요.");
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  const rec = ss.getSheetByName("기록") || ss.insertSheet("기록");
  rec.clear();
  rec.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight("bold").setBackground("#E8EEF8");
  rec.setFrozenRows(1);
  rec.getRange("C:C").setNumberFormat("@");

  const st = ss.getSheetByName("현황") || ss.insertSheet("현황");
  st.clear();

  // 점수 순위 (학생마다 가장 높은 총점)
  st.getRange("A1").setValue("점수 순위").setFontWeight("bold").setFontSize(13);
  st.getRange("A2").setFormula(`=IFERROR(QUERY(기록!B2:I, "select C, D, E, max(I) where C is not null group by C, D, E order by max(I) desc label C '학번', D '이름', E '조', max(I) '총점'", 0), "아직 없음")`);

  // 존별 탈출 인원
  st.getRange("G1").setValue("존별 탈출 인원 (중복 제외)").setFontWeight("bold").setFontSize(13);
  st.getRange("G2:J2").setValues([["존", "A조", "B조", "합계"]]).setFontWeight("bold").setBackground("#E8EEF8");
  ZONE_NAMES.concat(["최종 탈출"]).forEach((z, i) => {
    const r = i + 3, kind = z === "최종 탈출" ? "최종 탈출" : "존 탈출";
    st.getRange(r, 7).setValue(z);
    st.getRange(r, 8).setFormula(`=IFERROR(COUNTUNIQUE(FILTER(기록!C:C, 기록!B:B="${kind}", 기록!F:F=G${r}, 기록!E:E="A")),0)`);
    st.getRange(r, 9).setFormula(`=IFERROR(COUNTUNIQUE(FILTER(기록!C:C, 기록!B:B="${kind}", 기록!F:F=G${r}, 기록!E:E="B")),0)`);
    st.getRange(r, 10).setFormula(`=H${r}+I${r}`);
  });

  // 인기 포스터 투표
  st.getRange("G11").setValue("인기 포스터 투표").setFontWeight("bold").setFontSize(13);
  st.getRange("G12").setFormula(`=IFERROR(QUERY(기록!B2:G, "select F, G, count(C) where B = '투표' group by F, G order by count(C) desc label F '존', G '포스터', count(C) '표'", 0), "아직 없음")`);

  // 최종 탈출 순서
  st.getRange("L1").setValue("최종 탈출 순서 (먼저 들어온 순)").setFontWeight("bold").setFontSize(13);
  st.getRange("L2").setFormula(`=IFERROR(QUERY(기록!A2:K, "select A, C, D, E, K where B = '최종 탈출' order by A asc label A '받은 시각', C '학번', D '이름', E '조', K '인증 코드'", 0), "아직 없음")`);
  st.getRange("L:L").setNumberFormat("HH:mm:ss");
  st.setColumnWidth(7, 150); st.setColumnWidth(8, 70); st.setColumnWidth(9, 70); st.setColumnWidth(10, 70);
}
