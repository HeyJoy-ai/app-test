// t('한국어 문장', { n: 3 }) → 현재 언어 문장. 한국어 문장 자체가 번역 키다.
// 사전은 src/i18n/*.js 에 화면 묶음별로 나눠 둔다. 형식: { '한국어': { en: '...', ja: '...' } }
import { getState } from './store.js';
import { profile } from './profiles.js';
import { josa } from './logic.js';

const mods = import.meta.glob('./i18n/*.js', { eager: true });
// legacy(이전 목업 사전)를 먼저 깔고, 화면별 사전이 덮어쓴다
const DICT = Object.assign({}, mods['./i18n/legacy.js']?.default, ...Object.entries(mods).filter(([k]) => !k.endsWith('legacy.js')).map(([, m]) => m.default));

export const missing = new Set();
if (typeof window !== 'undefined') window.__missingI18n = missing;

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '')) : s);

export function t(ko, vars) {
  if (ko == null) return '';
  const loc = getState().locale;
  if (loc === 'ko') return josa(fill(ko, vars)); // '(으)로' 같은 조사 자리를 받침에 맞춰 고른다
  const hit = DICT[ko]?.[loc];
  if (hit == null && import.meta.env.DEV) missing.add(ko);
  const out = fill(hit ?? ko, vars);
  return loc === 'en' ? singular(out) : out;
}

// 영어 복수형: 숫자 1 뒤의 명사를 단수로 ("1 entries" → "1 entry", "1 days" → "1 day")
// ponytail: 자주 쓰는 명사만 고친다. 문장이 복잡해지면 사전 값을 { one, other } 로 나누는 방식으로 바꾼다.
const SINGULAR = { entries: 'entry', times: 'time', days: 'day', keywords: 'keyword', answers: 'answer', logs: 'log', records: 'record' };
export const singular = (s) => s.replace(/(^|[^\d.])1 (entries|times|days|keywords|answers|logs|records)\b/g, (_, pre, w) => `${pre}1 ${SINGULAR[w]}`);

// ---------- 날짜 · 시간 표기 ----------
const intl = () => profile(getState().locale).intl;
const toDate = (x) => {
  if (x instanceof Date) return x;
  if (typeof x === 'string' && /^\d{2}:\d{2}$/.test(x)) { const [h, m] = x.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d; }
  return new Date(x);
};

// 일본어는 띄어쓰기가 없어 '11月/9日' · '5時間31/分'처럼 숫자+단위 중간에서 줄이 바뀐다.
// 글자 사이에 WORD JOINER(U+2060, 보이지 않음 · 줄바꿈 금지)를 넣어 한 덩어리로 묶는다 (문자열이라 nowrap span 대신)
export const nb = (s) => (getState().locale === 'ja' ? [...String(s).replace(/\u2060/g, '')].join('\u2060') : s);
// 오전 8:25 / 8:25 AM / 午前8:25
export const fmtTime = (x) => nb(toDate(x).toLocaleTimeString(intl(), { hour: 'numeric', minute: '2-digit', hour12: true }));
// 2026년 11월 5일
export const fmtDate = (x) => nb(toDate(x).toLocaleDateString(intl(), { year: 'numeric', month: 'long', day: 'numeric' }));
// 11월 5일
export const fmtMD = (x) => nb(toDate(x).toLocaleDateString(intl(), { month: 'long', day: 'numeric' }));
// 올해면 '11월 5일', 다른 해면 '2027년 11월 5일'
export const fmtMDY = (x) => (toDate(x).getFullYear() === new Date().getFullYear() ? fmtMD(x) : fmtDate(x));
// 11월 5일 (목)
// 미국식은 'Thu, Nov 19' 처럼 요일을 앞에, 달은 줄여서
// 일본어는 '11月13日（金）' 처럼 붙여 쓴다
const en = () => getState().locale === 'en';
const wdParen = (x) => (getState().locale === 'ja' ? nb(`（${fmtWeekday(x)}）`) : ` (${fmtWeekday(x)})`);
export const fmtMDW = (x) => (en() ? toDate(x).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : `${fmtMD(x)}${wdParen(x)}`);
// 2026년 11월 19일 (목) / Thu, Nov 19, 2026
export const fmtDateW = (x) => (en() ? toDate(x).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : `${fmtDate(x)}${wdParen(x)}`);
// 11월 5일 목요일
export const fmtMDWLong = (x) => (getState().locale === 'ja' ? fmtMDW(x) : toDate(x).toLocaleDateString(intl(), { month: 'long', day: 'numeric', weekday: 'long' }));
// 기간: 11월 2일 ~ 11월 12일 / Nov 2 – 12, 2026 / 11月2日〜12日 (year: 연도까지)
export const fmtRange = (a, b, year = false) => {
  const loc = getState().locale;
  if (loc === 'en') return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) }).formatRange(toDate(a), toDate(b));
  const f = year ? fmtDate : fmtMD;
  // 일본어는 같은 달이면 뒤쪽 달을 뺀다: 11月7日〜13日
  if (loc === 'ja') { const [x, y] = [toDate(a), toDate(b)]; return `${f(a)}〜${x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() ? nb(`${y.getDate()}日`) : f(b)}`; }
  return `${f(a)} ~ ${f(b)}`;
};
// 나열 · 괄호: 일본어는 'A、B' · 'A（B）' (전각), 그 밖은 'A, B' · 'A (B)'
const isJa = () => getState().locale === 'ja';
export const fmtList = (xs) => xs.join(isJa() ? '、' : ', ');
// 항목 구분: 일본어는 전각 '・', 그 밖은 ' · '
export const sep = () => (isJa() ? '・' : ' · ');
export const paren = (x) => (isJa() ? `（${x}）` : ` (${x})`);
// 상태 표시줄 · 잠금 화면 큰 시계: 미국은 12시간제 (오전/오후 표시 없이 1:23)
export const clockHM = (d) => `${getState().locale === 'en' ? d.getHours() % 12 || 12 : d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
// 2026년 11월
export const fmtYM = (x) => toDate(x).toLocaleDateString(intl(), { year: 'numeric', month: 'long' });
// 목 / Thu / 木
export const fmtWeekday = (x, style = 'short') => toDate(x).toLocaleDateString(intl(), { weekday: style });

// 5시간 반 / 2시간 15분 / 40분
export function fmtDuration(hours) {
  const total = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  const loc = getState().locale;
  if (loc === 'en') return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
  const [H, M, half] = loc === 'ja' ? ['時間', '分', '半'] : ['시간 ', '분', '반'];
  if (!h) return nb(`${m}${M}`);
  if (m === 30) return nb(`${h}${H}${half}`);
  return nb(m ? `${h}${H}${m}${M}` : `${h}${H}`.trim());
}

// 약 먹은 지 2시간 15분 / 막 먹었으면 '방금 먹었어요' ('0분' 대신)
export const sinceDose = (hours) => (Math.round(hours * 60) < 1 ? t('방금 먹었어요') : t('약 먹은 지 {d}', { d: fmtDuration(hours) }));

// 'HH:MM' ↔ { ap: 'am'|'pm', h: 1~12, m }
export const splitTime = (hhmm = '08:00') => { const [H, m] = hhmm.split(':').map(Number); return { ap: H < 12 ? 'am' : 'pm', h: H % 12 || 12, m }; };
export const joinTime = ({ ap, h, m }) => `${String((h % 12) + (ap === 'pm' ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
