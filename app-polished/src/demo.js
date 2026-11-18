// 개발 패널의 시나리오 사용자 데이터. 오늘 기준으로 지난 N일 기록을 만든다.
// 값이 매번 같도록 고정 시드 난수를 쓴다.
import { addDays, dayKey, extractKeywords, newId } from './logic.js';
import { initialState } from './store.js';
import { profile } from './profiles.js';

function rng(seed) {
  let x = seed;
  return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}
const at = (d, h, m) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x.toISOString(); };

const DIARIES = {
  ko: ['마감 때문에 새벽 2시에 잤다. 오전엔 약 먹고 괜찮았는데 점심 지나고부터 멍해져서 보고서를 또 미뤘다.', '오늘은 운동하고 일찍 잤더니 오후에도 집중이 괜찮았다.', '회의가 길어서 점심을 걸렀다. 오후에 머리가 멍했다.'],
  en: ['Slept at 2 AM due to a deadline. Felt fine in the morning after taking my meds, but zoned out after lunch and put off the report again.', 'Went for a workout and slept early, focus was okay even in the afternoon.', 'Long meeting, skipped lunch. Brain fog in the afternoon.'],
  ja: ['締め切りで深夜2時に寝た。午前中は薬を飲んで順調だったが、昼過ぎからぼんやりしてレポートをまた先延ばしにした。', '運動して早く寝たら午後も集中できた。', '会議が長くて昼を抜いた。午後はぼんやりした。'],
};

// 시나리오 테스트용 사용자. 같은 화면 · 같은 로직에 상태만 다르게 넣는다.
// nick · child 는 언어별 이름 (한국어 이름이 en · ja 화면에 나오지 않게). 그 언어 이름이 없으면 계정 이름을 쓴다
export const PERSONAS = [
  { id: 'seoyeon', locale: 'ko', label: '서연 · 7일째 · 1주 무료 체험' },
  { id: 'pro', locale: 'ko', label: '하린 · PRO 1년 · 유전자 결과 있음' },
  { id: 'minjun', locale: 'ko', label: '민준 · 첫 사용 · 기록 없음' },
  { id: 'parent', locale: 'ko', label: '지은 · 학부모 · 1년 플랜 · 자녀(도윤) 키트 결과 있음' },
  { id: 'usKit', locale: 'en', label: 'Sarah · US · PRO 3개월 · 키트 직접 구매 · 결과 있음' },
  { id: 'usFree', locale: 'en', label: 'Alex · US · 무료 · 키트 없음' },
];
const SETUP = {
  seoyeon: { acct: 0, days: 7, seed: 7, plan: { id: '1w', ago: 6 } },
  pro: { acct: 0, second: 3, nick: { ko: '하린', en: 'Harin', ja: '陽菜' }, email: 'harin.pro@example.com', days: 30, seed: 11, plan: { id: '1y', ago: 40 }, kitAgo: 30, asrs: [2, 3, 3, 2, 1, 2], concern: 'emotion' },
  minjun: { acct: 1, nick: { ko: '민준' }, email: 'minjun.new@gmail.com', days: 0, seed: 3 },
  parent: { acct: 0, main: 2, time2: '13:00', nick: { ko: '지은', en: 'Jenny', ja: '美穂' }, email: 'jieun.parent@example.com', days: 12, seed: 13, plan: { id: '1y', ago: 25 }, kitAgo: 18, child: { ko: '도윤', en: 'Danny', ja: '陽太' }, asrs: [2, 2, 3, 2, 1, 1], concern: 'forget' },
  usKit: { acct: 0, days: 21, seed: 5, plan: { id: '3m', ago: 35 }, kitAgo: 25, bg: '아메리카' },
  usFree: { acct: 1, days: 10, seed: 9, bg: '아메리카', gender: '답하지 않을래요' },
};

export function personaState(id = 'seoyeon', os = 'ios', loc) {
  const P = PERSONAS.find((x) => x.id === id) || PERSONAS[0];
  const c = SETUP[P.id];
  const locale = loc || P.locale;
  const p = profile(locale);
  const r = rng(c.seed);
  const today = new Date();
  const g = p.googleAccounts[c.acct];
  const nickname = c.nick?.[locale] || g.nick || g.name.split(' ')[0];
  const email = (c.nick && !c.nick[locale] ? null : c.email) || g.email; // 그 언어 이름이 없으면 메일도 그 언어 계정 것으로
  const child = c.child?.[locale] || c.child?.ko;
  const joined = Math.max(c.days, c.plan?.ago ?? 0, c.kitAgo ?? 0);
  const user = { provider: 'google', email, uid: email.split('@')[0], nickname, joinedAt: addDays(today, -joined).toISOString() };
  // 나라마다 약 목록 길이가 달라서 (ja 3개) 없는 번호면 목록의 마지막 약으로
  const medAt = (i) => p.meds[Math.min(i, p.meds.length - 1)];
  const pm = medAt(c.main || 0);
  const med = { name: pm.name, dose: pm.doses.at(-1), time: '08:00', ...(c.time2 ? { time2: c.time2 } : {}), days: [1, 2, 3, 4, 5] };
  // 함께 먹는 약 (병용): 저녁에 매일
  const pm2 = c.second != null && medAt(c.second);
  const med2 = pm2 && pm2.name !== pm.name ? { name: pm2.name, dose: pm2.doses[1] || pm2.doses[0], time: '20:00', days: [0, 1, 2, 3, 4, 5, 6] } : null;
  const records = [];
  const add = (x) => records.push({ id: newId(), ...x });

  for (let i = c.days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const isToday = i === 0;
    const weekday = d.getDay();
    const workday = weekday >= 1 && weekday <= 5;
    const skipped = i % 7 === 4; // 일주일에 한 번쯤 약을 안 먹은 날
    const sleepLack = r() < 0.4;
    const medH = 8;
    const medM = 10 + Math.floor(r() * 30);
    if (workday && !skipped && !isToday) add({ type: 'med', at: at(d, medH, medM), name: med.name, dose: med.dose, scheduled: '08:00' });
    if (med.time2 && workday && !skipped && !isToday && r() < 0.85) add({ type: 'med', at: at(d, 13, 5 + Math.floor(r() * 30)), name: med.name, dose: med.dose, scheduled: med.time2 });
    if (med2 && !isToday && r() < 0.9) add({ type: 'med', at: at(d, 20, 5 + Math.floor(r() * 20)), name: med2.name, dose: med2.dose, scheduled: '20:00' });
    if (isToday) continue; // 오늘은 비워 둔다. 직접 눌러 보도록.
    if (r() < 0.15 && i > 1) continue; // 기록 안 한 날

    const low = sleepLack || skipped || r() < 0.35;
    const crashH = 13 + Math.floor(r() * 2);
    add({
      type: 'mood', at: at(d, low ? crashH : 12 + Math.floor(r() * 6), Math.floor(r() * 59)),
      mood: low ? (r() < 0.7 ? 'tired' : 'hard') : ['good', 'okay', 'meh'][Math.floor(r() * 3)],
      states: low ? ['머리가 멍해요', ...(r() < 0.4 ? ['몸이 무거워요'] : [])] : [],
      events: [...(sleepLack ? ['잠이 부족했어요'] : []), ...(workday && r() < 0.5 ? ['일이나 마감이 많았어요'] : []), ...(!workday ? ['쉬는 날이었어요'] : [])],
      memo: '',
    });
    if (workday && !skipped && r() < 0.5) add({ type: 'reaction', at: at(d, 10, 30), effects: r() < 0.3 ? ['두근거려요'] : [], none: r() >= 0.3 });
    if (r() < 0.45) {
      const text = DIARIES[locale][sleepLack ? 0 : r() < 0.5 ? 1 : 2];
      const chat = r() < 0.4;
      const kws = extractKeywords(text, locale);
      add({ type: 'diary', at: at(d, 21, 10), text, keywords: kws, source: chat ? 'chat' : 'text', ...(chat ? { summary: text.split(/[.!?。]/)[0].trim(), mood: low ? 'tired' : 'okay' } : {}) });
    }
  }

  const fresh = c.days === 0;
  return {
    ...initialState(locale, os),
    account: user,
    users: [user],
    survey: { concern: [c.concern || 'procrastinate'], goals: ['약 먹는 걸 잊지 않기', '하루 상태를 짧게 남기기'], diagnosed: 'yes', takingMed: true, medTime: '08:00', gender: c.gender || '여성', background: c.bg || '동아시아 (한국 · 중국 · 일본 등)', job: '직장인', asrs: c.asrs || [3, 2, 3, 4, 2, 3], done: true, doneAt: user.joinedAt },
    consents: { terms: true, privacy: true, health: true, sensitive: !!c.kitAgo, age14: true, marketing: false, research: false },
    med: fresh ? null : med,
    meds: fresh ? [] : med2 ? [med, med2] : [med],
    records,
    visit: fresh ? null : { date: dayKey(addDays(today, 7)), time: '14:30', remind: true },
    plan: c.plan ? { id: c.plan.id, startedAt: addDays(today, -c.plan.ago).toISOString() } : null,
    kit: c.kitAgo ? { barcode: 'KIT-5757-2345', registeredAt: addDays(today, -c.kitAgo).toISOString(), for: c.child ? 'child' : 'me', ...(c.child ? { child } : {}) } : null,
    kitFor: c.child ? 'child' : 'me',
  };
}
// 예전 이름 (온보딩 미리보기에서 씀)
export const demoState = (locale = 'ko', os = 'ios') => personaState('seoyeon', os, locale);
