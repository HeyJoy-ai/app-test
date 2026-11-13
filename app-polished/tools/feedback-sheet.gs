// 목업 의견을 구글 시트에 쌓는 스크립트.
// 1) 새 구글 시트를 만든다  2) 확장 프로그램 > Apps Script 에 이 코드를 붙여 넣는다
// 3) 배포 > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자  4) 나온 웹 앱 주소를 앱에 넣는다
//    (Vercel 환경 변수 VITE_FEEDBACK_URL, 또는 src/feedback.jsx 의 SHEET_URL)

const HEAD = ['시각', '종류', '내용', '이름', '화면', '화면 코드', '언어', '기기', '데모 사용자', '주소', '브라우저'];
const KEYS = ['at', 'type', 'text', 'name', 'screenLabel', 'screen', 'locale', 'os', 'user', 'url', 'ua'];

// = + - @ 로 시작하는 글이 수식으로 실행되지 않게 앞에 ' 를 붙인다
function safe(v) {
  const s = String(v == null ? '' : v).slice(0, 5000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEAD);
  sheet.appendRow(KEYS.map(function (k) { return safe(d[k]); }));
  return ContentService.createTextOutput('ok');
}
