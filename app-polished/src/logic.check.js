// npm run check — 기록에서 값을 계산하는 핵심 로직이 맞는지 확인한다.
import assert from 'node:assert/strict';
import { isCrisis, NICK_RE, withUnit, hasBody, hasFog, isDip, isDipMoment, kwSet, nextDose, phaseNow, surveyCheck, DRUGS, hasFeeling, hasTime, josa, suggestionOn, MISS_DAYS, compareRate, effectLabel, addDays, analyze, awayDays, missNudge, drugKind, effectAt, answerTips, asrsPositive, visitSummary, dayKey, daysKnown, extractKeywords, fromKey, medOn, mmti, moodOn, streak, suggestionFor, weekDays, monthGrid } from './logic.js';

const today = new Date();
const at = (daysAgo, h, m = 0) => { const d = addDays(today, -daysAgo); d.setHours(h, m, 0, 0); return d.toISOString(); };
const s = { survey: { asrs: [3, 2, 3, 4, 2, 3] }, records: [] };
const add = (r) => s.records.push({ id: String(s.records.length), ...r });

// 3일 연속 기록 (오늘은 아직 없음)
for (const d of [1, 2, 3]) {
  add({ type: 'med', at: at(d, 8, 20) });
  add({ type: 'mood', at: at(d, 13, 50), mood: 'tired', states: ['머리가 멍해요'], events: d < 3 ? ['잠이 부족했어요'] : [] });
}
add({ type: 'diary', at: at(1, 21), text: '마감 때문에 보고서를 미뤘다', keywords: ['미루기', '마감 압박'] });
add({ type: 'diary', at: at(2, 21), text: '또 미뤘다', keywords: ['미루기'] });
add({ type: 'mood', at: at(5, 12), mood: 'good', states: [], events: [] });

assert.equal(streak(s), 3, '오늘 기록이 없으면 어제부터 연속을 센다');
assert.equal(daysKnown(s), 6, '첫 기록일부터 오늘까지');
assert.equal(moodOn(s, dayKey(addDays(today, -1))), 'tired');
assert.ok(medOn(s, dayKey(addDays(today, -2))));
assert.equal(medOn(s, dayKey(today)), null);

add({ type: 'mood', at: at(0, 9), mood: 'okay', states: [], events: [] });
assert.equal(streak(s), 4, '오늘 남기면 오늘까지 포함');

const a = analyze(s, 7);
assert.equal(a.crash.length, 3, '약 먹은 날 모두 지침 기록이 있다');
assert.ok(Math.abs(a.avgCrashH - 5.5) < 0.01, '8:20 → 13:50 = 5시간 반');
assert.deepEqual(a.crashWindow, { from: 13, to: 15 }, '13:50 처짐 셋 → 오후 1~3시 (기록이 있는 시각에서 시작)');
assert.equal(a.sleep.lack, 2);
assert.equal(a.sleep.lackProc, 2, '잠 부족한 두 날 모두 미루기');
assert.equal(a.moodDist.find((m) => m.id === 'tired').pct, 60);

// 기본 5개 밖의 기분(불안)도 분포에 들어가서 비율 합이 100% 근처가 된다
const s2 = { survey: {}, records: [...s.records, ...[1, 2, 3, 4, 5, 6].map((i) => ({ id: `a${i}`, type: 'mood', at: at(i % 3, 18), mood: 'anxious', states: [], events: [] }))] };
const a2 = analyze(s2, 7);
assert.ok(a2.moodDist.some((m) => m.id === 'anxious' && m.n === 6), '불안 6번이 분포에 있다');
const sum = a2.moodDist.reduce((x, m) => x + m.pct, 0);
assert.ok(sum >= 98 && sum <= 102, `비율 합 ${sum}%`);
assert.equal(a2.topMood.id, 'anxious');

assert.equal(suggestionFor(s)?.id, 'morning-first', '어제 잠 부족 + 미루기 패턴이면 오전 제안');
const yk = dayKey(addDays(new Date(), -1));
assert.equal(suggestionFor({ ...s, suggestions: { [yk]: { id: 'morning-first', status: 'later' } } })?.id, 'afternoon-break', '어제 다음에 → 3일간 다른 제안');
assert.equal(suggestionFor({ ...s, suggestions: { [yk]: { id: 'morning-first', status: 'accepted', feedback: 'meh' } } })?.id, 'afternoon-break', '그저 그랬던 제안은 2주간 건너뜀');
assert.equal(suggestionFor({ ...s, suggestions: { [yk]: { id: 'morning-first', status: 'accepted', feedback: 'helped' } } })?.id, 'morning-first', '도움 된 제안은 다시 나올 수 있음');

assert.ok(!extractKeywords('짜증이 나서 운동도 못 갔어요').includes('운동'), '운동 못 감 → 운동 아님');
assert.ok(extractKeywords('저녁에 산책했다').includes('운동'));
assert.ok(!extractKeywords('Focus was okay even in the afternoon', 'en').includes('오후 집중 저하'), '괜찮았던 오후 → 집중 저하 아님');
assert.ok(extractKeywords('마감 때문에 잠을 못 잤다').includes('잠 부족'), '못 잤다는 잠 부족 그대로');
assert.equal(asrsPositive([3, 2, 3, 4, 2, 3]), 5);
assert.equal(asrsPositive([1, 1, 1, 2, 2, 2]), 0);
const r = mmti([3, 2, 3, 4, 2, 3], ['procrastinate']);
// 고민은 여러 개 고를 수 있다. '감정 기복'이 들어 있으면 감정 축이 70 이상
assert.ok(mmti([0, 0, 0, 0, 0, 0], ['forget', 'emotion']).axes[2].score >= 70);
assert.equal(r.code, 'S-H-R-L');
assert.equal(r.group, 'explorer', '디자인 예시와 같은 결과');
assert.equal(mmti([0, 0, 0, 0, 0, 0]).group, 'architect');

assert.deepEqual(extractKeywords('새벽 2시에 자고 오후에 멍해서 보고서를 미뤘다'), ['잠 부족', '오후 집중 저하', '미루기']);
assert.deepEqual(extractKeywords('Slept at 2 AM, zoned out after lunch', 'en'), ['잠 부족', '오후 집중 저하']);
assert.deepEqual(extractKeywords('그냥 평범한 하루'), ['일상 기록']);

const w = weekDays(0);
assert.equal(w[0].getDay(), 1, '주는 월요일 시작');
// 달력도 주간 줄처럼 월요일 시작: 2026-11-01(일)은 앞에 빈칸 6개, 2026-06-01(월)은 0개
assert.equal(monthGrid(2026, 10).findIndex(Boolean), 6);
assert.equal(monthGrid(2026, 5).findIndex(Boolean), 0);
assert.equal(dayKey(fromKey('2026-11-05')), '2026-11-05');

// 설문 결과의 '내 답변에서 보인 점': 때때로(2) 이상만, 많이 고른 순, 같으면 문항 순
assert.deepEqual(answerTips([3, 1, 4, 2, null, 3]).map((x) => x.i), [2, 0, 5, 3]);
assert.equal(answerTips([0, 1, 1, 0, 1, 0]).length, 0);

// 진료 준비 리포트: 약 먹고 5.5시간 뒤 지침 → '약효가 일찍 떨어져요' 질문, 약 정보 없으면 복약률은 계산 안 함
const vs = visitSummary(s, 30);
assert.equal(vs.took, 3);
assert.equal(vs.adherence, null);
assert.ok(vs.questions[0].ko.startsWith('약 먹고 {d}쯤'));
assert.equal(vs.questions[0].n, vs.a.crash.length, 'A31 질문에도 며칠 평균인지 붙는다');

// 약 종류별 곡선: 최고 농도 시각(Tmax)이 문헌 값 근처인지 (IR 1.6h · OROS 7.9h · LDX 3.5h · 아토목세틴 1.8h)
const tmax = (k) => { let b = 0, bh = 0; for (let h = 0.05; h < 24; h += 0.05) if (effectAt(h, k) > b) { b = effectAt(h, k); bh = h; } return bh; };
for (const [k, want] of [['ir', 1.6], ['oros', 7.9], ['ldx', 3.5], ['atx', 1.8], ['cd', 4.5]]) assert.ok(Math.abs(tmax(k) - want) < 0.5, `${k} Tmax ${tmax(k)}`);
assert.equal(drugKind('콘서타 (메틸페니데이트)'), 'oros');
assert.equal(drugKind('메타데이트 CD (메틸페니데이트)'), 'cd');
assert.equal(drugKind('켑베이 (클로니딘)'), 'alpha');
assert.equal(drugKind('Ritalin LA'), 'rla', '리탈린 LA 는 속방 리탈린이 아니다');
// 약효가 줄어드는 때: 먹은 시각 + hold ~ + end. 쌓이는 약은 없음, 여러 약이면 가장 늦게 줄어드는 약
{
  const { fadeWindow } = await import('./logic.js');
  const d = new Date(); d.setHours(8, 0, 0, 0);
  const rec = (name, h = 8) => ({ id: name + h, type: 'med', name, at: new Date(new Date(d).setHours(h)).toISOString() });
  const w = fadeWindow({ records: [rec('콘서타 (메틸페니데이트)')] });
  assert.equal(w.from.getHours(), 18, '콘서타 8시 → 18시(10시간)부터');
  assert.equal(w.to.getHours(), 20);
  assert.equal(fadeWindow({ records: [rec('스트라테라 (아토목세틴)')] }), null, '쌓이는 약은 묻지 않는다');
  assert.equal(fadeWindow({ records: [rec('콘서타 (메틸페니데이트)', 13)] }), null, '23시에 줄어드는 약은 밤이라 묻지 않는다');
  assert.equal(fadeWindow({ records: [rec('콘서타 (메틸페니데이트)'), rec('페니드 (메틸페니데이트)', 14)] }).name, '콘서타 (메틸페니데이트)', '18시(콘서타) > 17시(페니드 14+3)');
}
// 설문 예상 확인: 홈에서 바로 남길 수 있는 길(건너뛴 이유 '깜빡했어요' · '불안' 키워드)도 센다
{
  const { surveyCheck } = await import('./logic.js');
  const now = new Date().toISOString();
  const sc = surveyCheck({ survey: {}, records: [{ id: 'k1', type: 'skip', name: 'x', reason: '깜빡했어요', at: now }, { id: 'k2', type: 'diary', text: '', keywords: ['불안'], at: now }] });
  assert.equal(sc[1].n, 1); assert.equal(sc[2].n, 1);
  assert.ok(sc.every((x) => x.how), '기록이 없을 때 어디서 남기는지 알려 준다');
}
// 엑셀 기준 나라별 목록: 목록의 약은 모두 곡선이 있고(직접 입력만 unknown), 엑셀 Tmax 근처에 봉우리가 있다
{
  const { PROFILES } = await import('./profiles.js');
  for (const loc of ['ko', 'en']) for (const m of PROFILES[loc].meds) assert.notEqual(drugKind(m.name), 'unknown', m.name);
  assert.equal(drugKind('Adderall (Amphetamine)'), 'ampir');
  assert.equal(drugKind('Adderall XR (Amphetamine)'), 'ampxr');
  assert.equal(drugKind('Focalin XR (Dexmethylphenidate)'), 'dmphxr');
  assert.equal(drugKind('Dexedrine Spansule (Dextroamphetamine)'), 'spansule');
  for (const [k, want] of [['rla', 5.5], ['aptensio', 8], ['quillivant', 5], ['dmph', 1.25], ['dmphxr', 6.5], ['azstarys', 2], ['ampir', 3], ['mydayis', 8.5], ['dexir', 3], ['spansule', 8], ['desoxyn', 4], ['daytrana', 8], ['xelstrym', 6]])
    assert.ok(Math.abs(tmax(k) - want) < 1, `${k} Tmax ${tmax(k).toFixed(2)} (엑셀 ${want})`);
}
assert.equal(drugKind('Strattera (Atomoxetine)'), 'atx');
assert.equal(drugKind('직접 입력한 약'), 'unknown', '목록에 없는 약은 다른 약 곡선을 빌리지 않는다');
assert.equal(effectLabel(3, 'unknown', 0.5), '이 약의 모양은 아직 없어요');
assert.ok(Object.keys(DRUGS).every((k) => effectAt(0, k) === 0));

// 기록이 뜸할 때 알림: 2일째 · 5일째만, 밤 9시 이후 · 오늘 기록이 있으면 · 끄면 안 보냄
{
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  const st = (ago, extra = {}) => ({ alarms: { miss: true }, records: [{ id: 'x', type: 'mood', mood: 'okay', at: addDays(noon, -ago).toISOString() }], ...extra });
  // 출시 테스트 뒤: 실제로 빈 날 수 (금 기록 · 토 쉼 · 일 = 1일)
  assert.equal(awayDays(st(2), noon), 1);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((d) => missNudge(st(d), noon)), [null, null, 2, null, null, 5, null]);
  const night = new Date(noon); night.setHours(21, 30);
  assert.equal(missNudge(st(2), night), null);
  assert.equal(missNudge(st(2, { alarms: { miss: false } }), noon), null);
  const back = st(2); back.records.push({ id: 'y', type: 'mood', mood: 'good', at: noon.toISOString() });
  assert.equal(missNudge(back, noon), null);
  assert.equal(missNudge({ alarms: {}, records: [] }, noon), null);
  assert.deepEqual(MISS_DAYS, [2, 5]);
}


// 약효 흐름 읽기: 꼭대기는 '가장 높은 때', 쌓이는 약은 '복용 전'만 따로 쓰지 않는다
{
  const ea = effectAt;
  for (const kind of ['ir', 'oros', 'mr', 'ldx', 'ampxr']) {
    let pk = 0;
    for (let h = 0; h < 24; h += 0.05) if (ea(h, kind) > ea(pk, kind)) pk = h;
    assert.equal(effectLabel(pk, kind, ea(pk, kind)), '가장 높은 때', `${kind} 최고점`);
    assert.notEqual(effectLabel(pk + 6, kind, ea(pk + 6, kind)), '가장 높은 때', `${kind} 최고점 지나면`);
  }
  assert.equal(effectLabel(null, 'oros', 0), '복용 전');
  assert.equal(effectLabel(null, 'atx', 0), '꾸준히 쌓이는 약 · 복용 전');
  assert.equal(effectLabel(3, 'alpha', 0.4), '하루 종일 작용');
}

// 1b: 숫자와 문장이 서로 · 데이터와 어긋나지 않게
{
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  const t0 = (ago, h, m = 0) => { const d = addDays(noon, -ago); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const CON = '콘서타 (메틸페니데이트)', STR = '스트라테라 (아토목세틴)', PEN = '페니드 (메틸페니데이트)';
  // 1) 복약은 약마다: 평일 콘서타 + 매일 스트라테라. 주말에 먹은 콘서타는 예정이 아니라 세지 않는다 → 먹은 날 ≤ 예정일
  {
    const rs = [];
    for (let i = 1; i <= 14; i++) {
      rs.push({ id: `c${i}`, type: 'med', name: CON, at: t0(i, 8) }); // 매일 먹음 (주말 포함)
      if (i % 2) rs.push({ id: `s${i}`, type: 'med', name: STR, at: t0(i, 20) });
      rs.push({ id: `m${i}`, type: 'mood', mood: 'okay', at: t0(i, 12) });
    }
    const st = { records: rs, meds: [{ name: CON, days: [1, 2, 3, 4, 5] }, { name: STR, days: [0, 1, 2, 3, 4, 5, 6] }] };
    st.med = st.meds[0];
    const v = visitSummary(st, 30, noon);
    assert.equal(v.perMed.length, 2);
    for (const m of v.perMed) assert.ok(m.took <= m.due && m.p <= 100, `${m.name} ${m.took}/${m.due}`);
    assert.equal(v.perMed[0].name, '콘서타');
    assert.equal(v.perMed[0].p, 100, '평일 예정일엔 다 먹음');
    assert.equal(v.perMed[1].took, 7, '스트라테라는 이틀에 한 번');
    assert.ok(v.questions.some((q) => q.med === '스트라테라'), '잊는 약 이름으로 질문');
  }
  // 2) 처지기까지: 기준 약은 바로 듣는 약, 쌓이는 약(스트라테라) 제외, 두 번 먹으면 처지기 전 회차부터, 먹자마자 남긴 지침은 앞 회차로
  {
    const rs = [
      { id: 'a1', type: 'med', name: PEN, at: t0(1, 8) }, { id: 'a2', type: 'med', name: PEN, at: t0(1, 13) }, { id: 'a3', type: 'mood', mood: 'tired', at: t0(1, 13, 10) }, // 13:10 → 8시 회차 기준 5h10m
      { id: 'b1', type: 'med', name: PEN, at: t0(2, 8) }, { id: 'b2', type: 'med', name: PEN, at: t0(2, 13) }, { id: 'b3', type: 'mood', mood: 'tired', at: t0(2, 15) }, // 15:00 → 13시 회차 2h
      { id: 'c1', type: 'med', name: PEN, at: t0(3, 8) }, { id: 'c2', type: 'mood', mood: 'tired', at: t0(3, 8, 10) }, // 효과 오르기 전 → 안 셈
      { id: 'd1', type: 'med', name: STR, at: t0(4, 20) }, { id: 'd2', type: 'mood', mood: 'tired', at: t0(4, 22) }, // 쌓이는 약만 → 안 셈
    ];
    const st = { records: rs, meds: [{ name: STR, days: [0, 1, 2, 3, 4, 5, 6] }, { name: PEN, days: [1, 2, 3, 4, 5] }] };
    const a = analyze(st, 7, noon);
    assert.equal(a.crashMed, '페니드', '쌓이는 약이 먼저 등록돼도 기준은 페니드');
    assert.deepEqual(a.crash.map((c) => Math.round(c.h * 60)).sort((x, y) => x - y), [120, 310]);
    assert.equal(visitSummary(st, 30, noon).questions.filter((q) => q.d != null).length, 0, '2일뿐이면 평균으로 질문하지 않는다');
  }
  // 3) 한쪽이 3일 미만이면 결론 내지 않는다
  assert.equal(compareRate(5, 5, 0, 1), 'early', '0% vs 100% 라도 안 먹은 날 1일이면 이르다');
  assert.equal(compareRate(2, 10, 3, 10), 'same', '10%p 차이는 같다고 본다');
  assert.equal(compareRate(1, 5, 4, 5), 'less');
  assert.equal(compareRate(4, 5, 1, 5), 'more');
  // 4) 기분이 같은 비율이면 '대체로'라고 하지 않는다
  {
    const st = { records: ['tired', 'good', 'meh'].map((mood, i) => ({ id: `t${i}`, type: 'mood', mood, at: t0(i + 1, 12) })) };
    const a = analyze(st, 7, noon);
    assert.ok(a.moodTie && a.topMoods.length === 3);
    assert.ok(!analyze({ records: [...st.records, { id: 'x', type: 'mood', mood: 'good', at: t0(1, 18) }] }, 7, noon).moodTie);
  }
  // 5) 잠 부족 · 미루기: 근거 날짜 목록 길이 = 문장의 숫자
  assert.equal(a.sleep.procDays.length, a.sleep.lackProc);
  // 7) 제안: 그 시간이 지났으면 내일 이야기
  {
    const late = new Date(); late.setHours(23, 0, 0, 0);
    const early = new Date(); early.setHours(7, 0, 0, 0);
    assert.equal(suggestionFor(s, late).tomorrow, true);
    assert.equal(suggestionFor(s, early).tomorrow, false);
    assert.ok(suggestionFor(s, late).title.startsWith('내일'));
  }
}

// 2-records
{
  // 1) 기분 기록을 고치면 그날 대표 기분이 바뀐다 (뒤에 저장한 대화 · 글의 기분보다 기분 기록이 이긴다)
  const k = dayKey(today);
  const st = { records: [
    { id: 'm', type: 'mood', mood: 'meh', at: at(0, 9) }, // '지침'에서 '보통'으로 고친 기분 기록
    { id: 'c', type: 'diary', source: 'chat', mood: 'tired', at: at(0, 10) },
  ] };
  assert.equal(moodOn(st, k), 'meh', '기분 기록이 대화 기분보다 우선');
  assert.equal(moodOn({ records: [st.records[1]] }, k), 'tired', '기분 기록이 없으면 대화 기분');
  // 2) 집중 키워드는 때를 따른다
  assert.deepEqual(extractKeywords('집중이 잘 안 됐어요. 아침'), ['집중 저하'], '아침이면 오후 집중 저하 아님');
  assert.deepEqual(extractKeywords('아침에 집중이 안 됐어요'), ['집중 저하']);
  assert.deepEqual(extractKeywords('집중이 잘 안 됐어요. 점심 뒤'), ['오후 집중 저하']);
  assert.ok(!extractKeywords('잠이 부족했어요. 오후 늦게').includes('오후 집중 저하'), '오후라는 말만으로는 집중 키워드가 안 붙는다');
  assert.ok(!extractKeywords('집중이 잘 됐어요').includes('집중 저하'), '좋은 상태 칩은 집중 저하가 아님');
  // 3) 감정 말
  assert.deepEqual(extractKeywords('긴장되고 속상했다, 내 탓 같아서 마음이 무겁다').sort(), ['불안', '속상함', '자책'].sort());
  assert.ok(extractKeywords('I snapped at my coworker', 'en').includes('짜증'));
  assert.ok(extractKeywords('felt guilty and nervous', 'en').includes('자책'));
  assert.ok(hasFeeling('속상했어요') && !hasFeeling('보고서를 미뤘어요'));
  assert.ok(hasTime('오전 중에 그랬어요') && hasTime('in the afternoon') && !hasTime('보고서를 미뤘어요'));
  // 5) 조사
  assert.equal(josa("오늘 기분은 '지침'(으)로"), "오늘 기분은 '지침'으로");
  assert.equal(josa("'무기력'(으)로 · 서울(으)로 · 페니드을(를) · 메디키넷을(를)"), "'무기력'으로 · 서울로 · 페니드를 · 메디키넷을", 'ㄹ 받침은 로');
  assert.equal(josa('CURATIO(으)로'), 'CURATIO(으)로', '한글이 아니면 그대로');
  // 16) 밤에 고른 '내일' 제안: 되묻기는 해 볼 날의 다음 날
  const d0 = dayKey(addDays(today, -1)); const d1 = dayKey(today);
  const sg = { suggestions: { [d0]: { id: 'x', status: 'accepted', for: d1 } } };
  assert.equal(suggestionOn(sg, d0), null, '고른 날 다음 날(해 볼 날)에는 되묻지 않는다');
  assert.equal(suggestionOn(sg, d1)[0], d0, '해 볼 날 = 오늘');
  assert.equal(suggestionOn({ suggestions: { [d0]: { id: 'x', status: 'accepted' } } }, d0)[0], d0, '예전 값(for 없음)은 고른 날 기준');
}

// r2A-logic
{
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  const t0 = (ago, h, m = 0) => { const d = addDays(noon, -ago); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const CON = '콘서타 (메틸페니데이트)', STR = '스트라테라 (아토목세틴)', PEN = '페니드 (메틸페니데이트)';
  // A1) 대화 · 글 신호도 처진 날: 대화 몸 상태(머리가 멍해요)는 시각까지, 키워드(집중 저하 · 피로) · 대화 기분은 날 수로
  {
    const rs = [
      { id: 'm1', type: 'med', at: t0(1, 8) }, { id: 'c1', type: 'diary', source: 'chat', states: ['머리가 멍해요'], keywords: ['오후 집중 저하'], at: t0(1, 14) },
      { id: 'm2', type: 'med', at: t0(2, 8) }, { id: 'd2', type: 'diary', source: 'text', keywords: ['피로'], at: t0(2, 21) },
      { id: 'm3', type: 'med', at: t0(3, 8) }, { id: 'c3', type: 'diary', source: 'chat', mood: 'lethargic', at: t0(3, 21) },
    ];
    const a = analyze({ records: rs }, 7, noon);
    assert.equal(a.lowDays.length, 3, '대화 · 글만 남긴 날도 처진 날');
    assert.equal(a.crash.length, 1, '시각은 대화에서 고른 몸 상태만 (밤에 쓴 글 시각으로 재지 않는다)');
    assert.equal(Math.round(a.crash[0].h), 6);
    assert.equal(a.med.onLow, 3);
  }
  // A3) 하루 두 번: 회차마다 · 질문은 빠진 횟수와 먹은 비율
  {
    const rs = [];
    let wd = 0; // 2회차는 '처음 두 평일'에 (i <= 2 로 두면 월요일엔 토 · 일이라 2회차가 하나도 안 생겨 실패했다)
    for (let i = 1; i <= 9; i++) {
      if (addDays(noon, -i).getDay() % 6 === 0) continue;
      rs.push({ id: `a${i}`, type: 'med', name: PEN, at: t0(i, 8) });
      if (++wd <= 2) rs.push({ id: `b${i}`, type: 'med', name: PEN, at: t0(i, 13) });
      rs.push({ id: `m${i}`, type: 'mood', mood: 'okay', at: t0(i, 12) });
    }
    const st = { records: rs, meds: [{ name: PEN, time: '08:00', time2: '13:00', days: [1, 2, 3, 4, 5] }] };
    const v = visitSummary(st, 30, noon);
    const m = v.perMed[0];
    assert.equal(m.byDose[0].took, m.byDose[0].due, '1회차는 다 먹음');
    assert.ok(m.byDose[1].took < m.byDose[1].due, '2회차는 빠짐');
    assert.equal(m.planned, m.due * 2);
    assert.ok(m.p < 80 && m.p > 50, `먹은 비율 ${m.p}`);
    const q = v.questions.find((x) => x.miss != null);
    assert.equal(q.miss, m.planned - m.taken);
    assert.ok(q.ko.includes('빠졌어요') && q.ko.includes('먹은 비율'));
  }
  // A5 · A6) 키워드 규칙
  assert.ok(!extractKeywords('잠깐 쉬었다가 잠시 걸었다').includes('잠 부족'), '잠깐 · 잠시는 잠 부족 아님');
  assert.ok(extractKeywords('잠을 설쳤다').includes('잠 부족') && extractKeywords('잠이 부족했어요').includes('잠 부족'));
  assert.ok(!extractKeywords('어제는 잠을 푹 잤다').includes('잠 부족'));
  assert.ok(extractKeywords('회의 때 화도 났다').includes('짜증'));
  assert.ok(extractKeywords('아침부터 머리가 멍하고 졸렸어').includes('집중 저하'));
  assert.ok(extractKeywords('너무 피곤하고 지쳤다').includes('피로'));
  assert.ok(extractKeywords('무기력했어요').includes('피로'));
  assert.ok(!extractKeywords('내일은 산책해봐야지').includes('운동'), '앞으로 할 계획은 운동 아님');
  assert.ok(!extractKeywords('주말엔 운동하려고 해').includes('운동'));
  assert.ok(extractKeywords('점심에 산책했다').includes('운동'));
  // A7 · 41i) 대화: 몸 · 마음 말이 이미 있으면 그 질문을 건너뛴다
  assert.ok(hasBody('머리가 멍하고 졸렸어') && !hasBody('보고서를 미뤘어'));
  assert.ok(hasFog('머리가 멍하고 졸렸어') && !hasFog('괜찮았어'));
  assert.ok(hasFeeling('점심 먹고 뿌듯했어') && hasFeeling('개운했다'));
  // A8 · 41f) 설문 · 대화 진행: 분모는 고정 (화면 코드에서 STEPS 전체 · TALK 길이로 센다) → 여기서는 생략
  // A27) 여러 약: 기준 약(콘서타)으로 먹은 날 · 안 먹은 날, 매번 월요일에 놓치면 요일을 알려 준다
  {
    const rs = [];
    for (let i = 1; i <= 21; i++) {
      const d = addDays(noon, -i);
      const wd = d.getDay();
      rs.push({ id: `s${i}`, type: 'med', name: STR, at: t0(i, 20) }); // 매일
      if (wd >= 2 && wd <= 5) rs.push({ id: `c${i}`, type: 'med', name: CON, at: t0(i, 8) }); // 월요일 · 주말 빼고
      rs.push({ id: `m${i}`, type: 'mood', mood: wd === 1 ? 'tired' : 'okay', at: t0(i, 14) });
    }
    const st = { records: rs, meds: [{ name: CON, time: '08:00', days: [1, 2, 3, 4, 5] }, { name: STR, time: '20:00', days: [0, 1, 2, 3, 4, 5, 6] }] };
    const a = analyze(st, 30, noon);
    assert.ok(a.med.off > 0, '쌓이는 약을 매일 먹어도 안 먹은 날이 있다');
    assert.equal(a.med.name, '콘서타');
    assert.equal(a.med.missWeekday, 1, '놓친 날이 모두 월요일');
    assert.equal(a.med.missed.length, 3);
    assert.equal(a.med.offLow, 3);
    assert.equal(analyze(st, 7, noon).med.missWeekday, null, '7일엔 월요일 하루뿐 → 말하지 않는다');
  }
  // A28 · A34) 처진 날은 한 정의: 오늘 기록도 같이 센다
  {
    const st = { records: [{ id: 'x', type: 'diary', source: 'chat', states: ['머리가 멍해요'], at: new Date().toISOString() }] };
    assert.ok(isDip(st.records[0]) && analyze(st, 7).lowDays.includes(dayKey()));
  }
  // A36) 기준 이상: 1~3번은 때때로 이상, 4~6번은 자주 이상
  assert.equal(asrsPositive([2, 0, 0, 2, 0, 3]), 2, '1번 때때로 · 6번 자주만 기준 이상 (4번 때때로는 아님)');
  // A38) MMTI 딱 50은 가운데 · 키워드 수 정의 하나
  assert.equal(mmti([2, 2, 2, 2, 2, 2]).axes[0].mid, true);
  assert.equal(mmti([3, 2, 3, 4, 2, 3]).axes[0].mid, false);
  assert.equal(kwSet([{ keywords: ['미루기', '일상 기록'], states: ['머리가 멍해요'] }, { events: ['잠이 부족했어요'], keywords: ['미루기'] }]).size, 3);
  // A29) 지금 약 상태: 배지 · 홈 · 그래프가 같은 말 (꼭대기면 '가장 높은 때')
  {
    const d0 = new Date(noon); d0.setHours(8, 0, 0, 0);
    const peakAt = new Date(d0.getTime() + 7.9 * 3600000);
    assert.equal(phaseNow([{ name: CON, at: d0.toISOString() }], peakAt), '가장 높은 때');
    assert.equal(effectLabel(null, 'atx', 0, true), '꾸준히 쌓이는 약 · 오늘 복용 예정 {time}', 'A30 안 먹은 쌓이는 약은 예정 시각');
  }
  // 41h) 잠금 화면 복약 알림: 1회차 먹었으면 2회차
  {
    const wd = new Date(noon); while (wd.getDay() % 6 === 0) wd.setDate(wd.getDate() + 1);
    const at8 = new Date(wd); at8.setHours(8, 5, 0, 0);
    const st = { records: [{ id: 'p', type: 'med', name: PEN, at: at8.toISOString() }], meds: [{ name: PEN, time: '08:00', time2: '13:00', days: [1, 2, 3, 4, 5] }] };
    const now = new Date(wd); now.setHours(12, 0, 0, 0);
    assert.deepEqual([nextDose(st, now).slot, nextDose(st, now).time], [2, '13:00']);
    assert.equal(nextDose({ ...st, records: [] }, now).slot, 1);
  }
  // A13) 설문 확인: 기록한 날 1/4 미만이면 '지켜보는 중'
  {
    const rs = Array.from({ length: 18 }, (_, i) => ({ id: `r${i}`, type: 'mood', mood: 'okay', at: t0(i + 1, 12), ...(i < 3 ? { keywords: ['미루기'] } : {}) }));
    assert.equal(surveyCheck({ records: rs, survey: { asrs: [] } }, 30)[0].status, 'watching', '18일 중 3일');
  }
  // A26) 제안: 그 시간 안이면 '지금'
  {
    const in1 = new Date(); in1.setHours(13, 5, 0, 0);
    const sg = suggestionFor({ ...s, suggestions: { [yk]: { id: 'morning-first', status: 'later' } } }, in1);
    assert.equal(sg.id, 'afternoon-break');
    assert.ok(sg.now && !sg.tomorrow && sg.title.startsWith('지금'));
  }
}

// r2B: 직접 입력 용량 단위 · 닉네임 규칙 (일본어 가나 · 한자)
assert.equal(withUnit('10'), '10mg');
assert.equal(withUnit(' 2.5 '), '2.5mg');
assert.equal(withUnit('0.5정'), '0.5정');
assert.equal(withUnit('10 mcg'), '10 mcg');
for (const ok of ['美咲', 'みさき', 'ミーちゃん', '陽菜', '하린', 'Harin01']) assert.ok(NICK_RE.test(ok), ok);
for (const bad of ['蓮', 'a', 'har in', '하린!', 'abcdefghijk']) assert.ok(!NICK_RE.test(bad), bad);

// r3A-logic
{
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  const t0 = (ago, h, m = 0) => { const d = addDays(noon, -ago); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const PEN = '페니드 (메틸페니데이트)', CON = '콘서타 (메틸페니데이트)';
  // 1) 하루 두 번: 2회차(13:10) 55분 뒤 지침은 1회차(08:10)부터 잰다
  {
    const st = { meds: [{ name: PEN, time: '08:00', time2: '13:00', days: [0, 1, 2, 3, 4, 5, 6] }], records: [
      { id: 'a', type: 'med', name: PEN, at: t0(1, 8, 10) }, { id: 'b', type: 'med', name: PEN, at: t0(1, 13, 10) }, { id: 'c', type: 'mood', mood: 'tired', at: t0(1, 14, 5) }] };
    const a = analyze(st, 7, noon);
    assert.equal(a.crash.length, 1);
    assert.ok(Math.abs(a.crash[0].h - (5 + 55 / 60)) < 0.01, `1회차 기준 5시간 55분 (${a.crash[0].h})`);
    // 2회차 2시간 넘어 남기면 2회차 기준
    st.records[2] = { id: 'c', type: 'mood', mood: 'tired', at: t0(1, 15, 40) };
    assert.ok(Math.abs(analyze(st, 7, noon).crash[0].h - 2.5) < 0.01);
  }
  // 2) 비교: 약만 먹고 기분이 아직 없는 오늘은 '먹은 날'에 넣지 않는다
  {
    const st = { meds: [{ name: CON, time: '08:00', days: [0, 1, 2, 3, 4, 5, 6] }], records: [
      { id: 'y', type: 'med', name: CON, at: t0(1, 8) }, { id: 'ym', type: 'mood', mood: 'okay', at: t0(1, 13) },
      { id: 'n', type: 'med', name: CON, at: t0(0, 8) }] };
    assert.equal(analyze(st, 7, noon).med.on, 1, '오늘(기분 없음)은 빠진다');
    st.records.push({ id: 'nm', type: 'mood', mood: 'tired', at: t0(0, 11) });
    assert.equal(analyze(st, 7, noon).med.on, 2, '오늘 기분이 있으면 들어간다');
  }
  // 3) 처진 시간대는 기록 2개 이상이 몰려야 · 약 먹기 전 기록은 빼고
  {
    const one = { records: [{ id: 'm', type: 'mood', mood: 'tired', at: t0(0, 8, 40) }] };
    assert.equal(analyze(one, 14, noon).crashWindow, null, '기록 하나로는 구간을 정하지 않는다');
    const st = { meds: [{ name: CON, time: '08:00', days: [0, 1, 2, 3, 4, 5, 6] }], records: [
      { id: 'd1', type: 'med', name: CON, at: t0(1, 9) }, { id: 'l1', type: 'mood', mood: 'tired', at: t0(1, 7, 30) },
      { id: 'd2', type: 'med', name: CON, at: t0(2, 9) }, { id: 'l2', type: 'mood', mood: 'tired', at: t0(2, 8) }] };
    assert.equal(analyze(st, 14, noon).crashWindow, null, '약 먹기 전 기록 둘은 구간이 아니다');
    st.records.push({ id: 'l3', type: 'mood', mood: 'tired', at: t0(1, 14) }, { id: 'l4', type: 'mood', mood: 'hard', at: t0(2, 15) });
    assert.deepEqual(analyze(st, 14, noon).crashWindow, { from: 14, to: 16 });
    assert.equal(suggestionFor(one, noon)?.id === 'afternoon-break', false);
  }
  // 4) 키워드 추가 (ko · en · ja) · 앞으로 할 계획은 운동 아님
  const kw = (x, l = 'ko') => extractKeywords(x, l);
  assert.ok(kw('보고서를 또 미뤄서 속상해요').includes('미루기'));
  assert.ok(kw('밥 먹고 나서 멍했어요').includes('오후 집중 저하') && hasTime('밥 먹고 나서 그랬어요'));
  assert.ok(kw('산책하고 나니 개운했다').includes('좋았던 순간') && kw('뿌듯했어요').includes('좋았던 순간'));
  assert.ok(!kw('하나도 개운하지 않았다').includes('좋았던 순간'));
  assert.ok(kw('I kept zoning out in class', 'en').includes('집중 저하') && kw('totally spaced out', 'en').includes('집중 저하') && hasFog('zone out'));
  for (const x of ["I'll hit the gym tomorrow", 'Gonna try to go for a walk', 'Want to go for a walk tomorrow', 'going to work out later']) assert.ok(!kw(x, 'en').includes('운동'), x);
  assert.ok(kw('Went to the gym', 'en').includes('운동'));
  for (const x of ['明日は運動するつもり', '明日散歩する予定', '散歩したい']) assert.ok(!kw(x, 'ja').includes('운동'), x);
  for (const x of ['レポートを後回しにした', '明日に回してしまった', '手をつけられない']) assert.ok(kw(x, 'ja').includes('미루기'), x);
  for (const x of ['だるい', '朝からだるくて', 'だるかった', 'しんどい']) assert.ok(kw(x, 'ja').includes('피로'), x);
  // 5) '가장 높은 때'는 꼭대기 근처만 (콘서타 7시간 = 아직 오르는 중)
  assert.notEqual(effectLabel(6.8, 'oros', effectAt(6.8, 'oros')), '가장 높은 때');
  assert.equal(effectLabel(7.9, 'oros', effectAt(7.9, 'oros')), '가장 높은 때');
  // 6) 비교 최소 일수: 7일 카드에서 3일 대 3일은 이르다
  assert.equal(compareRate(3, 3, 1, 3), 'early');
  {
    const st = { meds: [{ name: CON, time: '08:00', days: [0, 1, 2, 3, 4, 5, 6] }], records: [] };
    for (let i = 1; i <= 6; i++) {
      if (i <= 3) st.records.push({ id: `d${i}`, type: 'med', name: CON, at: t0(i, 8) });
      st.records.push({ id: `m${i}`, type: 'mood', mood: i <= 3 ? 'tired' : 'okay', at: t0(i, 14) });
    }
    const a = analyze(st, 7, noon);
    assert.deepEqual([a.med.on, a.med.off, a.med.verdict], [3, 3, 'early']);
  }
}

// 출시 가정 테스트 뒤 고친 것
{
  // 위기 글은 세 언어 모두, 일상 말은 아님
  assert.ok(['죽고 싶어요', 'I might take all my pills tonight', '消えたい'].every(isCrisis));
  assert.ok(!isCrisis('오늘 피곤해서 죽는 줄') && !isCrisis('약 먹고 일했다'));
  // 부정문 · 다른 언어 · 의성어
  assert.deepEqual(extractKeywords('하나도 안 피곤했고 집중도 잘 됐다'), ['일상 기록']);
  assert.deepEqual(extractKeywords("I wasn't tired and could focus well", 'en'), ['일상 기록']);
  assert.ok(extractKeywords('すごく疲れた', 'ko').includes('피로'), '앱 언어와 다른 언어도 찾는다');
  assert.ok(!hasFog('강아지가 멍멍 짖었다') && hasFog('머리가 멍했다'));
  // 기록 없는 날은 안 먹은 날이 아니다 / 비교는 기분 기록이 있는 날만
  const noon = new Date(); noon.setHours(12, 0, 0, 0);
  const t1 = (ago, h) => { const d = addDays(noon, -ago); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  const med = { name: '콘서타 (메틸페니데이트)', dose: '54mg', time: '08:00', days: [0, 1, 2, 3, 4, 5, 6] };
  const recs = [1, 3, 5].flatMap((d) => [{ id: `m${d}`, type: 'med', name: med.name, at: t1(d, 8) }, { id: `o${d}`, type: 'mood', mood: 'good', at: t1(d, 12) }]);
  recs.push({ id: 'k', type: 'skip', name: med.name, at: t1(2, 9) }, { id: 'p', type: 'med', name: med.name, at: t1(4, 8) });
  const v = visitSummary({ records: recs, meds: [med], med }, 30, noon);
  assert.deepEqual([v.perMed[0].planned, v.perMed[0].missed, v.unlogged], [5, 1, 1], '예정 5번 = 먹음 4 + 건너뜀 1, 기록 없는 오늘 1일은 빼고');
  assert.equal(v.perMed[0].dose, '54mg');
  const a = analyze({ records: recs, meds: [med], med }, 7, noon);
  assert.equal(a.med.on, 3, '약만 누르고 기분을 안 남긴 날(4일 전)은 비교에서 뺀다');
  assert.equal(nextDose({ records: [{ id: 'z', type: 'skip', name: med.name, at: new Date().toISOString() }], meds: [med], med }), null, '건너뛴 날은 더 묻지 않는다');
}

// '하루 종일' 대화 기록은 처진 날로는 세되, 처진 시각으로는 쓰지 않는다
assert.equal(isDipMoment({ type: 'mood', mood: 'tired', allDay: true }), false, '하루 종일은 시각 계산에서 뺀다');
assert.equal(isDipMoment({ type: 'mood', mood: 'tired' }), true, '보통 낮은 기분은 처진 순간');
assert.equal(isDip({ type: 'mood', mood: 'tired', allDay: true }), true, '하루 종일도 처진 날로는 센다');

console.log('logic check: all passed');
// 위기 단어까지는 아닌 힘든 말도 '일상 기록'으로 흘려보내지 않는다
assert.deepEqual(extractKeywords('또 실수해서 다 그만두고 싶다', 'ko'), ['속상함', '자책'], '또 실수 · 그만두고 싶다');
assert.deepEqual(extractKeywords('실수 없이 잘 끝냈다', 'ko'), ['일상 기록'], '실수 없이는 자책 아님');
console.log('logic check (adhd): passed');
// 2라운드: 부정문 오탐 · '망쳤'
for (const [s, want] of [['그만두고 싶진 않아. 그냥 좀 지쳤어', ['피로']], ['실수했지만 괜찮아', ['일상 기록']], ['망했을까 봐 걱정했는데 잘 됐다', ['불안']], ['발표 망쳤다', ['자책']], ['또 실수해서 다 그만두고 싶다', ['속상함', '자책']]]) {
  assert.deepEqual(extractKeywords(s, 'ko'), want, s);
}
console.log('logic check (r2 negation): passed');
// 2라운드: 직접 쓴 때 → 대표 시각
import('./logic.js').then(({ timeFromText }) => {
  assert.equal(timeFromText('잠을 설쳐서 오후에 멍하고 일을 미뤘어요'), 15);
  assert.equal(timeFromText('점심 먹고 졸렸어'), 13);
  assert.equal(timeFromText('오후 늦게 힘들었다'), 16);
  assert.equal(timeFromText('하루 종일 멍했어'), 'all');
  assert.equal(timeFromText('그냥 힘들었어'), null);
  console.log('logic check (r2 time words): passed');
});
// 2라운드: 긴 약(콘서타)은 효과 끝 +1시간 넘은 처짐을 평균에서 빼고 lateDips로, 6.99시간은 7시간으로
import('./logic.js').then(({ analyze, dayKey: dk }) => {
  const CON = '콘서타 (메틸페니데이트)';
  const at = (d, h, m = 0, s = 0) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, s, 0); return x.toISOString(); };
  const rs = [
    { id: 'm1', type: 'med', name: CON, at: at(2, 9, 0, 5) }, { id: 'l1', type: 'mood', mood: 'tired', at: at(2, 16) },
    { id: 'm2', type: 'med', name: CON, at: at(3, 8) }, { id: 'l2', type: 'mood', mood: 'tired', at: at(3, 21, 30) },
  ];
  const a = analyze({ records: rs, meds: [{ name: CON, days: [0, 1, 2, 3, 4, 5, 6] }] }, 7);
  assert.deepEqual(a.crash.map((c) => c.h), [7], '6.99시간 → 7, 13.5시간은 뺀다');
  assert.deepEqual(a.lateDips.map((x) => x.id), ['l2'], '뺀 기록은 lateDips로');
  console.log('logic check (r2 late dips): passed');
});
// 2라운드: 16:00 · 16:30 처짐이면 구간은 오후 4~6시
import('./logic.js').then(({ analyze }) => {
  const CON = '콘서타 (메틸페니데이트)';
  const at = (d, h, m = 0) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const rs = [{ id: 'a', type: 'med', name: CON, at: at(2, 9) }, { id: 'b', type: 'mood', mood: 'tired', at: at(2, 16) }, { id: 'c', type: 'med', name: CON, at: at(3, 9) }, { id: 'd', type: 'mood', mood: 'tired', at: at(3, 16, 30) }];
  const a = analyze({ records: rs, meds: [{ name: CON, days: [0, 1, 2, 3, 4, 5, 6] }] }, 7);
  assert.deepEqual(a.crashWindow, { from: 16, to: 18 });
  console.log('logic check (r2 crash window): passed');
});
import('./logic.js').then(({ isDipMoment, isDip }) => {
  assert.equal(isDipMoment({ type: 'mood', mood: 'hard', source: 'diary' }), false, '글로 쓰기 기분은 처진 시각에서 뺀다');
  assert.equal(isDip({ type: 'mood', mood: 'hard', source: 'diary' }), true, '처진 날로는 센다');
  console.log('logic check (r2 diary mood): passed');
});
// 2라운드: 콘서타 7시간 처짐 3일이면 처짐 질문, '지침'만 쌓인 날은 우울감 질문 안 함
import('./logic.js').then(({ visitSummary }) => {
  const CON = '콘서타 (메틸페니데이트)';
  const at = (d, h) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, 0, 0, 0); return x.toISOString(); };
  const rs = [];
  for (let d = 1; d <= 8; d++) rs.push({ id: `m${d}`, type: 'med', name: CON, at: at(d, 9) }, { id: `l${d}`, type: 'mood', mood: 'tired', at: at(d, 16) });
  const v = visitSummary({ records: rs, meds: [{ name: CON, days: [0, 1, 2, 3, 4, 5, 6] }] }, 30);
  assert.ok(v.questions.some((q) => q.d != null), '긴 약 7시간 처짐도 질문');
  assert.ok(!v.questions.some((q) => /우울감/.test(q.ko)), '지침만으로는 우울감 질문 안 함');
  console.log('logic check (r2 visit questions): passed');
});
import('./logic.js').then(({ visitSummary }) => {
  const CON = '콘서타 (메틸페니데이트)';
  const at = (d, h) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, 0, 0, 0); return x.toISOString(); };
  const rs = [];
  for (let d = 1; d <= 6; d++) rs.push(d <= 2 ? { id: `k${d}`, type: 'skip', name: CON, at: at(d, 9) } : { id: `m${d}`, type: 'med', name: CON, at: at(d, 9) }, { id: `l${d}`, type: 'mood', mood: 'okay', at: at(d, 16) });
  const v = visitSummary({ records: rs, meds: [{ name: CON, days: [0, 1, 2, 3, 4, 5, 6] }] }, 30);
  const q = v.questions.find((x) => x.skip != null);
  assert.ok(q && q.skip === 2 && q.miss === 2, '건너뛴 2번을 밝힌다');
  console.log('logic check (r2 skip vs miss): passed');
});
