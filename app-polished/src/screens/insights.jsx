// 기록 탭 > 나의 변화 (+ 한 달 달력). 모든 숫자는 analyze()로 기록에서 계산한다.
import { useState } from 'react';
import { go, merge, reset, useStore } from '../store.js';
import { fmtDuration, fmtList, fmtMD, fmtRange, fmtWeekday, fmtYM, nb, paren, sep, t } from '../i18n.js';
import { BASE_MOODS, DRUGS, addDays, analyze, CMP_MIN, dayKey, drugKind, fromKey, isDip, isDipMoment, monthGrid, recordDays, suggestionFor, surveyCheck, visitSummary, weekDays } from '../logic.js';
import { AppHeader, Btn, Chip, Icon, Screen, TopBar, shareText } from '../ui.jsx';
import { getState } from '../store.js';
import { profile } from '../profiles.js';
import { chatTitle } from './ai.jsx';
import { HistoryLock, fullHistory, geneStatus, isChildKit, isOldDay } from './membership.jsx';
import { LEVELS, geneHighSymptoms } from '../gene.js';
import './insights.css';

const rangeMemo = { v: 7 };
// 붙인 대화 둘째 줄: 제목(첫 대답)을 또 쓰지 않고 '오늘 알아차린 것'의 나머지(때 · 마음 · 몸)를 잇는다
const talkBody = (r) => (r.notes || []).filter((x) => x !== r.summary).join(sep()) || r.text;
const RANGES = [{ v: 7, ko: '최근 7일', per: '지난 7일' }, { v: 30, ko: '최근 30일', per: '지난 30일' }, { v: null, ko: '전체 기간', per: '전체 기간' }];
// 기본 5개 다음은 app.css 에 있는 보조 색 (불안·졸림·설렘·무기력 순서로 쓰임)
const MOOD_COLORS = ['#D9EFEA', '#A9DCD1', '#5DB8A6', '#0B7F70', '#0A4F46', '#F2C34B', '#E98C8C', '#7C5CFC', '#2E66C0'];

// 13~15 같은 시간 구간을 나라별로: 오후 1~3시 / 1–3 PM / 13〜15時 (일본어는 24시간제)
export function hourRange(from, to) {
  const loc = getState().locale;
  const pm = from >= 12;
  const h = (x) => (x % 12 || 12);
  if (loc === 'en') return `${h(from)}–${h(to)} ${pm ? 'PM' : 'AM'}`;
  if (loc === 'ja') return `${nb(from)}〜${nb(`${to}時`)}`;
  return `${pm ? '오후' : '오전'} ${h(from)}~${h(to)}시`;
}
export function hourLabel(x) {
  const loc = getState().locale;
  const pm = x >= 12, h = x % 12 || 12;
  if (loc === 'en') return `${h} ${pm ? 'PM' : 'AM'}`;
  if (loc === 'ja') return nb(`${x}時`);
  return `${pm ? '오후' : '오전'} ${h}시`;
}
// '약 먹고 처지기까지' 옆에 붙이는 근거: 기준 약 이름과 며칠 평균인지 (1~2일뿐이면 '아직 n일'). 나의 변화 · 진료 리포트 · AI 가 같이 쓴다.
export const crashNote = (a) => [a.crashMed && t('{med} 기준', { med: a.crashMed }), t(a.crash.length < 3 ? '아직 {n}일 기록이에요' : '{n}일 평균', { n: a.crash.length })].filter(Boolean).join(sep());
// 기준 약 이름 (없으면 '약'): '콘서타 먹은 날' / '약 먹은 날'. 나의 변화 · AI · 리포트가 같이 쓴다
export const medLabel = (a) => a.med.name || t('약');
// '약 먹고 처지기까지'를 크게 보여 줄 때는 분 단위 평균 대신 시간 범위로 ('5~6시간'). 며칠 기록으로 분까지 단정하지 않게
export const crashSpan = (a) => (a.crashRange ? t('{a}~{b}시간', { a: a.crashRange[0], b: a.crashRange[1] }) : '—');
export const missLine = (a) => a.med.missWeekday != null && t('{med}을(를) 놓친 날이 모두 {w}이에요', { med: medLabel(a), w: wdLong(a.med.missWeekday) });
const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString(profile(getState().locale).intl, { month: 'long' });
// '4시간 48분' → ['4시간', '48분'] (ja '4時間48分' → ['4時間', '48分'])
// 막대 칸에 들어가면 한 줄 ('5h 33m'), 안 들어가면 시간 · 분 두 줄. '5시간 반'처럼 뒤쪽에 숫자가 없으면 늘 한 줄
// ponytail: 글자 폭은 어림값(영문 7px · 한글/일본어 12px, 12px 굵은 글씨 기준)
const durLines = (h, room) => {
  const s = fmtDuration(h).replace(/\u2060/g, '');
  if ([...s].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 12 : 7), 0) <= room) return [s];
  const p = s.replace('時間', '時間 ').trim().split(' ');
  return p.length > 1 && /\d/.test(p.at(-1)) ? p : [p.join(' ')];
};
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const wdLong = (wd) => fmtWeekday(addDays(fromKey('2026-11-01'), wd), 'long'); // 2026-11-01은 일요일

function Insights() {
  const s = useStore();
  // 달력 날짜 → 기록 → 뒤로 와도 고른 기간이 남게 (ponytail: 모듈 변수)
  const [range, setRangeRaw] = useState(rangeMemo.v);
  const setRange = (v) => { rangeMemo.v = v; setRangeRaw(v); };
  const a = analyze(s, range);
  const r = RANGES.find((x) => x.v === range);
  // 전체 기간은 플랜이 있을 때만. 단, 30일이 지난 기록이 아직 없으면 전체 = 최근 기록이라 잠그지 않는다
  const hasOld = !!recordDays(s)[0] && isOldDay(recordDays(s)[0]);
  const locked = range === null && !fullHistory(s) && hasOld;
  const name = s.account?.nickname;
  const soonN = s.visit ? Math.round((fromKey(s.visit.date) - fromKey(dayKey())) / 864e5) : null;
  const soon = soonN != null && soonN >= 0 && soonN <= 7 ? soonN : null;
  // 기간: 7일 · 30일은 오늘까지 포함한 실제 기간 (오늘 기록이 없어도), 전체는 첫 기록 ~ 마지막 기록
  const span = !a.dayKeys.length ? '' : range ? fmtRange(addDays(new Date(), -(range - 1)), new Date()) : fmtRange(fromKey(a.dayKeys[0]), fromKey(a.dayKeys.at(-1)), true);

  return (
    <Screen
      soft
      pad={16}
      tab="records"
      header={
        <div style={{ background: '#fff' }}>
          <AppHeader />
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected="false" onClick={() => reset('records')}>{t('기록')}</button>
            <button role="tab" aria-selected="true">{t('나의 변화')}</button>
          </div>
        </div>
      }
      mainStyle={{ background: 'var(--fill)' }}
    >
      <div className="col g12 pt16 pb24">
        <span className="h2" style={{ padding: '0 2px' }}>{name ? t('{name} 님의 {period}', { name, period: t(r.per) }) : t('나의 {period}', { period: t(r.per) })}</span>
        <div className="seg" style={{ background: '#fff' }}>
          {RANGES.map((x) => <button key={x.ko} aria-pressed={range === x.v} onClick={() => setRange(x.v)}>{t(x.ko)}{x.v === null && !fullHistory(s) && hasOld && <span className="pro" style={{ marginLeft: 4, height: 16, fontSize: 9, padding: '0 4px' }}>PRO</span>}</button>)}
        </div>
        {span && !locked && <span className="small" style={{ padding: '0 2px' }}>{span}{sep()}{t('기록 {n}번', { n: a.recordCount })}</span>}

        {locked ? (
          <HistoryLock title={t('전체 기간 흐름은 PRO에서 볼 수 있어요')} onRecent={() => setRange(30)} />
        ) : !a.enough ? (
          <div className="icard" style={{ alignItems: 'center', textAlign: 'center' }}>
            <Icon name="chart" size={40} color="var(--faint)" />
            <span className="ttl">{t('아직 기록이 적어요')}</span>
            {/* 오늘은 이미 남겼으면 '지금 남기기' 대신 내일을 말한다 (하루 하나만 세서 오늘 더 남겨도 날이 늘지 않는다) */}
            {a.dayKeys.includes(dayKey()) ? (
              <span className="small">{t('{n}일 더 기록하면 나의 변화를 보여 드려요. 오늘은 남겼으니, 내일 기분 하나만 눌러 주세요.', { n: 3 - a.dayKeys.length })}</span>
            ) : (
              <>
                <span className="small">{t('{n}일 더 기록하면 나의 변화를 보여 드려요. 기분 하나만 골라도 돼요.', { n: 3 - a.dayKeys.length })}</span>
                <Btn onClick={() => go('moodFlow')}>{t('지금 기분 남기기')}</Btn>
              </>
            )}
          </div>
        ) : (
          <>
            {canGuess(a) && <GuessCard a={a} guess={s.guess?.crash} />}
            {(!canGuess(a) || s.guess?.crash) && <>
            <div className="rowx g8" style={{ alignItems: 'stretch' }}>
              {/* 값이 없으면('—') 칸을 숨긴다: 바로 아래 '아직 몰라요' 카드가 왜 없는지 말해 준다 */}
              {!(canGuess(a) && s.guess?.crash) && a.crash.length > 0 && ( // 맞혀 보기에 답했으면 위 카드가 같은 숫자를 보여 준다
              <div className="stat2">
                <span className="small">{t('약 먹고 처지기까지')}</span>
                <span className="big">{crashSpan(a)}</span>
                <span className="tiny">{a.crash.length ? crashNote(a) : t('기록한 날 평균')}</span>
              </div>)}
              <div className="stat2">
                <span className="small">{t('가장 처지는 시간')}</span>
                <span className="big">{a.crashWindow && a.lowDays.length >= 2 ? hourRange(a.crashWindow.from, a.crashWindow.to) : '—'}</span>
                <span className="tiny">{t('{n}일 중 처진 날 {m}일', { n: a.dayKeys.length, m: a.lowDays.length })}</span>
              </div>
            </div>
            <CrashCard a={a} />
            </>}
            <MoodCard a={a} period={t(r.per)} />
            <PhraseCard a={a} />
            <WindowCard a={a} s={s} />
            <SleepCard a={a} />
            <MedCard a={a} />
            <WatchCard a={a} />
            {s.survey.done && <SurveyCard s={s} range={range || 3650} />}
          </>
        )}
        <MonthCard s={s} name={name} />
        {soon != null && (
          <button type="button" className="icard" style={{ flexDirection: 'row', alignItems: 'center', textAlign: 'left' }} onClick={() => go('visitReport')}>
            <Icon name="calendar" size={22} color="var(--teal)" />
            <span className="grow col g4"><span className="b">{t('{date} 진료 · 리포트 보기', { date: fmtMD(fromKey(s.visit.date)) })}</span><span className="small">{soon ? t('진료까지 {n}일 남았어요', { n: soon }) : t('오늘 진료가 있어요')}</span></span>
            <Icon name="caret" size={16} color="var(--faint)" />
          </button>
        )}
      </div>
    </Screen>
  );
}
Insights.label = '기록 · 나의 변화';

// ---------- 먼저 맞혀 보기 (알아차림) ----------
// 숫자를 바로 보여 주지 않고, 내 느낌을 한 번 누르게 한 뒤 내 기록과 나란히 보여 준다. 대화 없이 한 번 누르면 끝.
// ponytail: 질문은 '약 먹고 처지기까지' 하나. 다른 패턴(놓친 요일 · 잠 → 미루기)도 같은 틀로 늘릴 수 있다
// 선택지는 약 종류의 효과 시간(DRUGS.end)에 맞춘다: 속효형 1 · 2 · 3시간, 콘서타 4 · 7 · 10시간. '잘 모르겠어요'도 답으로 받는다
// (0.75 까지면 콘서타가 9시간에서 끝나, 약효가 줄 때 묻기로 모이는 10시간 안팎이 선택지에 없었다)
const guessHours = (a) => { const end = DRUGS[drugKind(a.crashMed)]?.end || 12; return [...new Set([0.35, 0.6, 0.85].map((f) => Math.max(1, Math.round(end * f))))]; };
const canGuess = (a) => a.avgCrashH != null && a.crash.length >= 3;
function GuessCard({ a, guess }) {
  const med = medLabel(a);
  if (!guess) {
    return (
      <div className="icard guess">
        <span className="small b em">{t('먼저 맞혀 보기')}</span>
        <span className="ttl">{t('{med} 먹고 몇 시간쯤 뒤에 처지는 것 같아요?', { med })}</span>
        <span className="small">{t('느낌대로 골라 주세요. 내 기록과 비교해 드려요.')}</span>
        <div className="rowx g8">
          {guessHours(a).map((h) => <Btn key={h} kind="secondary" size="md" onClick={() => merge('guess', { crash: h })}>{t('{n}시간쯤', { n: h })}</Btn>)}
        </div>
        <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => merge('guess', { crash: 'unsure' })}>{t('잘 모르겠어요')}</button>
      </div>
    );
  }
  // 범위 안이면 맞음, 밖이면 가까운 쪽 끝과의 차이
  const [lo, hi] = a.crashRange;
  const unsure = guess === 'unsure';
  const verdict = unsure ? t('내 기록으로는 이쯤이에요. 다음에 처질 때 시계를 한번 봐 주세요.')
    : guess >= lo && guess <= hi ? t('거의 맞았어요. 몸이 이미 알고 있었어요.')
      : guess < lo ? t('생각보다 {d} 늦게 와요.', { d: fmtDuration(lo - guess) }) : t('생각보다 {d} 일찍 와요.', { d: fmtDuration(guess - hi) });
  return (
    <div className="icard guess">
      <span className="small b em">{t('먼저 맞혀 보기')}</span>
      <span className="ttl">{verdict}</span>
      <div className="rowx g8" style={{ alignItems: 'stretch' }}>
        {!unsure && <div className="stat2"><span className="small">{t('내 느낌')}</span><span className="big">{t('{n}시간쯤', { n: guess })}</span></div>}
        <div className="stat2 on"><span className="small">{t('내 기록')}</span><span className="big">{crashSpan(a)}</span><span className="tiny">{crashNote(a)}</span></div>
      </div>
      <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => merge('guess', { crash: null })}>{t('다시 맞혀 보기')}</button>
    </div>
  );
}

// ---------- 진료 준비 리포트 ----------
// 의사에게 물어볼 질문 한 줄 (리포트 · AI 물어보기가 같이 쓴다)
export const fmtQuestion = (q) => t(q.ko, { ...q, d: q.range ? t('{a}~{b}시간', { a: q.range[0], b: q.range[1] }) : q.d != null ? fmtDuration(q.d) : '', e: q.e ? t(q.e) : '', med: q.med || '' });
function VisitReport() {
  const s = useStore();
  const v = visitSummary(s, 30);
  const { a } = v;
  const top = a.moodCount ? a.moodDist.find((m) => m.id === a.topMood.id) : null;
  // 항목마다 { k: 이름, v: 핵심 값(줄 배열 가능), n: 보조 설명 }. 값은 크게, 기준 · 일수는 작은 회색 줄로 나눠 읽기 쉽게
  // 복약은 약마다 한 줄 (예정일 중 그 약을 먹은 날), 하루 두 번 먹는 약은 회차마다 한 줄
  const medRows = v.perMed.length
    ? v.perMed.map((m, i) => ({ k: `${t('복약')}${sep()}${m.name}${m.dose ? ` ${m.dose}` : ''}`, v: m.byDose ? [t('1회차 {a}번 중 {b}번', { a: m.byDose[0].due, b: m.byDose[0].took }), t('2회차 {a}번 중 {b}번', { a: m.byDose[1].due, b: m.byDose[1].took })] : t('예정 {due}일 중 {n}일 ({p}%)', { due: m.due, n: m.took, p: m.p }),
      n: v.unlogged && !i ? t('기록이 없는 {n}일은 안 먹은 날로 세지 않았어요', { n: v.unlogged }) : '' }))
    : [{ k: t('복약'), v: t('{n}일 먹었어요', { n: v.took }) }];
  if (a.med.missWeekday != null) medRows.push({ k: t('{med} 놓친 날', { med: medLabel(a) }), v: t('{n}일 · 모두 {w}', { n: a.med.missed.length, w: wdLong(a.med.missWeekday) }) });
  const rows = [
    ...medRows,
    { k: t('약 먹고 처지기까지'), v: a.avgCrashH != null ? t('먹고 {d} 뒤', { d: crashSpan(a) }) : '—', n: a.avgCrashH != null ? crashNote(a) : '' },
    { k: t('처지는 시간'), v: a.crashWindow ? hourRange(a.crashWindow.from, a.crashWindow.to) : '—' },
    { k: t('불편한 반응'), v: v.topEffects.length ? fmtList(v.topEffects.map((e) => `${t(e.ko)} ${t('{n}번', { n: e.n })}`)) : t('없음') },
    { k: t('가장 많았던 기분'), v: top ? (a.moodTie ? `${a.topMoods.map((m) => t(m.short)).join(sep())} ${t('각 {p}%', { p: top.pct })}` : `${t(top.short)} ${top.pct}%`) : '—' },
  ];
  // PRO · 유전자 결과가 있고 동의를 유지한 사람만: 높게 나온 항목을 한 줄로
  if (geneStatus(s)?.done && s.geneSeen && s.consents.sensitive !== false && !isChildKit(s)) rows.push({ k: t('유전자 검사'), v: fmtList(geneHighSymptoms().map((x) => (s.locale === 'en' ? `${t(x.ko)}: ${t(LEVELS[x.level]).toLowerCase()}` : `${t(x.ko)} ${t(LEVELS[x.level])}`))), n: t('참고 · 진단 아님') });
  const flat = (x) => [].concat(x.v).join(sep());
  const qs = v.questions.map(fmtQuestion);
  // AI 탭 대화 요약에서 '한 달 리포트에 붙이기'를 켠 대화 (최근 30일)
  const since = addDays(new Date(), -30);
  const talks = s.records.filter((r) => r.report && r.source === 'chat' && new Date(r.at) >= since);
  const title = t('진료 준비 리포트');
  const share = async () => {
    const text = [title, ...rows.map((r) => `${r.k}: ${flat(r)}${r.n ? paren(r.n) : ''}`), '', t('의사에게 물어볼 것'), ...qs.map((q) => `- ${q}`), ...(talks.length ? ['', t('붙인 대화'), ...talks.map((r) => `- ${fmtMD(new Date(r.at))} ${chatTitle(r)}: ${talkBody(r)}`)] : [])].join('\n');
    shareText(title, text);
  };
  return (
    <Screen header={<TopBar title={title} />} footer={a.dayKeys.length >= 3 && <Btn kind="secondary" onClick={share}><Icon name="share" size={18} />{t('공유 · 저장')}</Btn>}>
      <div className="col g16 pt16 pb24">
        <span className="col g4">
          <span className="h2">{t('최근 30일 기록을 정리했어요')}</span>
          <span className="small">{s.visit ? `${t('다음 진료 {date}', { date: fmtMD(fromKey(s.visit.date)) })}${sep()}` : ''}{t('기록 {n}일', { n: a.dayKeys.length })}</span>
        </span>
        {a.dayKeys.length < 3 ? (
          <span className="sub">{a.dayKeys.length ? t('기록이 {n}일뿐이라 아직 정리하기 일러요. 3일 이상 남기면 여기에 정리돼요.', { n: a.dayKeys.length }) : t('최근 30일 기록이 없어요. 기분이나 복약을 남기면 여기에 정리돼요.')}</span>
        ) : (
          <>
            <div className="card col vrep">
              {rows.map((r) => (
                <div key={r.k} className="vrep-row">
                  <span className="small">{r.k}</span>
                  {[].concat(r.v).map((x) => <span key={x} className="vrep-v">{x}</span>)}
                  {r.n && <span className="tiny muted">{r.n}</span>}
                </div>
              ))}
            </div>
            <span className="label mt8">{t('의사에게 물어볼 것')}</span>
            <div className="card col g12">
              {qs.length ? qs.map((q) => <span key={q} className="rowx g8" style={{ alignItems: 'flex-start' }}><Icon name="chat" size={18} color="var(--teal)" style={{ marginTop: 2 }} />{q}</span>)
                : <span className="small">{t('눈에 띄는 변화는 없었어요. 지금처럼 기록을 이어 가요.')}</span>}
            </div>
            {talks.length > 0 && (
              <>
                <span className="label mt8">{t('붙인 대화')}</span>
                <div className="card col g12">
                  {talks.map((r) => (
                    <button key={r.id} type="button" className="col g4" style={{ textAlign: 'left' }} onClick={() => go('aiSummary', { id: r.id })}>
                      <span className="small">{fmtMD(new Date(r.at))}{sep()}{chatTitle(r)}</span>
                      <span>{talkBody(r)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <span className="small">{t('기록을 정리한 것이에요. 약이나 용량은 의사와 함께 정해 주세요.')}</span>
          </>
        )}
      </div>
    </Screen>
  );
}
VisitReport.label = '진료 준비 리포트';

function CrashCard({ a }) {
  if (!a.crash.length) {
    return (
      <div className="icard">
        <span className="ttl">{t('약 먹고 언제 처지는지 아직 몰라요')}</span>
        {/* 글로만 처짐을 남겼으면, 왜 계산이 안 되는지부터 말한다 (글은 시각을 알 수 없다) */}
        <span className="small">{a.records.some((r) => isDip(r) && !isDipMoment(r))
          ? t('글로 쓴 기록은 처진 시각을 알 수 없어요. 처질 때 바로 기분을 눌러 주세요.')
          : t("약효가 줄어드는 때 홈에서 지금 기분을 한 번 물어볼게요. 그때 '지침' · '힘듦'을 누르면 걸린 시간이 보여요.")}</span>
      </div>
    );
  }
  // 7일 이하면 날짜마다 막대 하나. 그보다 많으면(30일·전체) 막대가 겹치므로 요일별 평균 7칸으로 묶는다 (목업 F05-all 과 같은 월~일 칸)
  const byWeekday = a.crash.length > 7;
  const bars = byWeekday
    ? weekDays(0).map((d) => {
      const cs = a.crash.filter((c) => c.weekday === d.getDay());
      return { key: d.getDay(), h: cs.length ? cs.reduce((x, c) => x + c.h, 0) / cs.length : null, label: fmtWeekday(d), sub: cs.length ? t('{n}번', { n: cs.length }) : '', long: fmtWeekday(d, 'long') };
    })
    : a.crash.map((c) => ({ key: c.day, h: c.h, label: fmtWeekday(fromKey(c.day)), sub: String(fromKey(c.day).getDate()), long: fmtWeekday(fromKey(c.day), 'long') }));
  const vals = bars.filter((b) => b.h != null);
  const max = Math.max(8, ...vals.map((b) => b.h));
  const fastest = [...vals].sort((x, y) => x.h - y.h)[0];
  const W = 318, H = 148, top = 38, base = 112; // H: 12px 날짜 두 줄이 들어가게
  const slot = (W - 10) / bars.length;
  const bw = Math.max(8, Math.min(34, slot - 8));
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{t('약 먹고 {d}쯤 뒤에 처져요', { d: crashSpan(a) })}</span>
        <span className="small">{[crashNote(a), t('약 먹은 시각부터 처음 처진 기록까지'), byWeekday && t('요일별 평균')].filter(Boolean).join(sep())}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={t('날짜별 걸린 시간')}>
        <line x1="0" x2={W} y1={base} y2={base} stroke="#E5E8EB" />
        {bars.map((b, i) => {
          const x = 5 + i * slot + (slot - bw) / 2;
          const h = b.h == null ? 0 : (b.h / max) * (base - top);
          return (
            <g key={b.key}>
              {b.h != null && <rect x={x} y={base - h} width={bw} height={h} rx="6" fill={b === fastest ? '#0B7F70' : '#A9DCD1'} />}
              {/* 머리 문장과 같은 '4시간 48분' 표기. 막대가 좁아 시간 · 분 두 줄로 */}
              <text x={x + bw / 2} y={base - h - 6} fontSize="12" fontWeight="600" fill="#191F28" textAnchor="middle">{b.h == null ? '–' : durLines(b.h, slot - 4).map((p, k, all) => <tspan key={k} x={x + bw / 2} dy={k ? 14 : -(all.length - 1) * 14}>{p}</tspan>)}</text>
              <text x={x + bw / 2} y={base + 17} fontSize="12" fill="#6B7684" textAnchor="middle">{b.label}</text>
              <text x={x + bw / 2} y={base + 32} fontSize="12" fill="#B0B8C1" textAnchor="middle">{b.sub}</text>
            </g>
          );
        })}
      </svg>
      {/* 가장 빨랐던 날: 이틀 이상이고 차이가 10분 넘을 때만 (하루뿐이거나 거의 같으면 말하지 않는다) */}
      {vals.length >= 2 && Math.max(...vals.map((b) => b.h)) - fastest.h >= 1 / 6 && <span className="small">{byWeekday
        ? t('가장 빨랐던 요일은 {w}이에요 · 평균 {d}', { w: fastest.long, d: fmtDuration(fastest.h) })
        : t('가장 빨랐던 날은 {w}이에요 · {d}', { w: fastest.long, d: fmtDuration(fastest.h) })}</span>}
      {/* 약효가 끝나고 한참 뒤 처진 기록은 빼고 셌다고 말하고, 시각을 바로 고칠 수 있게 (밤에 몰아 남긴 기록일 수 있다) */}
      {a.lateDips?.length > 0 && (
        <button type="button" className="link small" style={{ alignSelf: 'flex-start', textAlign: 'left' }} onClick={() => go('records', { day: a.lateDips.at(-1).day, fixId: a.lateDips.at(-1).id })}>
          {t('약효가 끝난 뒤 시각의 처진 기록 {n}개는 빼고 셌어요. 낮 일이었다면 시각을 고쳐 주세요', { n: a.lateDips.length })}
        </button>
      )}
    </div>
  );
}

function MoodCard({ a, period }) {
  if (!a.moodCount) return null;
  const top = a.topMood;
  const topN = a.moodDist.find((m) => m.id === top.id)?.n || 0;
  // 도넛: 원둘레 2πr에서 비율만큼 dash
  const R = 58, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{a.moodTie ? t('{period} 기분은 골고루 섞였어요', { period }) : t('{period} 기분은 대체로 {m}', { period, periodLc: period.toLowerCase(), m: t(top.long) })}</span>
        <span className="small">{a.moodTie
          ? t('기분 기록 {n}번 중 {m}이 {k}번씩', { n: a.moodCount, k: topN, m: a.topMoods.map((x) => `'${t(x.short)}'`).join(sep()) })
          : t("기분 기록 {n}번 중 {k}번이 '{m}'", { n: a.moodCount, k: topN, m: t(top.short) })}</span>
      </div>
      <div className="rowx g20">
        <svg width="120" height="120" viewBox="0 0 148 148" role="img" aria-label={t('기분 비율')}>
          {a.moodDist.map((m, i) => {
            const len = (m.n / a.moodCount) * C;
            const el = <circle key={m.id} cx="74" cy="74" r={R} fill="none" stroke={MOOD_COLORS[i]} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 74 74)" />;
            acc += len;
            return el;
          })}
          <text x="74" y="76" textAnchor="middle" fontSize="26" fontWeight="700" fill="#191F28">{a.moodDist.find((m) => m.id === top.id)?.pct ?? 0}%</text>
          <text x="74" y="98" textAnchor="middle" fontSize="14" fill="#6B7684">{a.moodTie ? t('{n}개가 같아요', { n: a.topMoods.length }) : t(top.short)}</text>
        </svg>
        <div className="col g8 grow">
          {a.moodDist.map((m, i) => (
            <span key={m.id} className="rowx g8 small">
              <span className="legend" style={{ background: MOOD_COLORS[i], borderRadius: 3, width: 10, height: 10 }} />
              <span className="grow">{t(m.short)}</span>
              <b style={{ color: 'var(--ink)' }}>{m.pct}%</b>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PhraseCard({ a }) {
  if (!a.topPhrases.length) return null;
  const max = a.topPhrases[0].n;
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{t('가장 자주 남긴 말은 {p}', { p: t(a.topPhrases[0].ko) })}</span>
        <span className="small">{t('내가 고른 말 그대로')}</span>
      </div>
      <div className="col g8">
        {a.topPhrases.map((p, i) => (
          <div className="phr" key={p.ko}>
            <div className="grow"><div className={`fillbar${i === 0 ? ' top' : ''}`} style={{ width: `${Math.max(40, (p.n / max) * 100)}%` }}>{t(p.ko)}</div></div>
            <span className="b" style={{ minWidth: 36, whiteSpace: 'nowrap', textAlign: 'right', fontSize: 14, lineHeight: '21px', letterSpacing: '-0.01em' }}>{t('{n}번', { n: p.n })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WindowCard({ a, s }) {
  // 시각이 있는 기록이 하나뿐이면 '몰려 있어요' 대신 그 한 번을 그대로 말한다
  const moments = a.records.filter(isDipMoment);
  if (!a.crashWindow && moments.length === 1) {
    const at = new Date(moments[0].at);
    const k = dayKey(at);
    return (
      <div className="icard">
        <span className="ttl">{k === dayKey() ? t('오늘 {h}쯤 처졌어요', { h: hourLabel(at.getHours()) }) : t('{d} {h}쯤 처졌어요', { d: fmtMD(at), h: hourLabel(at.getHours()) })}</span>
        <span className="small">{t('처진 기록이 2번 이상 쌓이면 자주 그러는 시간대를 찾아 드려요.')}</span>
      </div>
    );
  }
  if (!a.crashWindow) return null;
  const hours = a.lowHours;
  const cols = Array.from({ length: 16 }, (_, i) => i + 7); // 7시~22시
  const max = Math.max(1, ...cols.map((h) => hours.filter((x) => x === h).length));
  const sug = suggestionFor(s);
  const W = 318, base = 70;
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{t('{range}에 처져요', { range: hourRange(a.crashWindow.from, a.crashWindow.to) })}</span>
        <span className="small">{t("기록한 {n}일 중 처진 날 {m}일 · 기분 '지침' · '힘듦' · '머리가 멍해요'를 고르거나 글 · 대화에 '피로' · '집중 저하'가 나온 날", { n: a.dayKeys.length, m: a.lowDays.length })}</span>
      </div>
      <svg viewBox={`0 0 ${W} 92`} width="100%" role="img" aria-label={t('시간대별 처진 기록')}>
        {cols.map((h, i) => {
          const n = hours.filter((x) => x === h).length;
          const bh = (n / max) * 60;
          const x = i * (W / cols.length) + 3;
          const inWin = h >= a.crashWindow.from && h < a.crashWindow.to;
          return (
            <g key={h}>
              <rect x={x} y={base - Math.max(bh, 3)} width={W / cols.length - 6} height={Math.max(bh, 3)} rx="3" fill={inWin ? '#0B7F70' : n ? '#A9DCD1' : '#F2F4F6'} />
              {h % 3 === 0 && <text x={x + (W / cols.length - 6) / 2} y={base + 17} fontSize="12" fill="#6B7684" textAnchor="middle">{getState().locale === 'ko' ? h : hourLabel(h)}</text>}
            </g>
          );
        })}
      </svg>
      <div className="ibox">
        <Icon name="bulb" size={20} color="var(--teal)" />
        <span className="col g4">
          <span className="tiny b" style={{ color: 'var(--teal-ink)' }}>{t('AI 제안')}</span>
          <span className="b" style={{ fontSize: 14, lineHeight: '21px', letterSpacing: '-0.01em' }}>{sug ? t(sug.title, sug.from != null ? { ...sug, h: hourLabel(sug.from), w: hourRange(sug.from, sug.to) } : sug) : t('중요한 일은 오전에, {h}엔 10분 쉬어 가기', { h: hourLabel(a.crashWindow.from) })}</span>
        </span>
      </div>
    </div>
  );
}

function Ratio({ label, n, of }) {
  return (
    <div className="ratio">
      <span className="rowx between small" style={{ color: 'var(--ink)' }}>
        <span>{label}</span>
        <b>{of ? t('{of}일 중 {n}일', { of, n }) : t('기록 없음')}</b>
      </span>
      <span className="bar"><span style={{ width: `${pct(n, of)}%` }} /></span>
    </div>
  );
}

// 한쪽 날이 CMP_MIN(4)일 미만일 때 제목: 어느 쪽이 모자라서 이른지 말한다
const tooEarly = (sides) => {
  const [side, n] = [...sides].sort((x, y) => x[1] - y[1])[0];
  return n ? t('아직 판단하기 일러요 · {side}이 {n}일뿐이에요', { side, n }) : t('아직 판단하기 일러요 · {side} 기록이 없어요', { side });
};

// 아직 이른 비교(한쪽이 CMP_MIN 일 미만)를 막대 카드 여러 장 대신 한 장에 한 줄씩.
// 7일째 화면이 '판단하기 일러요' 카드로 채워져 끝 인상이 '아직 모름'이 되지 않게. 몇 일 더 모이면 보이는지만 말한다
function WatchCard({ a }) {
  const med = medLabel(a);
  const short = (sides) => { const [side, n] = [...sides].sort((x, y) => x[1] - y[1])[0]; return n ? t('{side}이 아직 {n}일이에요', { side, n }) : t('{side} 기록이 아직 없어요', { side }); };
  const rows = [
    a.sleep.lack && a.sleep.verdict === 'early' && [t('잠과 미루기'), short([[t('잠이 부족했던 날'), a.sleep.lack], [t('잘 잔 날'), a.sleep.well]])],
    a.med.on && a.med.verdict === 'early' && [t('{med} 먹은 날과 안 먹은 날', { med }), short([[t('{med} 먹은 날', { med }), a.med.on], [t('안 먹은 날'), a.med.off]])],
  ].filter(Boolean);
  if (!rows.length) return null;
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{t('더 모이면 비교해 드릴 것')}</span>
        <span className="small">{t('양쪽이 {n}일씩 모이면 차이를 보여 드려요', { n: CMP_MIN })}</span>
      </div>
      {rows.map(([k, v]) => (
        <span key={k} className="col g4">
          <span className="b" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{k}</span>
          <span className="small">{v}</span>
        </span>
      ))}
    </div>
  );
}

function SleepCard({ a }) {
  const { lack, lackProc, well, wellProc } = a.sleep;
  if (!lack) return null;
  const v = a.sleep.verdict;
  if (v === 'early') return null; // 아직 이른 비교는 WatchCard 한 장에 한 줄로
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{v === 'early' ? tooEarly([[t('잠이 부족했던 날'), lack], [t('잘 잔 날'), well]]) : v === 'more' ? t("잠이 부족한 날에 '미루기'를 더 자주 남겼어요") : t('잠과 미루기는 아직 관계가 안 보여요')}</span>
        <span className="small">{t('\'미루기\'를 남긴 날의 비율')}</span>
      </div>
      <Ratio label={t('잠이 부족했던 날')} n={lackProc} of={lack} />
      <Ratio label={t('잘 잔 날')} n={wellProc} of={well} />
    </div>
  );
}

function MedCard({ a }) {
  const { on, onLow, off, offLow } = a.med;
  if (!on) return null;
  const v = a.med.verdict; // 한쪽이 CMP_MIN(4)일 미만이면 결론 내지 않는다
  if (v === 'early') return null; // 아직 이른 비교는 WatchCard 한 장에 한 줄로
  // 여러 약이면 기준 약(바로 듣는 약) 먹은 날로 나눈다: '콘서타 먹은 날 vs 안 먹은 날'
  const med = medLabel(a);
  const miss = missLine(a);
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{v === 'early' ? tooEarly([[t('{med} 먹은 날', { med }), on], [t('안 먹은 날'), off]]) : v === 'less' ? t('{med} 먹은 날에 처진 날이 더 적었어요', { med }) : v === 'more' ? t('{med} 먹은 날에 처진 날이 더 많았어요', { med }) : t('{med} 먹은 날과 안 먹은 날, 아직 차이가 크지 않아요', { med })}</span>
        <span className="small">{t('처진 날의 비율')}</span>
      </div>
      <Ratio label={t('{med} 먹은 날', { med })} n={onLow} of={on} />
      <Ratio label={t('안 먹은 날')} n={offLow} of={off} />
      {miss && <span className="small b" style={{ color: 'var(--ink2)' }}>{miss}</span>}
      {/* 건너뛴 평일(그날 컨디션 때문에 안 먹은 날)이 섞이면 '약 때문에 처진다'로 읽히기 쉬워서 몇 일인지 밝힌다 */}
      {a.med.offSkip > 0 && <span className="small">{t('안 먹은 {n}일 중 {k}일은 건너뛰기로 남긴 날이에요', { n: off, k: a.med.offSkip })}</span>}
      <span className="tiny">{t('안 먹은 날에는 복용 예정이 없던 날도 들어가요')}</span>
    </div>
  );
}

// 0번은 '틀렸다'가 아니라 '아직 남긴 게 없다'. 어디서 남기면 모이는지(how)를 같이 알려 준다
const CHECK_BADGE = { confirmed: ['teal', '기록에서도 보여요'], watching: ['orange', '지켜보는 중'], none: ['', '아직 기록 없음'] };
function SurveyCard({ s, range }) {
  const items = surveyCheck(s, range);
  return (
    <div className="icard">
      <div className="col g4">
        <span className="ttl">{t('설문에서 답한 것, 기록으로 보니')}</span>
        <span className="small">{t('설문은 예상이고 기록이 실제예요. 진단이 아니에요.')}</span>
      </div>
      {items.map((x, i) => {
        const [tone, label] = CHECK_BADGE[x.status];
        const desc = x.status === 'none' ? t(x.how)
          : i === 0 && x.status === 'confirmed' ? t('기록한 {of}일 중 {n}일에 미루기를 남겼어요', { of: x.of, n: x.n })
            : x.status === 'confirmed' ? t('{n}번 기록됐어요', { n: x.n }) : t('아직 {n}번이에요. 조금 더 지켜볼게요', { n: x.n });
        return (
          <div key={x.ko} className="rowx g12">
            <span className="col g4 grow">
              <span className="b" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(x.ko)}</span>
              <span className="small">{desc}</span>
            </span>
            <span className={`badge ${tone}`}>{t(label)}</span>
          </div>
        );
      })}
    </div>
  );
}

// 한 달 달력: 기록 수로 색칠, 처진 날 점
function MonthCard({ s, name }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const cells = monthGrid(ym.y, ym.m);
  const inMonth = s.records.filter((r) => { const d = new Date(r.at); return d.getFullYear() === ym.y && d.getMonth() === ym.m; });
  const count = {};
  const low = new Set();
  inMonth.forEach((r) => {
    const k = dayKey(new Date(r.at));
    count[k] = (count[k] || 0) + 1;
    if (isDip(r)) low.add(k); // 나의 변화 카드와 같은 '처진 날' (오늘 포함)
  });
  const wdLow = Array(7).fill(0);
  low.forEach((k) => { wdLow[fromKey(k).getDay()]++; });
  const topWd = wdLow.indexOf(Math.max(...wdLow));
  // 가장 많은 요일이 둘 이상이면 한 요일로 단정하지 않는다
  const tie = wdLow.filter((n) => n === wdLow[topWd]).length > 1;
  const shade = (n) => (!n ? 'transparent' : n <= 2 ? '#E6F4F1' : n <= 4 ? '#BFE6DC' : '#0B7F70');
  const today = dayKey();
  const move = (d) => setYm(({ y, m }) => { const x = new Date(y, m + d, 1); return { y: x.getFullYear(), m: x.getMonth() }; });
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth();
  return (
    <div className="icard">
      <div className="rowx between">
        <button className="iconbtn" aria-label={t('이전 달')} onClick={() => move(-1)}><Icon name="back" size={18} /></button>
        <span className="h3">{fmtYM(new Date(ym.y, ym.m, 1))}</span>
        <button className="iconbtn" aria-label={t('다음 달')} onClick={() => move(1)} disabled={isCurrent} style={{ opacity: isCurrent ? 0.3 : 1 }}><Icon name="caret" size={18} /></button>
      </div>
      <span className="h3" style={{ fontSize: 20, lineHeight: '28px', letterSpacing: '-0.02em' }}>{t('{month}에 {n}일 기록했어요', { month: monthName(ym.y, ym.m), n: Object.keys(count).length })}</span>
      <div className="rowx between small">
        <span className="rowx g6">{t('기록 적음')}<span className="legend" style={{ background: '#E6F4F1' }} /><span className="legend" style={{ background: '#BFE6DC' }} /><span className="legend" style={{ background: '#0B7F70' }} />{t('많음')}</span>
        <span className="rowx g6"><span className="dot" style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--purple)' }} />{t('처진 날')}</span>
      </div>
      <div className="cal">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="wd">{fmtWeekday(addDays(fromKey('2026-11-02'), i))}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const k = dayKey(d);
          const n = count[k] || 0;
          const future = k > today;
          return (
            <button key={k} className="day" disabled={future} onClick={() => go('records', { day: k })} aria-label={`${fmtMD(d)} ${t('기록 {n}번', { n })}`}>
              <span className={`num${k === today ? ' today' : ''}`} style={{ background: shade(n), color: n > 4 ? '#fff' : future ? 'var(--faint)' : n ? 'var(--teal-ink)' : 'var(--ink)', fontWeight: n ? 600 : 400 }}>{d.getDate()}</span>
              <span className="dot" style={{ background: low.has(k) ? 'var(--purple)' : 'transparent' }} />
            </button>
          );
        })}
      </div>
      {low.size >= 3 && <span className="small">{tie ? t('처진 기록은 특정 요일에 몰리지 않았어요') : t('처진 기록은 {w}에 가장 많았어요', { w: wdLong(topWd) })}</span>}
    </div>
  );
}

export default { insights: Insights, visitReport: VisitReport };
