// 화면과 무관한 순수 계산. 모든 화면 값은 여기 함수로 state에서 뽑아 쓴다.
// 기록(records)이 유일한 원본이고, "오늘 약 먹었나", "연속 기록", "기분 분포" 같은 값은 전부 계산 결과다.

// ---------- 날짜 ----------
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const diffDays = (a, b) => Math.round((fromKey(dayKey(a)) - fromKey(dayKey(b))) / 86400000);
export const hoursBetween = (a, b) => (new Date(b) - new Date(a)) / 3600000;
export const isToday = (d) => dayKey(new Date(d)) === dayKey();

// 월요일 시작 주. offset = 0 이번 주, -1 지난주
export function weekDays(offset = 0, base = new Date()) {
  const d = fromKey(dayKey(base));
  const mon = addDays(d, -((d.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

// ponytail: 주간 줄(weekDays)과 맞춰 모든 언어에서 월요일 시작. 미국식 일요일 시작은 weekDays · 주간 분석까지 같이 바꿀 때 한꺼번에
export function monthGrid(year, month) { // month 0-11, 월요일 시작 달력 칸 (앞 빈칸은 null)
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  return [...Array((first.getDay() + 6) % 7).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1))];
}

// ---------- 고정 목록 (선택지) ----------
// id는 저장용, ko는 화면 문구이자 번역 키
export const MOODS = [
  { id: 'good', short: '좋음', long: '좋아요', img: 'mood-good', score: 5 },
  { id: 'okay', short: '괜찮음', long: '괜찮아요', img: 'mood-okay', score: 4 },
  { id: 'meh', short: '보통', long: '그저 그래요', img: 'mood-meh', score: 3 },
  { id: 'tired', short: '지침', long: '지쳤어요', img: 'mood-tired', score: 2 },
  { id: 'hard', short: '힘듦', long: '힘들어요', img: 'mood-hard', score: 1 },
  { id: 'anxious', short: '불안', long: '불안해요', img: 'mood-anxious', score: 2 },
  { id: 'sleepy', short: '졸림', long: '졸려요', img: 'mood-sleepy', score: 3 },
  { id: 'excited', short: '설렘', long: '설레요', img: 'mood-excited', score: 5 },
  { id: 'lethargic', short: '무기력', long: '무기력해요', img: 'mood-lethargic', score: 1 },
];
export const BASE_MOODS = MOODS.slice(0, 5);
export const moodById = (id) => MOODS.find((m) => m.id === id);
// '처짐'으로 보는 기분
export const LOW_MOODS = ['tired', 'hard', 'lethargic'];

export const STATES = ['몸이 무거워요', '머리가 멍해요', '잠이 와요', '아무것도 하기 싫어요'];
// 좋은 날 고르는 상태 (좋음 · 괜찮음 · 설렘이면 앞에 보여 준다). '처짐' 분석에는 들어가지 않는다
export const GOOD_STATES = ['집중이 잘 됐어요', '몸이 가벼워요'];
export const EVENTS = ['잠이 부족했어요', '일이나 마감이 많았어요', '약을 늦게 먹었어요', '끼니를 걸렀어요', '운동했어요', '사람을 많이 만났어요', '쉬는 날이었어요', '특별한 일 없었어요'];
export const SIDE_EFFECTS = ['두근거려요', '입맛이 없어요', '머리가 아파요', '속이 불편해요', '입이 말라요', '한 가지에 너무 빠졌어요'];
export const DOSES = ['18mg', '27mg', '36mg', '54mg'];
// 직접 입력한 용량이 숫자뿐이면 mg 를 붙인다 ('10' → '10mg'). 단위를 적었으면 그대로 ('0.5정', '10 mcg')
export const withUnit = (d = '') => (/^\d+(\.\d+)?$/.test(d.trim()) ? `${d.trim()}mg` : d.trim());
// 요일: 0=일 ... 6=토 (Date.getDay와 동일)
export const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

export const CONCERNS = [
  { id: 'focus', ko: '집중이 오래 가지 않아요', img: 'mood-lethargic' },
  { id: 'procrastinate', ko: '해야 할 일을 자꾸 미뤄요', img: 'mood-tired' },
  { id: 'forget', ko: '약속이나 할 일을 깜빡해요', img: 'mood-meh' },
  { id: 'emotion', ko: '감정 기복이 커요', img: 'mood-hard' },
  { id: 'sleep', ko: '잠이 불규칙해요', img: 'mood-sleepy' },
  { id: 'unsure', ko: '잘 모르겠어요', img: 'mood-anxious' },
];
export const GOALS = ['약 먹는 걸 잊지 않기', '하루 상태를 짧게 남기기', '내 성향 알기', '진료 때 보여줄 기록 만들기', '생활 리듬 잡기'];
export const BACKGROUNDS = ['동아시아 (한국 · 중국 · 일본 등)', '동남아시아 · 남아시아', '유럽', '아프리카', '아메리카', '답하지 않을래요'];
export const GENDERS = ['여성', '남성', '답하지 않을래요'];
// 닉네임: 한글 · 영문 · 숫자 · 가나 · 한자 2~10자. 가입(아이디 · SNS)과 MY 닉네임 변경이 같이 쓴다. ー(장음) · 々(반복 부호) 포함
export const NICK_RE = /^[가-힣a-zA-Z0-9ぁ-んァ-ヶー一-龯々]{2,10}$/;

// ---------- ASRS 6문항과 작동 유형 ----------
// ASRS v1.1 Part A 6문항을 해요체로 풀어 쓴 것. 순서·뜻은 원문 그대로 (채점 기준이 문항 순서에 묶여 있음)
export const ASRS = [
  '어려운 부분을 끝낸 뒤, 마지막 마무리를 짓기 힘들 때가 얼마나 있나요?',
  '정리가 필요한 일을 할 때, 차례대로 정리하기 어려울 때가 얼마나 있나요?',
  '약속이나 해야 할 일을 깜빡할 때가 얼마나 있나요?',
  '생각을 많이 해야 하는 일을 시작하지 않고 미룰 때가 얼마나 있나요?',
  '오래 앉아 있어야 할 때, 손이나 발을 꼼지락거릴 때가 얼마나 있나요?',
  '모터가 달린 것처럼, 가만히 있지 못하고 뭔가 해야 할 것 같을 때가 얼마나 있나요?',
];
// 문항별 '이럴 때 이렇게 해 보세요'. ASRS와 같은 순서.
export const ASRS_TIPS = [
  { issue: '마무리 직전에 손이 멈춰요', tip: '끝내기 전 남은 일을 3개만 적고, 가장 작은 것부터 지워 보세요.' },
  { issue: '정리할 일이 많으면 엉켜요', tip: '전부 정리하려 하지 말고, 오늘 쓸 것 한 칸만 정리해 보세요.' },
  { issue: '약속이나 할 일을 자주 깜빡해요', tip: '떠오른 즉시 알림을 걸어 두세요. 복약 알림도 같은 방식으로 도와 드려요.' },
  { issue: '머리 쓰는 일을 시작하기가 어려워요', tip: "'5분만 해 보기'로 시작해 보세요. 시작이 가장 큰 고비예요." },
  { issue: '오래 앉아 있기 힘들어요', tip: '25분 집중하고 5분 일어나 움직이는 식으로 나눠 보세요.' },
  { issue: '쉬지 않고 뭔가 해야 할 것 같아요', tip: "하루 일정에 '아무것도 안 하는 10분'을 일부러 넣어 보세요." },
];
// 답이 '때때로' 이상인 문항을 많이 고른 순으로. 결과 화면의 '이런 점이 보였어요'에 쓴다.
export const answerTips = (a = []) => a.map((v, i) => ({ i, v: v ?? 0, ...ASRS_TIPS[i] })).filter((x) => x.v >= 2).sort((x, y) => y.v - x.v || x.i - y.i);
export const JOBS = ['학생', '직장인', '자영업', '전문직', '주부', '무직 · 구직 중', '기타'];
export const FREQ = [
  { v: 0, ko: '전혀 없음', img: 'mood-okay' },
  { v: 1, ko: '드물게', img: 'mood-good' },
  { v: 2, ko: '때때로', img: 'mood-meh' },
  { v: 3, ko: '자주', img: 'mood-lethargic' },
  { v: 4, ko: '매우 자주', img: 'mood-hard' },
];
// ASRS v1.1 Part A 기준: 1~3번은 '때때로' 이상, 4~6번은 '자주' 이상이면 기준 이상
export const asrsPositive = (a = []) => a.filter((v, i) => v != null && v >= (i < 3 ? 2 : 3)).length;

// desc: 설문이 어려움을 묻기 때문에, 강점 자랑이 아니라 '어떤 식으로 막히는 편인지'로 쓴다.
export const GROUPS = [
  { id: 'explorer', ko: '다중탐색형', en: 'Explorer', desc: '관심이 여러 곳으로 빠르게 옮겨 가서, 하나를 끝까지 붙잡기 어려운 편이에요' },
  { id: 'deepdiver', ko: '깊이몰입형', en: 'Deep Diver', desc: '한번 빠지면 깊이 몰입하지만, 시작하고 다른 일로 넘어가는 데 힘이 드는 편이에요' },
  { id: 'driver', ko: '에너지주도형', en: 'Driver', desc: '몸과 마음이 늘 바쁘게 움직여서, 멈추고 쉴 때를 놓치기 쉬운 편이에요' },
  { id: 'resonator', ko: '감성공명형', en: 'Resonator', desc: '감정을 크게 느껴서, 그날 기분에 따라 하루 흐름이 크게 달라지는 편이에요' },
  { id: 'architect', ko: '전략설계형', en: 'Architect', desc: '두드러진 어려움은 적은 편이에요. 계획을 세우면 그대로 지켜 가는 힘이 있어요' },
  { id: 'shifter', ko: '유연창조형', en: 'Shifter', desc: '집중이 자주 흩어지지만, 방식을 바꾸면 다시 붙잡을 수 있는 편이에요' },
];
export const groupById = (id) => GROUPS.find((g) => g.id === id);

// 4축 점수(0~100)와 코드. 6문항 답(0~4)과 고민으로 계산한다.
// ponytail: 문항-축 대응은 임시 규칙. 실제 MMTI 채점표가 정해지면 이 함수만 바꾸면 된다.
export function mmti(asrs = [], concerns = []) {
  const a = asrs.map((v) => v ?? 0);
  const pct = (x, max) => Math.round((x / max) * 100);
  const total = a.reduce((s, v) => s + v, 0);
  const axes = [
    { key: 'focus', ko: '집중력', lo: '집중형 F', hi: '산만형 S', score: pct(a[0] + a[3], 8) },
    { key: 'drive', ko: '추진력', lo: '차분형 C', hi: '과열형 H', score: pct(a[4] + a[5], 8) },
    { key: 'emotion', ko: '감정', lo: '안정형 E', hi: '반응형 R', score: concerns.includes('emotion') ? Math.max(70, pct(total, 24)) : pct(total, 24) },
    { key: 'exec', ko: '실행력', lo: '정돈형 O', hi: '과부하형 L', score: pct(a[1] + a[2], 8) },
  ];
  const letters = axes.map((x) => (x.score >= 60 ? x.hi : x.lo).slice(-1));
  const [S, H, R] = [letters[0] === 'S', letters[1] === 'H', letters[2] === 'R'];
  const O = letters[3] === 'O';
  const group = S && H ? 'explorer' : H ? 'driver' : R ? 'resonator' : !S && O ? 'architect' : !S ? 'deepdiver' : 'shifter';
  // 딱 50점은 어느 쪽도 아니라 '가운데'로 보여 준다 (코드 글자는 그대로)
  axes.forEach((x, i) => { x.letter = letters[i]; x.mid = x.score === 50; });
  return { axes, code: letters.join('-'), group, positive: asrsPositive(asrs) };
}

// ---------- 기록 조회 ----------
// record: { id, type: 'mood'|'med'|'diary'|'reaction', at: ISO, ... }
//  mood:     { mood, states[], events[], memo, text?, keywords? }  기분 · 상태 · 글이 한 기록 (한 카드)
//  med:      { name, dose, scheduled }
//  diary:    { text, keywords[], mood?, source: 'text'|'chat' }  기분 없이 쓴 글 · 기록 대화
//  reaction: { effects[], none?: boolean }
export const sorted = (rs) => [...rs].sort((a, b) => new Date(a.at) - new Date(b.at));
export const recordsOn = (s, day) => sorted(s.records.filter((r) => dayKey(new Date(r.at)) === day));
export const todayRecords = (s) => recordsOn(s, dayKey());
export const lastOf = (rs, type) => rs.filter((r) => r.type === type).at(-1) || null;
export const medOn = (s, day) => lastOf(recordsOn(s, day), 'med');
// 1시간 안에 남긴 오늘 기분 기록. 기분 탭 · + · 글로 쓰기를 이어서 하면 여기에 붙여 기록 하나로 남긴다
export const recentMood = (s) => { const r = lastOf(todayRecords(s), 'mood'); return r && hoursBetween(r.at, new Date()) < 1 ? r : null; };
// 그날 대표 기분: 기분 기록(type 'mood')의 마지막 값이라 기분 기록을 고치면 그게 이긴다.
// 글 · 대화에 붙은 기분은 그날 기분 기록이 하나도 없을 때만 쓴다 (대화 · 글 저장은 기분이 바뀌면 기분 기록을 따로 만든다)
export const moodOn = (s, day) => {
  const rs = recordsOn(s, day);
  return lastOf(rs, 'mood')?.mood || rs.filter((r) => r.type === 'diary' && r.mood).at(-1)?.mood || null;
};
export const recordDays = (s) => [...new Set(s.records.map((r) => dayKey(new Date(r.at))))].sort();

// 오늘 기록이 없으면 어제부터 센다 (오늘 아직 안 남겼다고 연속이 끊긴 건 아님)
export function streak(s, today = new Date()) {
  const days = new Set(recordDays(s));
  let d = fromKey(dayKey(today));
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}
// 첫 기록일부터 오늘까지 며칠째 (화면에는 '기록한 날 N일' = recordDays 개수를 쓴다)
export function daysKnown(s, today = new Date()) {
  const first = recordDays(s)[0];
  return first ? diffDays(today, fromKey(first)) + 1 : 0;
}
// 기록이 뜸할 때: 마지막 기록일 다음 날부터 어제까지 기록 없이 지난 날 수 (금 기록 · 토 쉼 · 일 → 1). 기록이 없으면 0
export function awayDays(s, today = new Date()) {
  const prev = recordDays(s).filter((k) => k < dayKey(today)).at(-1);
  return prev ? diffDays(today, fromKey(prev)) - 1 : 0;
}
// 기록이 뜸할 때 알림: 마지막 기록 뒤 2일째 · 5일째에 한 번씩, 밤 9시 전에만, 오늘 기록이 없을 때만.
// 꾸중이 아니라 서운한 톤 (ADHD는 죄책감이 생기면 앱을 끊기 쉽다). 알림 설정에서 끌 수 있다.
export const MISS_DAYS = [2, 5];
export function missNudge(s, now = new Date()) {
  if (s.alarms?.miss === false || now.getHours() >= 21 || recordsOn(s, dayKey(now)).length) return null;
  const n = awayDays(s, now);
  return MISS_DAYS.includes(n) ? n : null;
}
export const recordDaysInWeek = (s, offset = 0) => weekDays(offset).filter((d) => recordsOn(s, dayKey(d)).length).length;
// 오늘로 끝나는 최근 7일 (offset 주 앞으로). 홈 주간 줄: 월요일에 지난 기록이 사라지고 빈 미래 6칸만 보이지 않게
export const lastDays = (offset = 0, base = new Date()) => Array.from({ length: 7 }, (_, i) => addDays(fromKey(dayKey(base)), i - 6 + offset * 7));
export const recordDaysRecent = (s) => lastDays().filter((d) => recordsOn(s, dayKey(d)).length).length;
export const WEEK_GOAL = 3;

// 등록한 약 전부 (예전 상태처럼 med 하나만 있어도)
export const medsOf = (s) => (s.meds?.length ? s.meds : s.med ? [s.med] : []);
export const MAX_MEDS = 3;
// 복약 예정일인가 (med.days: 0=일 ... 6=토)
export const isMedDay = (med, d = new Date()) => !!med && med.days.includes(new Date(d).getDay());
// '콘서타 (메틸페니데이트)' → '콘서타'
export const medName = (name = '') => name.split('(')[0].trim();

// ---------- 약효 곡선 (참고용) ----------
// 약 종류별 단회 복용 혈중 농도 모식도 (1구획 경구흡수 모델, 각 약 Cmax = 1).
// 값은 문헌 · 허가사항의 Tmax · 반감기를 맞춘 근사: IR Tmax 1.6h · OROS 7.9h(IR 22% + 서방 78%, 서서히 늘다 줄어드는 방출, t½ 3.5h) · LDX 3.5h ·
// 아토목세틴 1.8h(t½ 5.2h) · 구안파신/클로니딘 ER 약 7h. 실측이 아니고 용량 · 나이 · 식사 · 개인차로 달라진다.
// 기준표: E:\Curatio\ADHD_치료제_약동학_비교.xlsx (지속 시간 '하한–상한' → hold · end)
// parts: 흡수 경로. ka(1차 흡수, lag 지연) 또는 zero:[시작, 끝](서서히 늘며 방출).
// on/hold/end: 효과가 오르기 끝 · 줄기 시작 · 끝나는 시각(h). cumulative: 매일 먹어 몇 주에 걸쳐 쌓이는 약.
// Tmax 에 맞는 흡수 속도: Tmax = ln(ka/ke)/(ka−ke) 가 ka 가 커질수록 줄어드니 이분법으로 찾는다 (Tmax < 1/ke 일 때)
const kaFor = (tmax, ke) => { let lo = ke * 1.001, hi = 30; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (Math.log(m / ke) / (m - ke) > tmax) lo = m; else hi = m; } return lo; };
// 엑셀 한 줄 → 곡선. two: [속방 비율, 둘째 봉우리 Tmax] (비드 캡슐). patch: 패치. 값은 서서히 들어가는 구간 끝(h) — 9시간 붙여도 젤스트림은 앞쪽에 많이 들어가 Tmax 6h 라 6
function pk(tmax, half, lo, hi, { two, patch, on = patch ? 2 : 1, onset = patch ? '약 2시간' : '30–60분' } = {}) {
  const ke = Math.LN2 / half, ka = kaFor(tmax, ke);
  const parts = patch ? [{ f: 1, zero: [0, patch] }] : two ? [{ f: two[0], ka }, { f: 1 - two[0], ka, lag: two[1] - tmax }] : [{ f: 1, ka }];
  return { ke, parts, on, hold: lo, end: hi, onset, last: lo === hi ? `약 ${hi}시간` : `${lo}–${hi}시간` };
}
export const DRUGS = {
  ir: { ke: 0.277, parts: [{ f: 1, ka: 1.2 }], on: 0.5, hold: 3, end: 4, onset: '20–30분', last: '3–4시간' },
  oros: { ke: 0.198, parts: [{ f: 0.22, ka: 1.2 }, { f: 0.78, zero: [1, 9.1] }], on: 1, hold: 10, end: 12, onset: '30–60분', last: '10–12시간' },
  mr: { ke: 0.277, parts: [{ f: 0.5, ka: 1.2 }, { f: 0.5, ka: 1.2, lag: 3 }], on: 1, hold: 6, end: 8, onset: '30–60분', last: '약 8시간' },
  // 메타데이트 CD: 속방 30 + 지연 70 비드, Tmax 1.5h / 4.5h, t½ 약 3h, 약 8시간
  cd: { ke: 0.231, parts: [{ f: 0.3, ka: 1.2 }, { f: 0.7, ka: 1.2, lag: 3 }], on: 1, hold: 6, end: 8, onset: '30–60분', last: '약 8시간' },
  ldx: { ke: 0.063, parts: [{ f: 1, ka: 0.8 }], on: 2, hold: 13, end: 14, onset: '1–2시간', last: '13–14시간' },
  ampxr: { ke: 0.063, parts: [{ f: 0.5, ka: 0.8 }, { f: 0.5, ka: 0.8, lag: 4 }], on: 1, hold: 10, end: 12, onset: '30–60분', last: '10–12시간' },
  atx: { ke: 0.133, parts: [{ f: 1, ka: 1.5 }], cumulative: '2–4주' },
  alpha: { ke: 0.041, parts: [{ f: 1, ka: 0.35 }], cumulative: '1–2주' },
  // 미국에서만 파는 약: 엑셀 '그래프용 수치' 값 그대로 (Tmax · 반감기 · 지속 하한 · 상한)
  rla: pk(1.5, 3, 7, 8, { two: [0.5, 5.5] }), // 리탈린 LA 50:50
  aptensio: pk(2, 5, 10, 12, { two: [0.4, 8] }),
  quillivant: pk(5, 5, 10, 12),
  quillichew: pk(5, 5, 7, 8),
  cotempla: pk(5, 4, 10, 12),
  daytrana: pk(9, 3.5, 11, 12, { patch: 9 }),
  dmph: pk(1.25, 2.2, 4, 6, { on: 0.5, onset: '20–30분' }), // 포칼린
  dmphxr: pk(1.5, 2.5, 10, 12, { two: [0.5, 6.5] }),
  azstarys: pk(2, 5.7, 12, 13),
  ampir: pk(3, 10, 4, 6), // 애더럴 · 에베케오 속방
  mydayis: pk(8.5, 10, 14, 16),
  adzenys: pk(5, 11, 10, 12),
  dyanavel: pk(4, 12, 12, 13),
  dexir: pk(3, 11, 4, 6), // 덱세드린 · 젠제디 속방
  spansule: pk(8, 11, 8, 10),
  xelstrym: pk(6, 11, 11, 13, { patch: 6 }),
  desoxyn: pk(4, 4.5, 5, 6),
  qelbree: { ...pk(5, 7, 24, 24), cumulative: '1–2주' },
  // 목록에 없는 약: 모양을 모르니 곡선 · 처지기까지 계산을 하지 않는다 (parts · on · end 는 계산이 깨지지 않게 둔 자리값)
  unknown: { ke: 0.277, parts: [{ f: 1, ka: 1.2 }], unknown: true, on: 1, hold: 8, end: 12 },
};
// 약 이름 → 종류. 목록에 없는 약(직접 입력)은 'unknown' (다른 약 곡선을 빌려 그리지 않는다)
// 앞에서부터 처음 맞는 것: 'ritalin la' · 'focalin xr' · 'adderall xr' · 'dexedrine spansule' 이 속방 이름보다 먼저 걸리게 둔다
// ponytail: 조네이 PM(저녁에 먹고 다음 날 작용) · 오니다 XR(수치 없음) · 심트리요(DEA 지정 전)는 하루 단위 곡선에 안 맞거나 자료가 없어 뺐다
const DRUG_NAMES = [
  ['mr', ['메디키넷', 'medikinet']], ['cd', ['메타데이트', 'metadate']], ['rla', ['ritalin la']], ['dmphxr', ['focalin xr']],
  ['ampxr', ['adderall xr']], ['spansule', ['dexedrine spansule', 'spansule']],
  ['ir', ['페니드', 'ritalin', 'リタリン', 'methylin']], ['dmph', ['focalin']], ['oros', ['콘서타', 'concerta', 'コンサータ']],
  ['aptensio', ['aptensio']], ['quillivant', ['quillivant']], ['quillichew', ['quillichew']], ['cotempla', ['cotempla']], ['daytrana', ['daytrana']], ['azstarys', ['azstarys']],
  ['ldx', ['vyvanse', '바이반스', 'ビバンセ']], ['ampir', ['adderall', 'evekeo']], ['mydayis', ['mydayis']], ['adzenys', ['adzenys']], ['dyanavel', ['dyanavel']],
  ['dexir', ['dexedrine', 'zenzedi']], ['xelstrym', ['xelstrym']], ['desoxyn', ['desoxyn']],
  ['atx', ['스트라테라', 'strattera', 'ストラテラ', 'atomoxetine', '아토목세틴']], ['qelbree', ['qelbree', 'viloxazine']],
  ['alpha', ['インチュニブ', 'intuniv', 'guanfacine', 'kapvay', '켑베이', 'clonidine', '클로니딘', '구안파신']],
];
export const drugKind = (name = '') => { const n = name.toLowerCase(); return (DRUG_NAMES.find(([, ws]) => ws.some((w) => n.includes(w.toLowerCase()))) || ['unknown'])[0]; };

// 0~24시간을 0.05시간 간격으로 계산해 두고 (약 종류마다 한 번) 꺼내 쓴다
const DT = 0.05;
const curveCache = {};
function concCurve(kind) {
  if (curveCache[kind]) return curveCache[kind];
  const d = DRUGS[kind];
  const gut = d.parts.map((p) => (p.ka ? p.f : 0));
  let body = 0;
  const out = [];
  for (let i = 0; i <= 24 / DT; i++) {
    const h = i * DT;
    out.push(body);
    let input = 0;
    d.parts.forEach((p, k) => {
      if (p.ka && h >= (p.lag || 0)) { const a = p.ka * gut[k] * DT; gut[k] -= a; input += a; }
      if (p.zero) { const [s, e] = p.zero; const u = (h - s) / (e - s); if (u >= 0 && u < 1) input += (p.f * Math.PI * u * Math.sin(Math.PI * u) * DT) / (e - s); } // 서서히 늘다가 부드럽게 끝나는 방출
    });
    body += input - d.ke * body * DT;
  }
  const max = Math.max(...out);
  return (curveCache[kind] = out.map((v) => v / max));
}
// 먹은 지 h시간일 때 상대 혈중 농도 (0~1)
export function effectAt(h, kind = 'oros') {
  if (h <= 0 || h >= 24) return 0;
  const c = concCurve(kind);
  const i = h / DT;
  const lo = Math.floor(i);
  return c[lo] + (c[lo + 1] - c[lo]) * (i - lo);
}
export function effectPhase(h, kind = 'oros') {
  const d = DRUGS[kind];
  if (h < 0) return '복용 전';
  if (d.cumulative) return '하루 종일 작용';
  if (h < d.on) return '효과 오르는 중';
  if (h < d.hold) return '효과 유지 중';
  if (h < d.end) return '효과 줄어드는 중';
  return '효과 끝남';
}
// 약효 흐름 그래프에서 고른 시각 읽기. since = 마지막으로 먹은 지 몇 시간(null = 아직 안 먹음), v = 그 시각 곡선 높이(0~1).
// 높음 · 낮음 같은 수준 말은 단계와 엇갈려 보여서 쓰지 않는다. 곡선 꼭대기 근처는 '가장 높은 때'.
// planned: 오늘 아직 안 먹었고 예정이 있으면 '오늘 복용 예정 {time}' (화면에서 {time} 을 채운다)
export function effectLabel(since, kind, v, planned) {
  if (DRUGS[kind].unknown) return since == null ? (planned ? '오늘 복용 예정 {time}' : '복용 전') : '이 약의 모양은 아직 없어요';
  if (DRUGS[kind].cumulative) return since == null ? (planned ? '꾸준히 쌓이는 약 · 오늘 복용 예정 {time}' : '꾸준히 쌓이는 약 · 복용 전') : '하루 종일 작용';
  if (since == null) return planned ? '오늘 복용 예정 {time}' : '복용 전';
  if (v >= 0.95) return '가장 높은 때'; // 꼭대기 근처만 (0.9면 OROS 는 아직 오르는 중인 1시간 전부터 걸린다)
  return effectPhase(since, kind);
}
// 같은 약을 여러 번 먹은 곡선 (선형 합, 하루 안 최고점 = 1). off: 기준 시각부터 먹은 시각(h)
export function doseCurve(off, kind) {
  const raw = (h) => off.reduce((sum, o) => sum + effectAt(h - o, kind), 0);
  let max = 0;
  for (let h = 0; h <= 24; h += 0.25) max = Math.max(max, raw(h));
  return (h) => raw(h) / (max || 1);
}
// 지금 약 상태 한 마디. doses: 그날 같은 약 복용 기록. 약효 흐름 머리 배지 · 홈 복약 카드 · 그래프 읽기가 같은 말을 쓴다
export function phaseNow(doses, now = new Date()) {
  const kind = drugKind(doses[0].name);
  const t0 = doses[0].at;
  const v = doseCurve(doses.map((d) => hoursBetween(t0, d.at)), kind);
  return effectLabel(hoursBetween(doses.at(-1).at, now), kind, v(hoursBetween(t0, now)));
}
// 그날 약효가 줄기 시작하는 때 { from, to, name } (약 설명서 기준 hold~end). 처지는 순간을 바로 남기게 묻는 시각.
// 쌓이는 약 · 모르는 약은 없음(null). 여러 약이면 가장 늦게 줄어드는 약 하나 (하루 두 번이면 마지막 복용 기준)
export function fadeWindow(s, day = dayKey()) {
  const at = (r) => { const k = DRUGS[drugKind(r.name)]; return k.cumulative || k.unknown ? null : { from: new Date(new Date(r.at).getTime() + k.hold * 3600000), to: new Date(new Date(r.at).getTime() + k.end * 3600000), name: r.name }; };
  const w = recordsOn(s, day).filter((r) => r.type === 'med').map(at).filter(Boolean).sort((a, b) => a.from - b.from).at(-1);
  // 밤 10시 넘어(다음 날 새벽 포함) 줄어드는 약은 묻지 않는다: 자는 시간에 깨우지 않게
  return w && dayKey(w.from) === day && w.from.getHours() < 22 ? w : null;
}
// 오늘 아직 안 먹은 다음 복용 { m, time, slot } (하루 두 번이면 2회차까지). 없으면 null
export function nextDose(s, now = new Date()) {
  const recs = recordsOn(s, dayKey(now)).filter((r) => r.type === 'med');
  const skipped = recordsOn(s, dayKey(now)).filter((r) => r.type === 'skip').map((r) => r.name); // '오늘은 건너뛰었어요'
  return medsOf(s).filter((m) => isMedDay(m, now) && !skipped.includes(m.name)).flatMap((m) => {
    const n = recs.filter((r) => r.name === m.name).length;
    return [m.time, m.time2].filter(Boolean).map((time, i) => ({ m, time, slot: i + 1 })).filter((x) => x.slot > n);
  }).sort((a, b) => a.time.localeCompare(b.time))[0] || null;
}
// 'HH:MM' 이 d 날짜의 몇 시인지 (Date)
export const atTime = (hhmm, d = new Date()) => { const [h, m] = hhmm.split(':').map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; };

// ---------- 글에서 키워드 찾기 ----------
// ponytail: 단어 포함 여부로 찾는 단순 규칙. 실제 AI 연결 시 이 함수만 서버 호출로 바꾼다.
// 집중 키워드: 같은 글에 점심 · 오후 말이 있을 때만 '오후 집중 저하', 아침 · 저녁 · 하루 종일이면 그냥 '집중 저하' (r.pm)
const PM_WORDS = ['점심', '오후', '밥 먹고', '밥먹고', 'lunch', 'afternoon', '昼', '午後'];
// '안 피곤했다'처럼 피로를 부정한 문장. 피로 · 잠 부족 규칙에서 뺀다 ('집중이 안 됐다'는 처짐이 맞아서 집중 규칙에는 넣지 않는다)
const NOT_TIRED = ['안 피곤', '안피곤', '피곤하지 않', '피곤하진 않', '피곤하지는 않', '피곤 안', '안 지쳤', '지치지 않', 'not tired', "n't tired", 'not exhausted', "n't exhausted", '疲れてな', '疲れていな', '疲れなかっ', '疲れはな'];
// '그만두고 싶진 않아' · '실수했지만 괜찮아' · '망했을까 봐 걱정했는데 잘 됐다'처럼 아니라고 한 문장은 속상함 · 자책으로 세지 않는다
const NOT_DOWN = ['싶진 않', '싶지 않', '싶지는 않', '괜찮', '잘 됐', '잘됐', '잘 끝', '까 봐', '까봐', "don't want to quit", "it's okay", 'turned out fine', '大丈夫', 'うまくいっ'];
const KW_RULES = [
  // '잠' 하나만 보면 잠깐 · 잠시도 걸려서 잠이 · 잠을 · 잠 못 처럼 붙여서 본다
  { kw: '잠 부족', ko: ['잠이', '잠을', '잠 못', '잠도', '잠 부족', '못 잤', '못 자', '늦게 잤', '새벽', '수면'], en: ['sleep', '2 am', 'tired'], ja: ['寝', '睡眠', '深夜'], not: ['잘 잤', '푹 잤', 'slept well', 'よく寝', ...NOT_TIRED] },
  { kw: '집중 저하', pm: '오후 집중 저하', ko: ['멍해', '멍했', '멍하', '멍때', '집중'], en: ['zoned', 'zoning', 'zone out', 'spaced out', 'fog', 'focus', 'concentrat'], ja: ['ぼんやり', '集中'], not: ['괜찮', '잘 됐', '잘됐', '잘 돼', '잘돼', '집중했', '집중이 됐', '집중됐', 'okay', 'fine', 'good', 'well', 'could focus', 'focused', '大丈夫', 'できた', '集中でき'] },
  // ja: 後回し · 明日に回す/回して · 手をつけられない (回す 하나만 보면 '洗濯機を回した'도 걸려서 앞말까지 본다)
  { kw: '미루기', ko: ['미뤘', '미루', '미룬', '미뤄', '보고서'], en: ['put off', 'delay', 'procrastinat', 'report'], ja: ['先延ばし', '後回し', '明日に回', '明日へ回', '手をつけられ', '手を付けられ', '手がつけられ', 'レポート'] },
  { kw: '마감 압박', ko: ['마감'], en: ['deadline'], ja: ['締め切り', '締切'] },
  { kw: '약 먹음 · 오전', ko: ['약 먹', '약을 먹'], en: ['med', 'pill'], ja: ['薬'] },
  { kw: '불안', ko: ['불안', '초조', '걱정', '긴장', '조급'], en: ['anxious', 'worried', 'nervous', 'tense', 'on edge'], ja: ['不安', '心配', '緊張', '焦'] },
  { kw: '짜증', ko: ['짜증', '화가', '화났', '화나', '화도 나', '화도 났', '열받'], en: ['snapped', 'irritat', 'annoyed', 'angry', 'frustrat'], ja: ['イライラ', '腹が立', 'ムカ'] },
  { kw: '속상함', ko: ['속상', '서운', '슬펐', '슬퍼', '우울', '마음이 무거', '그만두고 싶', '다 놓고 싶', '포기하고 싶', '다 그만'], en: ['upset', 'sad', 'hurt', 'heavy heart'], ja: ['悲し', '落ち込', '傷つ'], not: NOT_DOWN },
  { kw: '자책', ko: ['자책', '내 탓', '내탓', '내 잘못', '한심', '또 실수', '실수했', '실수해서', '망쳤', '망했'], en: ['guilty', 'my fault', 'blame myself', 'ashamed'], ja: ['自分のせい', '自分を責め', '罪悪感'], not: NOT_DOWN },
  { kw: '외로움', ko: ['외로', '쓸쓸'], en: ['lonely'], ja: ['寂し', '孤独'] },
  { kw: '감정 기복', ko: ['울었', '기복', '오르내'], en: ['cried', 'mood swing'], ja: ['泣', '気分の波'] },
  // 앞으로 할 계획('내일은 산책해봐야지')은 한 일이 아니라서 뺀다
  { kw: '운동', ko: ['운동', '산책', '헬스'], en: ['workout', 'walk', 'gym', 'exercise'], ja: ['運動', '散歩'], not: ['못', '안 ', '않', "n't", 'not ', 'skip', 'miss', 'できな', 'しなかっ', '봐야지', '해야지', '할 거', '할거', '하려고', '갈 거', '가려고', '할게', 'will ', "i'll", 'i’ll', 'tomorrow', 'gonna', 'wanna', 'want to', 'going to', 'plan to', '明日', 'つもり', '予定', 'しよう', 'したい'] },
  { kw: '피로', ko: ['피곤', '지쳤', '지친', '녹초', '무기력', '기운이 없', '기운 없'], en: ['exhausted', 'worn out', 'drained', 'wiped out', 'fatigue'], ja: ['疲れ', 'くたくた', '無気力', 'だる', 'ダル', 'しんど'], not: NOT_TIRED }, // だる: だるい · だるくて · だるかった
  // 좋았던 순간: 좋은 말만 있는 글이 '일상 기록'으로만 남지 않게. 처짐 분석에는 안 들어간다
  { kw: '좋았던 순간', ko: ['뿌듯', '개운', '상쾌', '나아졌', '나아진', '좀 나아', '기뻤', '행복'], en: ['proud', 'refreshed', 'felt better', 'feel better', 'relieved', 'happy'], ja: ['誇らし', 'すっきり', '良くなっ', 'よくなっ', '嬉し', 'ほっと'], not: ['않', '안 ', '못', "n't", 'not ', 'ない', 'なかっ'] },
];
export const KEYWORDS = [...KW_RULES.flatMap((r) => (r.pm ? [r.kw, r.pm] : [r.kw])), '일상 기록'];
export function extractKeywords(text, locale = 'ko') {
  const t = (text || '').toLowerCase();
  if (!t.trim()) return [];
  // 같은 문장 안에 부정 · 반대 표현(r.not)이 있으면 그 문장에선 세지 않는다 ('운동도 못 갔어요' → 운동 아님)
  // ponytail: 문장 단위 단순 규칙. 실제 AI 연결 시 서버 판단으로 바꾼다.
  const clauses = t.split(/[.!?。\n,]/);
  const pm = PM_WORDS.some((w) => t.includes(w));
  // 앱 언어와 다른 언어로 써도 찾도록 세 언어 단어를 늘 함께 본다 (locale 은 예전 호출 호환용)
  const hits = KW_RULES.filter((r) => clauses.some((c) => [...r.ko, ...r.en, ...r.ja].some((w) => c.includes(w)) && !(r.not || []).some((x) => c.includes(x)))).map((r) => (r.pm && pm ? r.pm : r.kw));
  // 위기 글의 '약을 다 먹겠다'는 복약이 아니다
  const safe = isCrisis(t) ? hits.filter((k) => k !== '약 먹음 · 오전') : hits;
  return safe.length ? safe : ['일상 기록'];
}
// 위기 글: 자살 · 자해 · 과다 복용 말. 키워드보다 먼저 보고, 걸리면 화면이 질문을 멈추고 나라별 위기 카드를 띄운다.
// ponytail: 단어 포함 규칙. 놓치는 말이 있을 수 있어 단어를 늘려 가고, 서버 AI가 붙으면 그 판단을 더한다
const CRISIS_WORDS = ['죽고 싶', '죽고싶', '죽어 버리', '죽어버리', '자살', '자해', '사라지고 싶', '살고 싶지 않', '살기 싫', '목숨을', '뛰어내리', '약을 한꺼번에', '약을 다 먹', '손목을 긋',
  'kill myself', 'suicid', 'want to die', 'wanna die', 'end my life', 'self harm', 'self-harm', 'hurt myself', 'cut myself', 'take all my pills', 'overdose', 'better off dead', "don't want to live", 'no reason to live',
  '死にたい', '自殺', '自傷', '消えたい', '生きていたくない', '生きたくない', 'リストカット', '飛び降り', '薬を全部', 'オーバードーズ'];
export const isCrisis = (text) => { const x = (text || '').toLowerCase(); return CRISIS_WORDS.some((w) => x.includes(w)); };

// 기록 대화: 첫 대답에 이미 때 · 마음이 들어 있으면 그 질문은 건너뛴다
const TIME_WORDS = ['아침', '오전', '점심', '밥 먹고', '밥먹고', '오후', '저녁', '밤', '새벽', '종일', 'morning', 'afternoon', 'evening', 'night', 'lunch', 'all day', '朝', '午前', '昼', '午後', '夕方', '夜', '一日中'];
// 직접 쓴 말에서 때를 대표 시각으로 ('언제' 칩과 같은 값). 대화가 '언제' 질문을 건너뛰었을 때 기록 시각으로 쓴다
// 앞에서부터 먼저 걸리는 것: '오후 늦게'가 '오후'보다, '종일'이 다른 때보다 앞선다. 새벽은 약 전후가 애매해서 쓰지 않는다
const TIME_AT = [
  [['종일', 'all day', '一日中'], 'all'], [['오후 늦게', '늦은 오후', 'late afternoon', '夕方'], 16], [['점심', '밥 먹고', '밥먹고', 'lunch', '昼'], 13],
  [['오후', 'afternoon', '午後'], 15], [['오전', '午前'], 10], [['아침', 'morning', '朝'], 8], [['저녁', 'evening'], 19], [['밤', 'night', '夜'], 21],
];
export const timeFromText = (text) => { const t = (text || '').toLowerCase(); const hit = TIME_AT.find(([ws]) => ws.some((w) => t.includes(w))); return hit ? hit[1] : null; };
export const hasTime = (text) => { const t = (text || '').toLowerCase(); return TIME_WORDS.some((w) => t.includes(w)); };
export const FEEL_KWS = ['불안', '짜증', '속상함', '자책', '외로움', '감정 기복'];
const FEEL_WORDS = ['답답', '무기력', '덤덤', '홀가분', '기뻤', '기분이', '마음이', '뿌듯', '개운', '신났', '신나', '행복', 'felt', 'feel', 'relieved', 'happy', 'proud', 'refreshed', 'excited', '嬉し', 'ほっと', '気持ち', '誇らし', 'すっきり', 'ワクワク'];
export const hasFeeling = (text, locale = 'ko') => { const t = (text || '').toLowerCase(); return FEEL_WORDS.some((w) => t.includes(w)) || extractKeywords(t, locale).some((k) => FEEL_KWS.includes(k)); };
// 몸 이야기가 이미 있으면 '몸은 어땠어요?'를 건너뛴다. 멍한 머리는 '머리가 멍해요' 상태로도 남긴다 (처짐 신호)
const BODY_WORDS = ['몸이', '머리가', '멍하', '멍해', '멍했', '졸려', '졸렸', '졸리', '두근', '입맛', '피곤', '무거', '아팠', '아프', 'body', 'headache', 'sleepy', 'fog', 'zoned', 'heavy', 'heart rac', 'appetite', '体', '頭', '眠', 'ぼんやり', 'だる'];
export const hasBody = (text) => { const t = (text || '').toLowerCase(); return BODY_WORDS.some((w) => t.includes(w)); };
export const hasFog = (text) => /멍(해|했|하|한|때)|fog|zoned|zoning|zone out|spaced out|ぼんやり/i.test(text || '');
// 쌓인 키워드: 글 · 대화 키워드와 고른 상태 · 있었던 일 (기록 탭 하루 요약 · 멤버십 '키워드 N개'가 같은 정의를 쓴다)
export const kwSet = (rs) => new Set(rs.flatMap((r) => [...(r.keywords || []), ...(r.states || []), ...(r.events || [])]).filter((k) => k !== '일상 기록'));
// 이번 주에 이 키워드가 몇 번째인지 ('잠 부족'은 이번 주 3번째예요)
export function keywordCountThisWeek(s, kw) {
  const days = new Set(weekDays(0).map(dayKey));
  return s.records.filter((r) => days.has(dayKey(new Date(r.at))) && r.keywords?.includes(kw)).length;
}

// ---------- 패턴 분석 (나의 변화 · 제안) ----------
// range: 날짜 수(7, 30) 또는 null(전체)
export function inRange(s, range, today = new Date()) {
  if (!range) return s.records;
  const from = fromKey(dayKey(addDays(today, -(range - 1))));
  return s.records.filter((r) => new Date(r.at) >= from);
}
// '처진 날'의 신호 하나: 기분(지침 · 힘듦 · 무기력), 상태 '머리가 멍해요', 글 · 대화 키워드(집중 저하 · 피로).
// 나의 변화 · 달력 · AI · 리포트 · 유전자 카드가 모두 이 정의를 쓴다.
export const DIP_KWS = ['집중 저하', '오후 집중 저하', '피로'];
export const isDip = (r) => ((r.type === 'mood' || r.type === 'diary') && LOW_MOODS.includes(r.mood)) || !!r.states?.includes('머리가 멍해요') || !!r.keywords?.some((k) => DIP_KWS.includes(k));
// 그 시각에 처졌다고 볼 수 있는 기록: 기분 기록과 대화에서 말한 몸 상태('머리가 멍해요').
// 글 · 대화의 하루 기분은 하루를 돌아보며 남기니 시각으로 쓰지 않는다 (날 수에는 isDip 으로 들어간다)
// '하루 종일'이라고 답한 대화 기록(allDay)은 언제인지 모르니 시각 계산에서 뺀다
// 글로 쓰기에서 고른 기분(source 'diary')도 하루를 돌아보며 남긴 거라 시각으로 쓰지 않는다 (자책 글이 '가장 빨리 처진 날'이 되지 않게)
export const isDipMoment = (r) => !r.allDay && r.source !== 'diary' && ((r.type === 'mood' && LOW_MOODS.includes(r.mood)) || ((r.type === 'mood' || r.source === 'chat') && !!r.states?.includes('머리가 멍해요')));
const byDay = (rs) => rs.reduce((m, r) => { const k = dayKey(new Date(r.at)); (m[k] ||= []).push(r); return m; }, {});

export function analyze(s, range = 7, today = new Date()) {
  const rs = sorted(inRange(s, range, today));
  const days = byDay(rs);
  const dayKeys = Object.keys(days).sort();
  const moods = rs.filter((r) => r.type === 'mood');
  const moodCount = {};
  moods.forEach((r) => { moodCount[r.mood] = (moodCount[r.mood] || 0) + 1; });
  // 기본 5개는 늘 보여 주고, 나머지 기분(불안·졸림 등)은 기록이 있을 때만 더한다. 그래야 비율 합이 100%가 된다.
  const moodDist = MOODS.filter((m, i) => i < 5 || moodCount[m.id]).map((m) => ({ ...m, n: moodCount[m.id] || 0, pct: moods.length ? Math.round(((moodCount[m.id] || 0) / moods.length) * 100) : 0 }));
  const topMood = [...MOODS].sort((a, b) => (moodCount[b.id] || 0) - (moodCount[a.id] || 0))[0];
  // 가장 많은 기분이 둘 이상이면 '대체로 ~'라고 단정하지 않는다
  const topMoods = MOODS.filter((m) => moodCount[m.id] && moodCount[m.id] === moodCount[topMood.id]);

  const phraseCount = {};
  moods.forEach((r) => [...(r.states || []), ...(r.events || [])].forEach((p) => { phraseCount[p] = (phraseCount[p] || 0) + 1; }));
  const topPhrases = Object.entries(phraseCount).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ko, n]) => ({ ko, n }));

  // 약 먹고 '처짐'을 남기기까지 걸린 시간. 나의 변화 · 진료 리포트 · AI 가 모두 이 값을 쓴다.
  // 기준 약: 등록한 약 중 첫 번째 '바로 듣는 약'(쌓이는 약 atx · alpha 는 하루 시간과 상관없어 뺀다).
  // 그날 처음 처진 기록 하나를, 그보다 효과가 오르는 시간(DRUGS.on) 이상 앞서 먹은 마지막 기준 약에 잇는다.
  // → 하루 두 번 먹으면 처지기 전 회차부터 재고, 먹자마자 남긴 '지침'은 그 회차 약 때문이 아니라서 앞 회차로 넘어간다.
  // 2회차 이후는 먹고 LATER_MIN 시간 안의 기록을 그 회차로 치지 않는다 (13:10 2회차 → 14:05 지침 = '55분'이 되지 않게, 1회차부터 잰다)
  const LATER_MIN = 2;
  // 이름 없는 복약(약 등록 전)은 그대로 세고, 이름이 있는데 목록에 없는 약은 모양을 몰라서 뺀다
  const stim = (name) => !name || (!DRUGS[drugKind(name)].cumulative && !DRUGS[drugKind(name)].unknown);
  const primary = medsOf(s).find((m) => stim(m.name));
  const isDose = (r) => r.type === 'med' && (primary ? !r.name || r.name === primary.name : stim(r.name));
  const crash = [];
  const lateDips = []; // 약효가 끝나고 한참 뒤의 처짐 기록: 밤에 낮 일을 몰아 남겨 시각이 틀렸을 수 있어 빼고, 화면에서 시각을 확인하게 한다
  dayKeys.forEach((k) => {
    const doses = days[k].filter(isDose);
    if (!doses.length) return;
    for (const low of days[k].filter(isDipMoment)) {
      // 약효가 끝나고(DRUGS.end) 한참 지난 기록은 약과 잇지 않는다. 끝난 직후 처지는 건 알아차릴 핵심이라 긴 약은 1시간, 짧은 약은 2시간 둔다
      // (2시간이던 걸 줄임: 2주 시뮬레이션에서 밤 9시 반에 남긴 '지침' 하나가 '13시간 반'으로 평균을 끌어올렸다)
      const dose = doses.filter((d, i) => { const k = DRUGS[drugKind(primary?.name || d.name)]; const h = hoursBetween(d.at, low.at); return h >= (i ? Math.max(k.on, LATER_MIN) : k.on) && h <= k.end + (k.end >= 8 ? 1 : 2); }).at(-1); // 짧은 약(페니드 4시간)은 끝나고 1~2시간 뒤 반동이 흔해서 2시간 둔다
      // 5분 단위로 반올림: 09:00:05에 먹고 16:00에 남기면 6.99시간이 '6시간대'로 내려가지 않게
      if (dose) { crash.push({ day: k, h: Math.round(hoursBetween(dose.at, low.at) * 12) / 12, weekday: fromKey(k).getDay() }); return; }
      if (doses.some((d) => new Date(low.at) > new Date(d.at))) lateDips.push({ day: k, id: low.id });
    }
  });
  const avgCrashH = crash.length ? crash.reduce((a, c) => a + c.h, 0) / crash.length : null;
  // 화면에 보여 줄 범위 [from, to] 시간: 4일 이상이면 가운데 절반(사분위)을 내림 · 올림, 적으면 평균이 든 한 시간 칸
  const hs = crash.map((c) => c.h).sort((x, y) => x - y);
  const qt = (p) => hs[Math.min(hs.length - 1, Math.floor(p * hs.length))];
  const crashRange = !hs.length ? null : hs.length >= 4 ? [Math.floor(qt(0.25)), Math.max(Math.floor(qt(0.25)) + 1, Math.ceil(qt(0.75)))] : [Math.floor(avgCrashH), Math.floor(avgCrashH) + 1];
  const crashMed = medName(primary?.name || rs.find(isDose)?.name || '');

  // 처진 기록이 몰린 2시간 구간. 기록 2개 이상이 몰려야 구간으로 본다 (하나로는 '몰려 있어요'라 말하지 않는다).
  // 약 먹은 날 약 먹기 전에 남긴 기록은 약과 관계없는 시간이라 뺀다
  const lowHours = rs.filter(isDipMoment).map((r) => new Date(r.at).getHours());
  const beforeDose = (r) => { const d = days[dayKey(new Date(r.at))].find(isDose); return !!d && new Date(r.at) < new Date(d.at); };
  const winHours = rs.filter((r) => isDipMoment(r) && !beforeDose(r)).map((r) => new Date(r.at).getHours());
  let crashWindow = null;
  if (winHours.length >= 2) {
    let best = 1;
    // 구간은 기록이 있는 시각에서 시작한다: 16:00 · 16:30 기록이 '오후 3~5시'가 되지 않게 (같은 수면 앞 칸을 고르던 문제)
    for (let h = 6; h < 23; h++) {
      if (!winHours.includes(h)) continue;
      const n = winHours.filter((x) => x >= h && x < h + 2).length;
      if (n > best) { best = n; crashWindow = { from: h, to: h + 2 }; }
    }
  }
  const lowDays = dayKeys.filter((k) => days[k].some(isDip));

  // 잠 부족한 날 vs 아닌 날의 '미루기' 비율
  const hasSleepLack = (k) => days[k].some((r) => r.events?.includes('잠이 부족했어요') || r.keywords?.includes('잠 부족'));
  const hasProcrast = (k) => days[k].some((r) => r.keywords?.includes('미루기') || r.states?.includes('아무것도 하기 싫어요'));
  const sleepLack = dayKeys.filter(hasSleepLack);
  const sleptWell = dayKeys.filter((k) => !hasSleepLack(k));
  // 기준 약 먹은 날 vs 안 먹은 날의 '처진 날' 비율. 여러 약이면 기준 약(바로 듣는 약)으로 나눈다
  // (매일 먹는 쌓이는 약까지 세면 모든 날이 '먹은 날'이 된다). 바로 듣는 약이 없으면 아무 약이나
  const isLow = (k) => days[k].some(isDip);
  const isCmp = (r) => r.type === 'med' && (!primary || isDose(r));
  // 오늘은 기분 · 처짐 기록이 있을 때만 비교에 넣는다 (약만 먹고 아직 기분이 없는 오늘이 '힘 안 빠진 날'로 세지지 않게. 놓친 날 계산도 오늘은 뺀다)
  // 출시 테스트 뒤: 오늘만이 아니라 모든 날을 기분 · 글 기록이 있을 때만 비교에 넣는다 (약만 누른 날이 '안 처진 날'로 세지지 않게)
  const cmpKeys = dayKeys.filter((k) => days[k].some((r) => r.type === 'mood' || r.type === 'diary' || isDip(r)));
  const medDays = cmpKeys.filter((k) => days[k].some(isCmp));
  const noMedDays = cmpKeys.filter((k) => !days[k].some(isCmp));
  // 기준 약 예정일인데 안 먹은 날 (오늘은 하루가 안 끝나서 뺀다). 모두 같은 요일이면 그 요일을 알려 준다
  const missed = [];
  const first = recordDays(s)[0];
  if (primary && first) {
    const tk = dayKey(today);
    const from = range ? dayKey(addDays(today, -(range - 1))) : first;
    for (let d = fromKey(from > first ? from : first); dayKey(d) < tk; d = addDays(d, 1)) {
      if (isMedDay(primary, d) && days[dayKey(d)] && !days[dayKey(d)].some(isDose)) missed.push(dayKey(d)); // 아무 기록도 없는 날은 '기록 없음'이라 뺀다
    }
  }
  const missWd = [...new Set(missed.map((k) => fromKey(k).getDay()))];

  const weekdayLow = Array(7).fill(0);
  lowDays.forEach((k) => { weekdayLow[fromKey(k).getDay()]++; });

  return {
    records: rs, dayKeys, recordCount: rs.length, moodCount: moods.length,
    moodDist, topMood, topMoods, moodTie: topMoods.length > 1, topPhrases, crash, lateDips, avgCrashH, crashRange, crashMed, crashWindow, lowDays, weekdayLow, lowHours,
    sleep: { lack: sleepLack.length, lackProc: sleepLack.filter(hasProcrast).length, well: sleptWell.length, wellProc: sleptWell.filter(hasProcrast).length, days: sleepLack, procDays: sleepLack.filter(hasProcrast),
      verdict: compareRate(sleepLack.filter(hasProcrast).length, sleepLack.length, sleptWell.filter(hasProcrast).length, sleptWell.length) },
    med: { name: medName(primary?.name || ''), missed, missWeekday: missed.length >= 2 && missWd.length === 1 ? missWd[0] : null, on: medDays.length, onLow: medDays.filter(isLow).length, off: noMedDays.length, offLow: noMedDays.filter(isLow).length, onLowDays: medDays.filter(isLow), offLowDays: noMedDays.filter(isLow), offSkip: noMedDays.filter((k) => days[k].some((r) => r.type === 'skip')).length,
      verdict: compareRate(medDays.filter(isLow).length, medDays.length, noMedDays.filter(isLow).length, noMedDays.length) },
    enough: dayKeys.length >= 3,
  };
}

// 두 묶음(예: 약 먹은 날 · 안 먹은 날)의 비율 비교. 한쪽이 min일 미만이면 결론 내지 않고('early'),
// 15%p 안쪽이면 'same', 첫 묶음이 높으면 'more', 낮으면 'less'. 막대가 크게 달라 보이는데 '차이 없음'이라 말하지 않게.
// min 4: 3일 대 3일은 하루만 달라도 33%p 가 바뀌어서 결론을 내지 않는다. 모든 비교 카드(약 · 잠)가 이 값 하나를 쓴다
export const CMP_MIN = 4;
export function compareRate(n1, of1, n2, of2, min = CMP_MIN) {
  if (of1 < min || of2 < min) return 'early';
  const d = n1 / of1 - n2 / of2;
  return Math.abs(d) < 0.15 ? 'same' : d > 0 ? 'more' : 'less';
}

// 진료 준비 리포트: 최근 range일 기록을 의사에게 보여 줄 한 장으로 정리하고, 물어볼 질문을 규칙으로 고른다.
// ponytail: 규칙 4개. AI 서버를 붙이면 questions 만 서버 답으로 바꾼다.
export function visitSummary(s, range = 30, today = new Date()) {
  const a = analyze(s, range, today);
  // 기록을 시작하기 전 날은 '안 먹은 날'로 세지 않는다
  const first = recordDays(s)[0];
  const allDays = Array.from({ length: range }, (_, i) => addDays(fromKey(dayKey(today)), -i)).filter((d) => first && dayKey(d) >= first);
  // 아무 기록도 없는 날은 '안 먹은 날'이 아니라 '기록 없음'. 복약 비율은 기록이 있는 날로만 센다 ('건너뛰었어요'를 누른 날은 기록 있는 날)
  const days = allDays.filter((d) => recordsOn(s, dayKey(d)).length);
  const unlogged = allDays.length - days.length;
  const took = days.filter((d) => medOn(s, dayKey(d))).length; // 약을 하나라도 먹은 날 (약 등록 전 사용자용)
  // 약마다 따로: 예정일 중 그 약을 먹은 날. 예정이 아닌 날 먹은 건 세지 않아서 먹은 날이 예정일을 넘지 않는다.
  // 오늘은 아직 안 먹었으면 예정에서 뺀다 (하루가 안 끝났으니)
  const tk = dayKey(today);
  // 하루 두 번 먹는 약은 회차마다 센다 (1회차만 먹은 날을 다 먹은 날로 치지 않게). p = 예정 복용 중 먹은 비율.
  // 오늘은 먹은 회차까지만 예정으로 친다 (하루가 안 끝났으니)
  const perMed = medsOf(s).map((m, i) => {
    const slots = m.time2 ? 2 : 1;
    const cnt = (d) => Math.min(slots, recordsOn(s, dayKey(d)).filter((r) => r.type === 'med' && (r.name ? r.name === m.name : i === 0)).length);
    const rows = days.filter((d) => isMedDay(m, d)).map((d) => ({ n: cnt(d), plan: dayKey(d) === tk ? cnt(d) : slots })).filter((x) => x.plan);
    const planned = rows.reduce((x, r) => x + r.plan, 0);
    const taken = rows.reduce((x, r) => x + r.n, 0);
    const byDose = slots === 2 ? [1, 2].map((k) => ({ due: rows.filter((r) => r.plan >= k).length, took: rows.filter((r) => r.n >= k).length })) : null;
    // 빠진 것 중 '오늘은 건너뛰어요'로 일부러 안 먹은 날 (잊은 것과 구분해서 리포트에 밝힌다)
    const skipped = days.filter((d) => isMedDay(m, d) && dayKey(d) !== tk && !cnt(d) && recordsOn(s, dayKey(d)).some((r) => r.type === 'skip' && r.name === m.name)).length;
    return { name: medName(m.name), dose: m.dose || '', due: rows.length, took: rows.filter((r) => r.n).length, planned, taken, missed: planned - taken, skipped, byDose, p: planned ? Math.round((taken / planned) * 100) : null };
  }).filter((m) => m.due);
  const due = perMed[0]?.due || 0;
  const effects = {};
  a.records.filter((r) => r.type === 'reaction').forEach((r) => (r.effects || []).forEach((e) => { effects[e] = (effects[e] || 0) + 1; }));
  const topEffects = Object.entries(effects).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([ko, n]) => ({ ko, n }));
  const adherence = perMed.length ? Math.min(...perMed.map((m) => m.p)) : null; // 가장 낮은 약 기준
  const questions = [];
  // 평균은 3일 이상일 때만 질문으로 올린다 (1~2일은 우연일 수 있다)
  // 분 단위 평균 대신 시간 범위로 묻는다 (range). d 는 질문이 붙었는지 세는 데 그대로 둔다
  // 기준은 약효 길이에 맞춘다: 콘서타처럼 긴 약(지속 8시간)은 7시간에 처져도 물어볼 만하다 (6시간 고정이면 긴 약은 질문이 안 떴다). 짧은 약은 그대로 6시간
  const kc = DRUGS[drugKind(a.crashMed || '')];
  const crashAsk = Math.max(6, kc && !kc.unknown && !kc.cumulative ? kc.hold || 0 : 0);
  if (a.avgCrashH != null && a.avgCrashH < crashAsk && a.crash.length >= 3) questions.push({ ko: a.crashMed ? '{med} 먹고 {d}쯤 뒤에 처져요 ({n}일 기록). 괜찮을까요?' : '약 먹고 {d}쯤 뒤에 처져요 ({n}일 기록). 괜찮을까요?', d: a.avgCrashH, range: a.crashRange, med: a.crashMed, n: a.crash.length });
  topEffects.filter((e) => e.n >= 2).forEach((e) => questions.push({ ko: "'{e}' 반응이 {n}번 있었어요. 괜찮을까요?", e: e.ko, n: e.n }));
  // 빠진 횟수와 먹은 비율을 함께 ('잊어요 (78%)'가 빠진 비율로 읽히지 않게)
  // 건너뛰기로 남긴 날이 있으면 함께 밝힌다 (일부러 안 먹은 날이 '잊음'처럼 읽히지 않게)
  perMed.filter((m) => m.p < 80).slice(0, 1).forEach((m) => questions.push(m.skipped
    ? { ko: '{med} 예정 {due}번 중 {miss}번 빠졌어요 (먹은 비율 {p}%). 그중 {skip}번은 건너뛰기로 남겼어요. 복용 시간을 바꿔도 될까요?', med: m.name, due: m.planned, miss: m.missed, p: m.p, skip: m.skipped }
    : { ko: '{med} 예정 {due}번 중 {miss}번 빠졌어요 (먹은 비율 {p}%). 복용 시간을 바꿔도 될까요?', med: m.name, due: m.planned, miss: m.missed, p: m.p }));
  if (a.sleep.lack >= 3) questions.push({ ko: '잠이 부족한 날이 {n}일 있었어요. 약이 잠에 영향을 줄 수 있나요?', n: a.sleep.lack });
  // 기분이 계속 가라앉으면 맨 앞에: 기분을 남긴 날 7일 이상 중 절반 넘게 힘듦 · 무기력
  // '지침'은 빼고 센다: 이 앱에선 약효가 꺼지는 처짐을 남길 때 주로 고르는 기분이라, 우울감 질문이 처짐 질문 자리를 차지했다
  const moodDays = a.dayKeys.filter((k) => moodOn(s, k));
  const lowMoodDays = moodDays.filter((k) => ['hard', 'lethargic'].includes(moodOn(s, k)));
  if (moodDays.length >= 7 && lowMoodDays.length * 2 > moodDays.length) questions.unshift({ ko: '기분을 남긴 {of}일 중 {n}일은 가라앉은 기분이었어요. 우울감도 함께 봐 주실 수 있을까요?', n: lowMoodDays.length, of: moodDays.length });
  return { a, due, took, adherence, perMed, topEffects, unlogged, questions: questions.slice(0, 4) };
}

export function surveyCheck(s, range = 7) {
  const a = analyze(s, range);
  const rs = a.records;
  const procDays = a.dayKeys.filter((k) => rs.some((r) => dayKey(new Date(r.at)) === k && (r.keywords?.includes('미루기') || r.states?.includes('아무것도 하기 싫어요'))));
  // 홈에서 바로 남길 수 있는 길도 센다: 건너뛴 날 '깜빡했어요' · 글 · 대화의 '불안' 키워드 (기분 9칸까지 열어야만 셀 수 있으면 '없음'이 거짓으로 나온다)
  const forgetN = rs.filter((r) => r.events?.includes('약을 늦게 먹었어요') || (r.type === 'skip' && r.reason === '깜빡했어요')).length;
  const restless = rs.filter((r) => (r.type === 'mood' && r.mood === 'anxious') || r.keywords?.includes('불안')).length;
  // '기록에서도 보여요'는 3번 이상, 날로 세는 건 기록한 날의 1/4 이상일 때만 (18일 중 3일로 단정하지 않게)
  const status = (n, need, of) => (n >= need && (!of || n / of >= 0.25) ? 'confirmed' : n > 0 ? 'watching' : 'none');
  const ans = s.survey?.asrs || [];
  return [
    { ko: '생각이 많이 필요한 일을 미뤄요', answer: ans[3], n: procDays.length, of: a.dayKeys.length, status: status(procDays.length, 3, a.dayKeys.length), how: "홈의 '미루기'를 누르거나 글로 남기면 여기 모여요" },
    { ko: '약속이나 할 일을 깜빡해요', answer: ans[2], n: forgetN, status: status(forgetN, 3), how: "약을 건너뛴 날 '깜빡했어요'를 고르면 여기 모여요" },
    { ko: '가만히 앉아 있기 힘들어요', answer: ans[4], n: restless, status: status(restless, 3), how: "기분 '불안'이나 글로 남기면 여기 모여요" },
  ];
}

// 홈의 'AI 제안'. 어제 기록을 보고 하나만 고른다.
// 최근 3일 안에 '다음에'를 누른 제안, 2주 안에 '그저 그랬어요'라고 답한 제안은 건너뛰고 다음 후보를 고른다 (목업 Spec-05-5 · 05-6).
// 해 보기로 한 제안의 '해 볼 날'(st.for). 밤에 고른 '내일' 제안은 고른 다음 날이 해 볼 날이라 되묻기는 그다음 날에 한다
export const planDay = (k, st) => st.for || k;
// day 에 해 보기로 한 제안 [저장한 날, 값] (없으면 null)
export const suggestionOn = (s, day) => Object.entries(s.suggestions || {}).find(([k, x]) => x.status === 'accepted' && planDay(k, x) === day) || null;

export function suggestionFor(s, today = new Date()) {
  const y = recordsOn(s, dayKey(addDays(today, -1)));
  const a = analyze(s, 14, today);
  const past = (days) => Array.from({ length: days }, (_, i) => s.suggestions?.[dayKey(addDays(today, -1 - i))]).filter(Boolean);
  const skip = (id) => past(3).some((x) => x.id === id && x.status === 'later') || past(14).some((x) => x.id === id && x.feedback === 'meh');
  const cands = [];
  if (y.some((r) => r.events?.includes('잠이 부족했어요') || r.keywords?.includes('잠 부족')) && a.sleep.lack >= 2 && a.sleep.lackProc * 2 >= a.sleep.lack) {
    const tomorrow = today.getHours() >= 12; // 오전이 지났으면 내일 이야기
    cands.push({ id: 'morning-first', tomorrow, title: tomorrow ? '내일은 중요한 일을 오전에 먼저 해 볼까요?' : '중요한 일을 오전에 먼저 해 볼까요?', plain: '중요한 일을 오전에 먼저 해 볼까요?', why: "어제 '잠 부족'을 남겼어요. 그런 날 {n}일 중 {m}일은 오후에 '미루기'가 함께 나왔어요.", n: a.sleep.lack, m: a.sleep.lackProc });
  }
  if (a.crashWindow && a.lowDays.length >= 2) {
    const hr = today.getHours();
    const now = hr >= a.crashWindow.from && hr < a.crashWindow.to; // 지금이 그 시간 안이면 '지금'
    const tomorrow = hr >= a.crashWindow.to; // 그 시간이 다 지났으면 내일
    cands.push({ id: 'afternoon-break', tomorrow, now, title: now ? '지금 10분 쉬어 가 볼까요?' : tomorrow ? '내일 {h}엔 10분 쉬어 가 볼까요?' : '{h}엔 10분 쉬어 가 볼까요?', plain: '{h}엔 10분 쉬어 가 볼까요?', why: '최근 처진 기록이 {w}에 몰려 있어요.', from: a.crashWindow.from, to: a.crashWindow.to });
  }
  return cands.find((c) => !skip(c.id)) || null;
}

// 한국어 조사: 'X(으)로' · 'X을(를)' · 'X이(가)' · 'X은(는)' · 'X와(과)' 를 앞 글자 받침에 맞춰 고른다.
// 따옴표 · 괄호가 끼어 있으면 그 앞 한글을 본다 ("'지침'(으)로" → "'지침'으로"). 앞이 한글이 아니면 그대로 둔다.
const JOSA = { '(으)로': ['으로', '로'], '을(를)': ['을', '를'], '이(가)': ['이', '가'], '은(는)': ['은', '는'], '와(과)': ['과', '와'] };
export const josa = (s) => s.replace(/([가-힣])(['"’”」)\]]*)(\(으\)로|을\(를\)|이\(가\)|은\(는\)|와\(과\))/g, (_, ch, q, p) => {
  const jong = (ch.charCodeAt(0) - 0xac00) % 28;
  const has = p === '(으)로' ? jong !== 0 && jong !== 8 : jong !== 0; // 8 = ㄹ 받침은 '로'
  return ch + q + JOSA[p][has ? 0 : 1];
});

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;
