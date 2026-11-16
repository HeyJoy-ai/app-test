// 홈. 디자인의 홈 변형(기록 전 · 기록 후 · 약 미등록 · 약 먹은 뒤 · 되돌리기 · 알림 꺼짐 ·
// 오프라인 · 불러오는 중 · 신규 · AI 제안 · 다음 날 확인 · + 메뉴)을 모두 이 한 화면이 상태로 그린다.
import { useEffect, useState } from 'react';
import { addRecord, getState, go, merge, removeRecord, set, toast, updateRecord, useStore } from '../store.js';
import { fmtDate, fmtDuration, fmtTime, sep, sinceDose, t } from '../i18n.js';
import {
  BASE_MOODS, WEEK_GOAL, addDays, atTime, dayKey, diffDays, fromKey, hoursBetween, isMedDay, lastOf, medsOf, moodById, phaseNow,
  awayDays, fadeWindow, recentMood, recordDays, recordDaysRecent, suggestionFor, suggestionOn, todayRecords,
} from '../logic.js';
import { hourLabel, hourRange } from './insights.jsx';
import { profile } from '../profiles.js';
import { TRIAL_AFTER, childName, geneStatus, isChildKit, openGene, trialLastDay } from './membership.jsx';
import { Banner, Btn, Chip, Dialog, Icon, MoodPicker, Screen, Sheet, TimeWheel, WeekStrip, img, useBackHandler } from '../ui.jsx';

const medShort = (med) => `${med.name.split('(')[0].trim()} ${med.dose}`;

// 홈에서 기분을 고르면: 1시간 안에 남긴 기분이 있으면 고치고, 아니면 새로 남긴다
export function quickMood(mood) {
  const s = getState();
  const last = recentMood(s);
  // 같은 기분을 또 누르면 그대로. 기분이 바뀌면 새 기록으로 남긴다 (13:00 좋음 → 13:50 지침, 약효가 꺼지는 순간이 덮어써지지 않게)
  if (last && last.mood === mood) return last.id;
  // 잘못 누르고 바로(5분 안에) 다른 얼굴을 누르면 고친 걸로 본다: 기록이 두 개 남지 않게
  if (last && hoursBetween(last.at, new Date()) < 5 / 60 && !last.states?.length && !last.events?.length && !last.memo && !last.text) {
    const prev = last.mood;
    updateRecord(last.id, { mood });
    toast(t('기분을 바꿨어요'), { label: t('되돌리기'), run: () => updateRecord(last.id, { mood: prev }) });
    return last.id;
  }
  const r = addRecord({ type: 'mood', mood, states: [], events: [], memo: '' });
  toast(t('기분을 남겼어요'), { label: t('더 남기기'), run: () => go('moodFlow', { step: 2, recordId: r.id }) });
  return r.id;
}

// at: 먹은 시각을 따로 고른 경우 (없으면 지금)
export function takeMed(m, slot = 1, at) {
  const s = getState();
  const med = m && m.name ? m : s.med; // 버튼 onClick 이벤트가 들어와도 주 약으로
  const r = addRecord({ type: 'med', name: med?.name, dose: med?.dose, scheduled: slot === 2 ? med?.time2 : med?.time, ...(at ? { at: new Date(at).toISOString() } : {}) });
  // 약이 둘 이상이면 어느 약을 남겼는지 토스트에 이름을 붙인다
  toast(medsOf(s).length > 1 ? t('{med} 기록했어요 · {time}', { med: medShort(med), time: fmtTime(r.at) }) : t('복약을 기록했어요 · {time}', { time: fmtTime(r.at) }), { label: t('되돌리기'), run: () => removeRecord(r.id) }, 5000);
  return r;
}
// 지난 날 먹은 약을 뒤늦게: 그날 예정 시각으로 남긴다 (틀리면 기록 ⋮ '시각 고치기')
export const takeMedOn = (day, m) => takeMed(m, 1, atTime(m.time || '08:00', fromKey(day)));

export const SKIP_REASONS = ['깜빡했어요', '약이 떨어졌어요', '일부러 쉬어요'];
// '오늘은 건너뛰어요': 안 먹은 날을 '기록 없음'과 구분해 남긴다 (리포트는 기록 없는 날을 안 먹은 날로 세지 않는다)
export function skipMed(m) {
  const r = addRecord({ type: 'skip', name: m.name, dose: m.dose });
  toast(t('오늘은 건너뛴 날로 남겼어요'), { label: t('되돌리기'), run: () => removeRecord(r.id) }, 5000);
}

// '먹었어요' 누르기. 같은 약을 30분 안에 또 누르면 한 번 더 남길지 묻고,
// 예정 시각보다 1시간 넘게 늦게 누르면 몇 시에 먹었는지 묻는다. 반환: [take(m, slot), 화면에 띄울 overlay]
export function useTakeMed() {
  const [ask, setAsk] = useState(null); // { m, slot, step: 'again' | 'time', prev?, sched?, wheel? }
  const take = (m, slot = 1, again) => {
    const now = new Date();
    const prev = todayRecords(getState()).filter((x) => x.type === 'med' && x.name === m.name).at(-1);
    const ago = prev && hoursBetween(prev.at, now);
    if (!again && prev && ago >= 0 && ago < 0.5) return setAsk({ m, slot, step: 'again', prev });
    const sched = slot === 2 ? m.time2 : m.time;
    if (sched && hoursBetween(atTime(sched), now) > 1) return setAsk({ m, slot, step: 'time', sched });
    // 예정보다 3시간 넘게 일찍 (아침에 저녁 약을 잘못 누른 경우 등): 한 번만 확인
    if (!again && sched && hoursBetween(now, atTime(sched)) > 3) return setAsk({ m, slot, step: 'early', sched });
    setAsk(null);
    return takeMed(m, slot);
  };
  const done = (at) => { setAsk(null); takeMed(ask.m, ask.slot, at); };
  let overlay = null;
  if (ask?.step === 'again') {
    overlay = (
      <Dialog title={t('방금 기록했어요. 한 번 더 남길까요?')} desc={t('{time}에 먹은 기록이 있어요', { time: fmtTime(ask.prev.at) })} onClose={() => setAsk(null)}
        actions={[{ label: t('취소'), kind: 'secondary', run: () => setAsk(null) }, { label: t('한 번 더 남기기'), run: () => take(ask.m, ask.slot, true) }]} />
    );
  } else if (ask?.step === 'early') {
    overlay = (
      <Dialog title={t('{time} 약을 지금 먹었어요?', { time: fmtTime(ask.sched) })} desc={t('예정보다 일찍 눌렀어요. 맞으면 지금 시각으로 남겨요.')} onClose={() => setAsk(null)}
        actions={[{ label: t('취소'), kind: 'secondary', run: () => setAsk(null) }, { label: t('지금 먹었어요'), run: () => take(ask.m, ask.slot, true) }]} />
    );
  } else if (ask?.step === 'time') {
    const future = ask.wheel && atTime(ask.wheel) > new Date();
    overlay = (
      <Sheet onClose={() => setAsk(null)} label={t('몇 시에 먹었어요?')}>
        <div className="col g8">
          <span className="h3">{t('몇 시에 먹었어요?')}</span>
          <span className="small">{t('먹은 시각으로 남겨야 약효 흐름이 맞게 그려져요.')}</span>
          {ask.wheel ? (
            <>
              <div className="mt8"><TimeWheel value={ask.wheel} onChange={(wheel) => setAsk({ ...ask, wheel })} /></div>
              <div className="mt8"><Btn disabled={future} onClick={() => done(atTime(ask.wheel))}>{future ? t('아직 오지 않은 시각이에요') : t('이 시각으로 남기기')}</Btn></div>
            </>
          ) : (
            <div className="col g8 mt8">
              <Btn kind="soft" onClick={() => done(atTime(ask.sched))}>{t('예정 시각 · {time}', { time: fmtTime(ask.sched) })}</Btn>
              <Btn kind="secondary" onClick={() => done()}>{t('지금 · {time}', { time: fmtTime(new Date()) })}</Btn>
              <Btn kind="ghost" onClick={() => setAsk({ ...ask, wheel: ask.sched })}>{t('직접 고르기')}</Btn>
            </div>
          )}
        </div>
      </Sheet>
    );
  }
  return [take, overlay];
}

// 여러 약일 때 카드 머리에 붙이는 때 이름
const partOfDay = (hhmm) => { const h = Number(hhmm.slice(0, 2)); return h < 11 ? '아침 약' : h < 17 ? '점심 약' : '저녁 약'; };

function Home() {
  const s = useStore();
  const [loading, setLoading] = useState(s.sim.slow);
  const [menu, setMenu] = useState(false);
  const [week, setWeek] = useState(0);
  const [take, takeOverlay] = useTakeMed();
  useEffect(() => { if (!loading) return; const id = setTimeout(() => setLoading(false), 1400); return () => clearTimeout(id); }, [loading]);

  const today = dayKey();
  const recs = todayRecords(s);
  const mood = lastOf(recs, 'mood');
  const med = lastOf(recs, 'med');
  const hasAny = s.records.length > 0;
  const days = recordDays(s);
  const lastDay = days.at(-1);
  const away = lastDay && lastDay !== today ? diffDays(new Date(), fromKey(lastDay)) : 0;
  const gap = awayDays(s); // 오늘 전 마지막 기록에서 며칠 (오늘 기록했어도 그대로) → 돌아온 날 반갑게
  const notifOff = s.sim.notifOff || !s.alarms.med;
  // 앱에서 직접 끈 복약 알림은 알고 끈 거라 안내를 닫을 수 있게. 휴대폰 설정에서 막힌 건(sim.notifOff) 닫지 못한다
  const showNotif = s.sim.notifOff || (!s.alarms.med && !s.hideMedAlarmBanner);
  // 여러 약: 아직 먹을 약을 위로, 다 먹은 약 · 오늘 예정 없는 약은 아래로. 순서는 화면을 열 때 한 번만 정한다 (누른 뒤 카드가 자리를 바꾸지 않게)
  const [medOrder] = useState(() => {
    const done = (m) => !isMedDay(m) || recs.some((x) => x.type === 'skip' && x.name === m.name) || recs.filter((x) => x.type === 'med' && x.name === m.name).length >= (m.time2 ? 2 : 1);
    return [...medsOf(s)].sort((a, b) => done(a) - done(b) || a.time.localeCompare(b.time)).map((m) => m.name);
  });
  const rank = (m) => (medOrder.includes(m.name) ? medOrder.indexOf(m.name) : 99);
  // 화면을 열 때 한 번만 정한다 (누른 뒤 카드가 자리를 바꾸지 않게)
  // 예정 시각이 지났거나 3시간 안인 약만 (토요일 아침에 9시간 뒤 저녁 약까지 위로 올리지 않게)
  const [medFirst] = useState(() => hasAny && gap >= 2 && !recs.length && medsOf(s).some((m) => isMedDay(m) && hoursBetween(new Date(), atTime(m.time)) < 3));
  const moodCard = <MoodCard mood={mood} recs={recs} hasAny={hasAny} />;

  return (
    <Screen
      soft
      pad={16}
      tab="home"
      header={
        <div style={{ background: '#fff' }}>
          <div className="apphead">
            <span className="rowx g8" style={{ fontSize: 18, fontWeight: 600, lineHeight: '26px', letterSpacing: '-0.02em' }}>{fmtDate(new Date())}</span>
            <button className="iconbtn" aria-label={t('알림 설정')} onClick={() => go('alarms')}><Icon name="bell" /></button>
          </div>
          {s.sim.offline && <div className="pad16"><Banner tone="gray">{t('오프라인이에요. 남긴 기록은 연결되면 보내요.')}</Banner></div>}
          {/* 며칠 만에 돌아온 날은 체험 배너를 오늘 첫 기록 뒤로 미룬다: 배너가 쌓여 복약 카드가 첫 화면 밖으로 밀리지 않게 */}
          {!s.sim.offline && trialLastDay(s) && !(hasAny && gap >= 2 && !recs.length) && (
            <div className="pad16"><Banner icon="clock" action={t('플랜 보기')} onAction={() => go('plans')}>{t('오늘 무료 체험이 끝나요')}<br />{t(TRIAL_AFTER)}</Banner></div>
          )}
          {!s.sim.offline && showNotif && s.med && (
            <div className="pad16"><Banner tone="orange" icon="bell" action={t('설정 열기')} onAction={() => go('alarms')} onClose={s.sim.notifOff ? undefined : () => set({ hideMedAlarmBanner: true })}>{t('복약 알림이 꺼져 있어요')}</Banner></div>
          )}
          <div className="rowx">
            <button className="iconbtn" aria-label={t('지난주')} onClick={() => setWeek(week - 1)} style={{ width: 44, margin: '0 -8px' }}><Icon name="back" size={16} /></button>
            <div className="grow"><WeekStrip recent offset={week} onSelect={(k) => go('records', { day: k })} /></div>
            <button className="iconbtn" aria-label={t('다음 주')} onClick={() => setWeek(Math.min(0, week + 1))} disabled={week === 0} style={{ width: 44, margin: '0 -8px', opacity: week === 0 ? 0.3 : 1 }}><Icon name="caret" size={16} /></button>
          </div>
          <div className="rowx g16 pad16 tiny" style={{ paddingBottom: 10 }}>
            <span className="rowx g4"><img src="/assets/mood-meh.svg" alt="" width="16" height="16" />{t('기분')}</span>
            <span className="rowx g4"><Icon name="pillFill" size={14} color="var(--teal)" />{t('복약')}</span>
          </div>
          {hasAny && away < 2 && (
            <div className="pad16" style={{ paddingBottom: 10 }}>
              <div className="banner rowx between">
                <span className="b">{t('기록한 날 {n}일', { n: days.length })}</span>
                <span className="small" style={{ color: 'inherit' }}>
                  {/* 주간 줄과 같은 최근 7일로 센다: 월요일마다 0일로 돌아가 쌓은 기록이 없어진 것처럼 보이지 않게 */}
                  {recordDaysRecent(s) >= WEEK_GOAL ? t('최근 7일 중 {n}일 기록했어요', { n: recordDaysRecent(s) }) : t('최근 7일 목표 {goal}일 중 {n}일', { n: recordDaysRecent(s), goal: WEEK_GOAL })}
                </span>
              </div>
            </div>
          )}
          <div className="hr" />
        </div>
      }
      fab={<button className={`fab${menu ? ' open' : ''}`} aria-label={t('기록 추가')} onClick={() => setMenu(!menu)}><Icon name="plus" size={26} /></button>}
      overlay={menu ? <QuickMenu onClose={() => setMenu(false)} /> : takeOverlay}
    >
      {loading ? <Loading /> : (
        <div className="col g8 pt16 pb96">
          {hasAny && gap >= 2 && (
            // 기록이 뜸할 때: 꾸중 대신 서운한 얼굴. 오늘 하나라도 남기면 반가운 얼굴로 바뀐다
            <div className="card teal rowx g12" style={{ alignItems: 'center' }}>
              <img src={recs.length ? '/assets/mood-okay.svg' : '/assets/mood-hard.svg'} alt="" width="44" height="44" style={{ flex: 'none' }} />
              <span className="col g4">
                <span className="h3" style={{ color: 'var(--teal-ink)' }}>{recs.length ? t('다시 와 줘서 반가워요') : t('{n}일 동안 소식이 없어서 기다렸어요', { n: gap })}</span>
                <span className="small" style={{ color: 'var(--teal-ink)' }}>{recs.length ? t('오늘 남긴 기록부터 다시 이어서 볼게요.') : medFirst ? t('오늘 약부터 하나만 눌러 줄래요? 지난 기록은 그대로 있어요.') : t('오늘 기분 하나만 눌러 줄래요? 지난 기록은 그대로 있어요.')}</span>
              </span>
            </div>
          )}
          {!hasAny && s.survey.done && (
            <button className="card rowx g12" style={{ textAlign: 'left' }} onClick={() => go('mmtiResult')}>
              <span className="badge teal">{t('설문 완료')}</span>
              <span className="grow b">{t('나의 작동 유형')}</span>
              <span className="link">{t('결과 보기')}</span>
            </button>
          )}
          <GeneArrived />
          <span className="label" style={{ padding: '8px 0 0' }}>{t('기록')}</span>
          {/* 며칠 만에 돌아온 날, 오늘 약을 아직 안 남겼으면 복약 카드를 위로: 약을 가장 놓치기 쉬운 날이라 첫 화면에서 보이게 */}
          {!medFirst && moodCard}
          {/* 여러 약은 하루 중 먼저 먹는 약부터. ponytail: 첫 복용 시각 순으로 고정해 누른 뒤에도 카드가 자리를 바꾸지 않게 */}
          {medsOf(s).length > 1
            ? [...medsOf(s)].sort((a, b) => rank(a) - rank(b)).map((m) => <MedCard key={m.name} m={m} med={recs.filter((x) => x.type === 'med' && x.name === m.name).at(-1) || null} multi take={take} />)
            : <MedCard med={med} take={take} />}
          {medFirst && moodCard}
          {/* 제안은 기록 카드 아래: 기분을 누른 뒤 나타나도 누르려던 카드를 밀어내지 않게 */}
          <Suggestion />
        </div>
      )}
      <NextDayCheck />
    </Screen>
  );
}
Home.label = '홈';

function Loading() {
  return (
    <div className="col g12 pt16" aria-busy="true">
      <div className="rowx g8 small" style={{ justifyContent: 'center', padding: 8 }}><span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />{t('오늘 기록 불러오는 중')}</div>
      <div className="skel" style={{ height: 170 }} />
      <div className="skel" style={{ height: 120 }} />
    </div>
  );
}

function MoodCard({ mood, recs, hasAny }) {
  const s = useStore();
  // 최근 일주일 글에서 자주 나온 키워드. 없으면 기본 세 개.
  const recent = s.records.filter((r) => r.keywords && new Date(r.at) > addDays(new Date(), -7)).flatMap((r) => r.keywords || []);
  const freq = recent.reduce((m, k) => ({ ...m, [k]: (m[k] || 0) + 1 }), {});
  const chips = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).filter((k) => !['일상 기록', '자책', '속상함'].includes(k)).slice(0, 3); // 자책 · 속상함은 홈에서 먼저 내밀지 않는다 (돌아온 날 첫 화면에 자책 단어가 보이지 않게)
  // 오전엔 '오후 집중 저하' 대신 '집중 저하' (아직 오후가 아니라서)
  const am = new Date().getHours() < 12;
  const shown = [...new Set((chips.length ? chips : ['잠 부족', '오후 집중 저하', '미루기']).map((k) => (am && k === '오후 집중 저하' ? '집중 저하' : k)))];
  const notes = recs.filter((r) => r.type === 'mood' || r.type === 'diary');
  return (
    <div className="card col g16">
      <div className="cardhead">
        <span className="t"><Icon name="heart" size={20} color="var(--teal)" />{t('내 상태')}</span>
        {/* 9칸에서 고른 기분(불안 · 졸림 등)은 아래 다섯 얼굴에 없어서, 얼굴을 여기 작게 보여 준다 */}
        <span className="small rowx g4">{mood && !BASE_MOODS.some((x) => x.id === mood.mood) && <img src={img(moodById(mood.mood).img)} alt="" width="20" height="20" />}{mood ? t(moodById(mood.mood)?.short) : ''}</span>
      </div>
      <div style={{ padding: '0 4px' }}><MoodPicker value={mood?.mood} onPick={quickMood} /></div>
      {/* 기분 · 글 · 대화만 센다 (복약은 아래 복약 카드에 따로). 글만 남긴 날도 '남겼어요'를 보여 준다 */}
      {notes.length ? (
        <>
          <button className="done" onClick={() => go('records')}>
            <Icon name="checkBox" size={20} color="var(--teal)" />
            <span className="grow">{notes.length > 1 ? t('오늘 {n}번 남겼어요', { n: notes.length }) : t('기록을 남겼어요')}</span>
            <span className="more">{t('상세 보기')}</span>
          </button>
          {/* 얼굴 한 번 탭은 지금 시각으로 남는다. 밤에 낮 일을 남기는 사람이 알아차리고 고칠 수 있게 시각을 보여 준다 (복약 '시각 고치기'와 같은 창) */}
          {mood && <button className="link small" style={{ alignSelf: 'flex-start', minHeight: 32, marginTop: -8 }} onClick={() => go('records', { fixId: mood.id })}>{t('{time}에 남긴 기분 · 시각 고치기', { time: fmtTime(mood.at) })}</button>}
        </>
      ) : hasAny ? (
        <>
          <span className="small">{t('기분만 골라도 오늘 기록은 끝나요. 더 남기고 싶다면')}</span>
          <div className="rowx wrap g8">{shown.map((k) => <Chip key={k} onClick={() => go('diary', { keyword: k })}>{t(k)}</Chip>)}</div>
        </>
      ) : null}
      {/* 오늘 기분·글을 다 남겨도 버튼은 남겨 둔다. 하루에 여러 번 남길 수 있어서. 첫날(기록 0개)에도 두 가지 다 */}
      <div className="rowx g8">
        <Btn kind="soft" size="md" onClick={() => go('talk')}><Icon name="mic" size={18} />{t('말로 남기기')}</Btn>
        <Btn kind="secondary" size="md" onClick={() => go('diary')} style={{ background: 'var(--fill)', boxShadow: 'none' }}>{t('글로 쓰기')}</Btn>
      </div>
    </div>
  );
}

function MedCard({ med, m: own, multi, take: takeIt }) {
  const s = useStore();
  const m = own || s.med;
  // 하루 두 번 먹는 약: 오늘 이 약을 먹은 기록 수로 몇 번째인지 본다
  const taken = m?.time2 ? todayRecords(s).filter((x) => x.type === 'med' && x.name === m.name) : [];
  const second = m?.time2 && taken.length === 1;
  const take = () => takeIt(m, second ? 2 : 1);
  const notifOff = s.sim.notifOff || !s.alarms.med;
  const head = (right) => (
    <div className="cardhead">
      <span className="t"><Icon name="pill" size={20} color="var(--teal)" />{multi ? medShort(m) : t('복약 기록')}</span>
      <span className="small">{right}</span>
    </div>
  );
  if (!m) {
    return (
      <div className="card col g12">
        {head('')}
        <span className="small">{s.survey.takingMed
          ? t('설문에서 알려 준 {time}에 알려 드릴게요. 약 이름만 등록하면 여기서 바로 체크할 수 있어요', { time: fmtTime(s.survey.medTime) })
          : t('약을 등록하면 복용 시간에 알려 드리고, 여기서 바로 체크할 수 있어요')}</span>
        {/* 첫날 숙제를 줄인다: 이 나라에서 흔한 약을 바로 고르면 등록 화면에서 용량만 고르면 된다. 약효 흐름이 첫날부터 보이게 */}
        <span className="small b" style={{ color: 'var(--ink2)' }}>{t('어떤 약을 드세요?')}</span>
        <div className="rowx wrap g8">
          {profile(s.locale).meds.slice(0, 4).map((x) => <Chip key={x.name} onClick={() => go('medEdit', { name: x.name })}>{x.name.split('(')[0].trim()}</Chip>)}
          <Chip onClick={() => go('medEdit')}>{t('다른 약')}</Chip>
        </div>
      </div>
    );
  }
  const skipped = todayRecords(s).find((x) => x.type === 'skip' && x.name === m.name);
  if (skipped && !med) {
    return (
      <div className="card col g12">
        {head(multi ? '' : medShort(m))}
        <div className="rowx between">
          <span className="small b">{t('오늘은 건너뛰었어요')}</span>
          <button className="small" style={{ padding: '12px 0 12px 12px' }} onClick={() => removeRecord(skipped.id)}>{t('되돌리기')}</button>
        </div>
        {/* 왜 안 먹었는지 한 번 탭 (고르지 않아도 된다). 약이 떨어진 날 · 일부러 쉰 날을 '깜빡'과 갈라 두면 약 없는 날의 나도 알아차릴 수 있다 */}
        <span className="small">{t('이유를 남겨 두면 약 없는 날의 나를 볼 때 도움이 돼요')}</span>
        <div className="rowx wrap g8">{SKIP_REASONS.map((k) => <Chip key={k} on={skipped.reason === k} onClick={() => updateRecord(skipped.id, { reason: skipped.reason === k ? undefined : k })}>{t(k)}</Chip>)}</div>
      </div>
    );
  }
  if (med && !second) {
    const h = hoursBetween(med.at, new Date());
    const ask = fmtTime(new Date(new Date(med.at).getTime() + 2 * 3600000)); // 먹은 시각 기준 2시간 뒤
    return (
      <div className="card col g12">
        {head(t('완료'))}
        <div className="done" style={{ justifyContent: 'space-between' }}>
          <button className="rowx g8 grow" style={{ textAlign: 'left', minHeight: 50 }} onClick={() => go('medFlow')}>
            <Icon name="check" size={18} color="var(--teal-ink)" />
            <span className="b" style={{ color: 'var(--teal-ink)' }}>{taken.length > 1 ? taken.map((x, i) => `${t('{n}회차', { n: i + 1 })} ${fmtTime(x.at)}`.replace(/ /g, ' ')).join(sep()) : t('{time}에 먹었어요', { time: fmtTime(med.at) })}</span>
          </button>
          <button className="small" style={{ padding: '12px 0 12px 12px' }} onClick={() => { removeRecord(med.id); toast(t('복약 기록을 지웠어요'), { label: t('되돌리기'), run: () => set((st) => ({ records: [...st.records, med] })) }, 5000); }}>{taken.length > 1 ? t('{n}회차 되돌리기', { n: taken.length }) : t('되돌리기')}</button>
        </div>
        {/* 먹은 시각을 잘못 남겼을 때 고치는 곳. 바로 지워지는 '되돌리기'와 붙어 잘못 누르지 않게 아래 줄 왼쪽에 둔다 */}
        <button className="link small" style={{ alignSelf: 'flex-start', minHeight: 32 }} onClick={() => go('records', { fixId: med.id })}>{t('시각 고치기')}</button>
        {h < 2 ? (
          // 알림이 꺼져 있으면 알림을 약속하지 않는다
          <span className="small">{notifOff ? t('몸이 어떤지는 {time}쯤 약효 흐름에서 남겨 주세요', { time: ask }) : t('{time}쯤 몸이 어떤지 알림으로 한 번 물어볼게요', { time: ask })}</span>
        ) : (
          <button className="rowx between small" onClick={() => go('medFlow')}>
            <span>{t(phaseNow(todayRecords(s).filter((x) => x.type === 'med' && x.name === med.name)))}{sep()}{sinceDose(h)}</span>
            <span className="link">{t('약효 흐름 보기')}</span>
          </button>
        )}
        <FadeAsk name={med.name} notifOff={notifOff || s.alarms.fade === false} />
      </div>
    );
  }
  if (!isMedDay(m)) {
    return (
      <div className="card col g12">
        {head(multi ? '' : medShort(m))}
        <span className="small">{t('오늘은 복약일이 아니에요')}</span>
        <button className="link" style={{ alignSelf: 'flex-start' }} onClick={take}>{t('그래도 먹었다면 기록하기')}</button>
      </div>
    );
  }
  const at = second ? m.time2 : m.time;
  const slot = m.time2 ? `${t('{n}회차', { n: second ? 2 : 1 })}${sep()}` : multi ? `${t(partOfDay(at))}${sep()}` : '';
  // 아직 먼 복용(2회차는 1시간, 그 밖은 3시간 넘게 남음)은 버튼을 한 단계 낮춰서 지금 할 일처럼 보이지 않게
  const far = hoursBetween(new Date(), atTime(at)) > (second ? 1 : 3);
  return (
    <div className="card col g12">
      {head(multi ? `${slot}${fmtTime(at)}` : `${medShort(m)}${sep()}${slot}${fmtTime(at)}`)}
      {second && <span className="small rowx g4"><Icon name="check" size={16} color="var(--teal)" />{t('1회차는 {time}에 먹었어요', { time: fmtTime(taken[0].at) })}</span>}
      <div className="rowx g8">
        <Btn kind={far ? 'secondary' : 'primary'} size="md" onClick={take}>{t('먹었어요')}</Btn>
        {!far && <Btn kind="secondary" size="md" onClick={() => toast(s.alarms.snooze && !notifOff ? t('30분 뒤에 다시 알려 드릴게요') : t('생각나면 여기서 눌러 주세요'))}>{t('아직이요')}</Btn>}
      </div>
      {!second && <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => skipMed(m)}>{t('오늘은 건너뛰어요')}</button>}
    </div>
  );
}

// 약효가 줄어드는 때(약 설명서 기준)에 지금 기분을 한 번 묻는다. 처지는 순간이 시각과 함께 남아야 '약 먹고 언제 처지는지'가 며칠 안에 보인다.
// 그 전: 언제 물어볼지 미리 알린다. 그 동안: 얼굴 다섯 개를 바로 누르게. 남긴 뒤: 어디에 모이는지 한 줄.
// 약이 여럿이면 가장 늦게 줄어드는 약 카드에만 (fadeWindow 가 고른 약)
function FadeAsk({ name, notifOff }) {
  const s = useStore();
  const w = fadeWindow(s);
  if (!w || w.name !== name) return null;
  const now = new Date();
  if (now > new Date(w.to.getTime() + 3600000)) return null; // 약효가 끝나고 1시간 넘게 지나면 묻지 않는다
  const from = fmtTime(w.from);
  if (now < w.from) return <span className="small">{notifOff ? t('약 설명서 기준으로 {time}쯤부터 약효가 줄어요. 그때 기분을 한 번 눌러 주세요', { time: from }) : t('약 설명서 기준으로 {time}쯤부터 약효가 줄어요. 그때 지금 어떤지 한 번 물어볼게요', { time: from })}</span>;
  const said = todayRecords(s).find((r) => r.type === 'mood' && new Date(r.at) >= w.from);
  if (said) return <span className="small">{t('{time}에 남긴 기분은 나의 변화의 \'처지는 시간\'에 모여요', { time: fmtTime(said.at) })}</span>;
  return (
    <div className="col g8">
      <span className="small b" style={{ color: 'var(--ink2)' }}>{t('약효가 줄어드는 시간이에요. 지금 어때요?')}</span>
      <MoodPicker value={null} onPick={quickMood} />
    </div>
  );
}

// 유전자 결과 도착 카드: 처음 안내(geneIntro)를 볼 때까지만 보인다
function GeneArrived() {
  const s = useStore();
  if (!geneStatus(s)?.done || s.geneSeen) return null;
  return (
    <button type="button" className="card col g8" style={{ borderColor: 'var(--teal-line)', textAlign: 'left' }} onClick={() => openGene(s)}>
      <span className="rowx g6 small b" style={{ color: 'var(--teal)' }}><Icon name="kit" size={16} />{t('유전자 검사')}</span>
      <span className="h3">{isChildKit(s) ? t('{name}의 유전자 검사 결과가 도착했어요', { name: childName(s) }) : t('유전자 검사 결과가 도착했어요')}</span>
      <span className="small">{t('읽는 법부터 짧게 알려 드릴게요')}</span>
    </button>
  );
}

// AI 제안 카드: 어제 기록을 보고 고른 제안 하나
function Suggestion() {
  const s = useStore();
  const today = dayKey();
  // 어제 밤 '내일 해 볼게요'로 고른 제안이면 오늘은 그 제안을 '오늘 해 보기로 했어요'로 보여 준다
  const planned = suggestionOn(s, today);
  const early = planned && planned[0] !== today ? planned[1] : null;
  const raw = early ? { ...early.vars, tomorrow: false, title: early.title } : !s.suggestionsOff && suggestionFor(s);
  // 시각은 나라별 표기로 (오전 10시 / 10 AM / 午前10時). 오늘 · 내일은 suggestionFor 가 정한다 (raw.tomorrow)
  const sug = raw && (raw.from != null ? { ...raw, h: hourLabel(raw.from), w: hourRange(raw.from, raw.to) } : raw);
  const st = early || s.suggestions[today];
  if (!sug || st?.status === 'later') return null;
  // title 은 '해 볼 날' 기준 문장(plain)으로 남긴다: 다음 날 되묻는 시트가 '내일 …'이라고 하지 않게
  const save = (status) => merge('suggestions', { [today]: { id: sug.id, title: sug.plain || sug.title, vars: sug, status, for: sug.tomorrow ? dayKey(addDays(new Date(), 1)) : today } });
  return (
    <div className="card col g12" style={{ borderColor: 'var(--teal-line)' }}>
      <span className="rowx g6 small b" style={{ color: 'var(--teal)' }}><Icon name="bulb" size={16} />{t('AI 제안')}</span>
      <span className="h3">{t(sug.title, sug)}</span>
      <span className="small">{t(sug.why, sug)}</span>
      {st?.status === 'accepted' ? (
        <span className="badge teal" style={{ alignSelf: 'flex-start' }}>{t(sug.tomorrow ? '내일 해 보기로 했어요' : '오늘 해 보기로 했어요')}</span>
      ) : (
        <div className="rowx g8">
          <Btn kind="secondary" size="md" onClick={() => save('later')}>{t('다음에')}</Btn>
          <Btn kind="primary" size="md" onClick={() => { save('accepted'); toast(sug.tomorrow ? t('해 본 다음 날 어땠는지 물어볼게요') : t('내일 어땠는지 한 번 물어볼게요')); }}>{t('해 볼게요')}</Btn>
        </div>
      )}
    </div>
  );
}

// 어제 해 보기로 한 제안이 있으면 오늘 한 번 물어본다 (밤에 고른 '내일' 제안은 해 볼 날의 다음 날)
function NextDayCheck() {
  const s = useStore();
  const [k, st] = suggestionOn(s, dayKey(addDays(new Date(), -1))) || [];
  if (!st || st.feedback) return null;
  const answer = (feedback) => merge('suggestions', { [k]: { ...st, feedback } });
  // 목업 F05-chk: 답하면 오늘 기분 고르기로 이어진다
  const answerThenMood = (feedback) => { answer(feedback); go('moodFlow'); };
  return (
    <Sheet onClose={() => answer('skipped')} label={t('어제 해 보기로 한 것')}>
      <div className="col g8">
        <span className="small b em">{t('어제 해 보기로 한 것')}</span>
        <span className="h2">{t(st.title, st.vars)}</span>
        <span className="h3">{t('해 보니 어땠어요?')}</span>
        <span className="small">{t('한 번만 눌러 주세요. 다음 제안이 더 잘 맞아져요.')}</span>
        <div className="col g8 mt12">
          <Btn kind="soft" onClick={() => answerThenMood('helped')}>{t('해 봤어요 · 도움이 됐어요')}</Btn>
          <Btn kind="secondary" onClick={() => answerThenMood('meh')}>{t('해 봤는데 그저 그랬어요')}</Btn>
          <Btn kind="secondary" onClick={() => answerThenMood('notTried')}>{t('못 해 봤어요')}</Btn>
          <Btn kind="ghost" onClick={() => { answer('off'); set({ suggestionsOff: true }); toast(t('제안을 그만 보낼게요. MY에서 다시 켤 수 있어요.')); }}>{t('이런 제안은 그만 받을래요')}</Btn>
        </div>
      </div>
    </Sheet>
  );
}

// + 메뉴 (목업 Home-Menu · V2-20-RecordMenu): 화면을 어둡게 덮고 + 버튼 바로 위에 작은 카드 하나.
// + 버튼 자리에는 흰 원 X 닫기 버튼. 말로 남기기 · 글로 쓰기는 홈의 '내 상태' 카드에 있다.
export function QuickMenu({ onClose }) {
  const s = useStore();
  useBackHandler(onClose);
  const pick = (fn) => () => { onClose(); fn(); };
  return (
    <div className="qm-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t('기록 추가')}>
      <div className="qm" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="qm-item" onClick={pick(() => go('moodFlow'))}><Icon name="heart" size={18} />{t('마음 기록')}</button>
        <button type="button" className="qm-item" onClick={pick(() => (s.med ? go('medFlow') : go('medEdit')))}><Icon name="pill" size={18} />{t('복약 기록')}</button>
      </div>
      <button type="button" className="qm-close" aria-label={t('닫기')} onClick={onClose}><Icon name="x" size={24} /></button>
    </div>
  );
}

export default { home: Home };
