// 기록 남기기(마음 기록 3단계 · 말로/글로 답하는 기록 대화 · 글로 쓰기)와 기록 탭.
// 기록 탭의 첫날 · 빈 날 · 오늘 비어 있음 · 불러오기 실패 · 복약 탭은 모두 이 한 화면이 상태로 그린다.
import { useEffect, useMemo, useRef, useState } from 'react';
import { addRecord, back, getState, go, merge, pendingDeleted, removeRecord, reset, replace, set, toast, updateRecord, useStore } from '../store.js';
import { fmtDuration, fmtMDW, fmtMDWLong, fmtTime, fmtYM, sep, t } from '../i18n.js';
import {
  BASE_MOODS, EVENTS, FREQ, GOOD_STATES, KEYWORDS, SIDE_EFFECTS, STATES, addDays, FEEL_KWS, hasBody, hasFeeling, hasFog, hasTime, timeFromText, isCrisis, atTime, dayKey, extractKeywords, fromKey, hoursBetween, isMedDay, medsOf,
  keywordCountThisWeek, kwSet, lastOf, medOn, moodById, moodOn, recordsOn, sorted, surveyCheck, todayRecords, weekDays,
} from '../logic.js';
import { QuickMenu } from './home.jsx';
import { AppHeader, Banner, Btn, Chip, CrisisCard, Dialog, Field, Icon, MoodGrid, MoodPicker, Screen, Sheet, Spinner, TimeWheel, TopBar, WeekStrip, img, toggle } from '../ui.jsx';
import { takeMed, takeMedOn } from './home.jsx';
import { HistoryLock, fullHistory, isOldDay } from './membership.jsx';
import { Curve } from './med.jsx';
import './record.css';

// 고정 목록에 있는 말만 번역하고, 사용자가 직접 쓴 말은 그대로
const KNOWN = new Set([...STATES, ...GOOD_STATES, ...EVENTS, ...SIDE_EFFECTS, ...KEYWORDS]);
export const tr = (x) => (KNOWN.has(x) ? t(x) : x);
// 흐름을 닫을 때: 들어온 곳으로. 이 화면만 있으면 홈으로.
const exit = () => (getState().nav.length > 1 ? back() : reset('home'));
const medShort = (r) => `${(r?.name || '').split('(')[0].trim()} ${r?.dose || ''}`.trim();

// ---------- 마음 기록 3단계 ----------
function MoodFlow({ params }) {
  const s = useStore();
  const editing = params.recordId ? s.records.find((r) => r.id === params.recordId) : null;
  // 기록 탭 ⋮ → 고치기는 지난 기록이라 1단계(기분)부터 열고 '그때'로 묻는다. 방금 남긴 기분에 더 남기기는 step 2로 들어온다
  const past = !!editing && !params.step;
  const eventsLabel = editing && dayKey(new Date(editing.at)) !== dayKey() ? '그날 있었던 일' : '오늘 있었던 일'; // 지난 기록을 고칠 땐 '오늘'이라 하지 않는다
  const [step, setStep] = useState(params.step || 1);
  const [f, setF] = useState(editing ? { mood: editing.mood, states: editing.states || [], events: editing.events || [], memo: editing.memo || '' } : { mood: null, states: [], events: [], memo: '' });
  const [writing, setWriting] = useState(false);
  const [custom, setCustom] = useState('');
  // 낮 일을 밤에 몰아 남기는 사람을 위해: 남길 시각을 바꿀 수 있게 (같은 날, 미래는 안 됨)
  const [when, setWhen] = useState(null); // 'HH:MM' | null(지금 / 원래 시각)
  const [pickTime, setPickTime] = useState(null); // 휠 값
  const baseAt = editing ? new Date(editing.at) : new Date();
  const at = when ? atTime(when, baseAt) : baseAt;
  const up = (p) => setF({ ...f, ...p });
  const med = lastOf(todayRecords(s), 'med');
  const customStates = f.states.filter((x) => !STATES.includes(x) && !GOOD_STATES.includes(x));

  const save = (data = f, then) => {
    if (when) data = { ...data, at: at.toISOString() };
    const id = editing ? (updateRecord(editing.id, data), editing.id) : addRecord({ type: 'mood', ...data }).id;
    toast(params.recordId ? t('기록을 고쳤어요') : t('마음 기록을 남겼어요'));
    then ? then(id) : exit();
  };
  // 첫 단계에서 나갈 때 고른 게 있으면 대화처럼 저장할지 묻는다 (말없이 버리지 않게)
  const [askLeave, setAskLeave] = useState(false);
  const [initial] = useState(() => JSON.stringify(f));
  const dirty = JSON.stringify(f) !== initial || !!when;
  const goBack = () => (step === (params.step || 1) ? (dirty && f.mood ? setAskLeave(true) : exit()) : setStep(step - 1));
  const addCustom = () => { const v = custom.trim(); if (v) up({ states: [...new Set([...f.states, v])] }); setCustom(''); setWriting(false); };
  const mood = moodById(f.mood);
  const stateChips = mood?.score >= 4 ? [...GOOD_STATES, ...STATES] : [...STATES, ...GOOD_STATES]; // 좋은 날엔 좋은 상태를 앞에

  return (
    <Screen
      header={<TopBar onBack={goBack} progress={step / 3} step={`${step} / 3`} />}
      overlay={askLeave ? (
        <Dialog title={t('지금까지 고른 걸 저장할까요?')} desc={t('저장하지 않으면 남지 않아요.')} onClose={() => setAskLeave(false)}
          actions={[{ label: t('저장 안 함'), kind: 'ghost', run: exit }, { label: t('저장'), run: () => { setAskLeave(false); save(); } }]} />
      ) : pickTime && (() => {
        const future = atTime(pickTime, baseAt) > new Date();
        return (
          <Sheet onClose={() => setPickTime(null)} label={t('언제의 마음이었어요?')}>
            <span className="h3">{t('언제의 마음이었어요?')}</span>
            <div className="mt16"><TimeWheel value={pickTime} onChange={setPickTime} /></div>
            <div className="mt16"><Btn disabled={future} onClick={() => { setWhen(pickTime); setPickTime(null); }}>{future ? t('아직 오지 않은 시각이에요') : t('이 시각으로 남기기')}</Btn></div>
          </Sheet>
        );
      })()}
      footer={
        step === 1 ? (
          <>
            <Btn disabled={!f.mood} onClick={() => setStep(2)}>{t('다음')}</Btn>
            <Btn kind="ghost" disabled={!f.mood} onClick={() => save({ ...f, states: editing?.states || [], events: editing?.events || [], memo: editing?.memo || '' })}>{t(editing ? '이대로 저장' : '기분만 남기고 저장')}</Btn>
          </>
        ) : step === 2 ? (
          <div className="rowx g8">
            <Btn kind="secondary" onClick={() => setStep(3)}>{t('건너뛰기')}</Btn>
            <Btn onClick={() => setStep(3)}>{t('다음')}</Btn>
          </div>
        ) : (
          <Btn onClick={() => save()}>{t('저장')}</Btn>
        )
      }
    >
      {step === 1 && (
        <div className="col g16 pt16 pb24">
          {med && !past && (
            <button className="banner" onClick={() => go('medFlow')} style={{ textAlign: 'left' }}>
              <Icon name="pill" size={18} />
              <span className="grow">{t('오늘 약 · {time} 먹음 · {d} 지났어요', { time: fmtTime(med.at), d: fmtDuration(hoursBetween(med.at, new Date())) })}</span>
              <Icon name="caret" size={14} />
            </button>
          )}
          <div className="col g8 center">
            <h1 className="h1">{past ? t('그때 마음은 어땠나요?') : t('오늘의 마음은 어땠나요?')}</h1>
            <p className="sub">{past ? t('{d} {time}에 남긴 기록을 고쳐요', { d: fmtMDW(new Date(editing.at)), time: fmtTime(editing.at) }) : t('지금 마음과 가장 가까운 걸 골라 주세요')}</p>
          </div>
          <MoodGrid value={f.mood} onPick={(m) => up({ mood: m })} />
        </div>
      )}
      {step === 2 && (
        <div className="col g24 pt16 pb24">
          {mood && (
            <div className="rowx g8">
              <span className="chip static"><img src={img(mood.img)} alt="" width="22" height="22" />{t(mood.short)}</span>
              <button className="link" onClick={() => setStep(1)}>{t('바꾸기')}</button>
            </div>
          )}
          <div className="col g8">
            <h1 className="h1">{past ? t('그때 어떤 상태였어요?') : t('지금 어떤 상태예요?')}</h1>
            <p className="sub">{t('가까운 걸 골라 주세요 · 건너뛸 수 있어요')}</p>
            <div className="rowx wrap g8 mt8">
              {[...stateChips, ...customStates].map((x) => <Chip key={x} on={f.states.includes(x)} onClick={() => up({ states: toggle(f.states, x) })}>{tr(x)}</Chip>)}
              {!writing && <Chip onClick={() => setWriting(true)}>+ {t('직접 쓰기')}</Chip>}
            </div>
            {writing && (
              <div className="rowx g8">
                <input className="input" autoFocus maxLength={20} value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCustom()} placeholder={t('지금 상태를 짧게 적어 주세요')} />
                <Btn kind="soft" size="sm" onClick={addCustom}>{t('추가')}</Btn>
              </div>
            )}
          </div>
          <div className="col g8">
            <span className="h3">{t(eventsLabel)}</span>
            <div className="rowx wrap g8">
              {EVENTS.filter((x) => s.med || x !== '약을 늦게 먹었어요' || f.events.includes(x)).map((x) => <Chip key={x} on={f.events.includes(x)} onClick={() => up({ events: toggle(f.events, x) })}>{t(x)}</Chip>)}
            </div>
          </div>
          <Field label={t('한 줄 메모 (선택)')} count={`${f.memo.length}/50`}>
            <input className="input" maxLength={50} value={f.memo} onChange={(e) => up({ memo: e.target.value })} placeholder={t('마감이 세 개 겹쳤어요')} />
          </Field>
          {isCrisis(f.memo) && <CrisisCard />}
        </div>
      )}
      {step === 3 && (
        <div className="col g16 pt16 pb24">
          <div className="col g8">
            <h1 className="h1">{t('이렇게 남길게요')}</h1>
            <p className="sub rowx g8">
              <span>{when || editing ? t('{time}에 남겨요', { time: fmtTime(at) }) : t('지금 시각으로 남겨요')}</span>
              <button className="link" onClick={() => setPickTime(at.toTimeString().slice(0, 5))}>{t('시각 바꾸기')}</button>
            </p>
          </div>
          <div className="card tl">
            {mood && <span className="main"><img src={img(mood.img)} alt="" width="32" height="32" />{t(mood.short)}</span>}
            {f.states.length > 0 && <div className="rowx wrap g8">{f.states.map((x) => <span key={x} className="tag">{tr(x)}</span>)}</div>}
            {f.events.length > 0 && (
              <>
                <span className="tiny">{t(eventsLabel)}</span>
                <div className="rowx wrap g8">{f.events.map((x) => <span key={x} className="tag">{t(x)}</span>)}</div>
              </>
            )}
            {f.memo && <span className="small" style={{ color: 'var(--ink2)' }}>“{f.memo}”</span>}
            {editing?.text && <span className="small" style={{ color: 'var(--ink2)' }}>{editing.text}</span>}
            {!f.states.length && !f.events.length && !f.memo && !editing?.text && <span className="small">{t('기분만 남겨요')}</span>}
          </div>
          <button className="link rowx g4" style={{ alignSelf: 'flex-start' }} onClick={() => save(f, (id) => replace('diary', { recordId: id }))}>
            <Icon name="pencil" size={16} />{t(editing?.text ? '저장하고 글 고치기' : '저장하고 글로 더 쓰기')}
          </button>
        </div>
      )}
    </Screen>
  );
}
MoodFlow.label = '마음 기록 (기분 · 상태 · 확인)';

// ---------- 기록 대화 (AI 탭) ----------
// 목적은 진단이 아니라 알아차림: 질문 네 개(무슨 일 · 언제 · 마음 · 몸)에 키워드를 눌러 답하거나 말하거나 적으면,
// 끝에 '오늘 알아차린 것'으로 정리한다. 고른 키워드는 분석에도 쓰이게 기분 기록의 상태 · 요인으로 함께 남긴다.
// ponytail: 질문 순서와 대답은 고정 규칙. 실제 AI 연결 시 nextReply()만 서버 호출로 바꾼다.
const TALK = [
  { id: 'topic', ask: '오늘 하루는 어땠어요? 떠오르는 걸 눌러도 되고, 편하게 말하거나 적어도 돼요.', chips: ['잠이 부족했어요', '집중이 잘 안 됐어요', '미룬 일이 있어요', '짜증이 났어요', '불안했어요', '생각보다 괜찮았어요'] },
  { id: 'when', ask: '언제 가장 그랬어요?', chips: ['아침', '오전 중', '점심 뒤', '오후 늦게', '저녁', '하루 종일'] },
  { id: 'feel', ask: '그때 마음은 어땠어요?', chips: ['답답했어요', '무기력했어요', '조급했어요', '속상했어요', '덤덤했어요', '홀가분했어요'] },
  { id: 'body', ask: '몸은 어땠어요?', chips: ['머리가 멍했어요', '몸이 무거웠어요', '가슴이 두근거렸어요', '입맛이 없었어요', '괜찮았어요'] },
];
// 첫 대답을 받아 주는 한 줄
const REFLECT_CHIP = {
  '잠이 부족했어요': '잠이 부족하면 하루가 더 길게 느껴지죠.',
  '집중이 잘 안 됐어요': '집중이 안 되는 날이 있었군요.',
  '미룬 일이 있어요': '미룬 일이 마음에 걸렸군요.',
  '짜증이 났어요': '짜증이 났던 순간이 있었군요.',
  '불안했어요': '불안한 마음이 있었군요.',
  '생각보다 괜찮았어요': '괜찮았던 하루라니 반가워요.',
};
const REFLECT = {
  '잠 부족': '잠이 부족했군요.',
  '오후 집중 저하': '집중이 어려웠군요.',
  '집중 저하': '집중이 어려웠군요.',
  '미루기': '해야 할 일을 미루게 됐군요.',
  '마감 압박': '마감 때문에 바빴군요.',
  '약 먹음 · 오전': '약은 챙겨 먹었군요.',
  '감정 기복': '감정이 많이 오르내렸군요.',
  '운동': '몸을 움직였군요.',
  '불안': '불안한 마음이 있었군요.',
  '짜증': '짜증이 났던 순간이 있었군요.',
  '속상함': '속상한 마음이 있었군요.',
  '자책': '스스로를 탓하는 마음이 들었군요.',
  '외로움': '외로운 마음이 있었군요.',
  '피로': '많이 지쳤군요.',
  '좋았던 순간': '좋았던 순간이 있었군요.',
};
// 말풍선 문장 잇기: 일본어는 '。' 뒤에 띄우지 않는다. 영어 반응 두 개는 'Sounds like A, and b.' 처럼 한 문장으로
const say = (...xs) => xs.filter(Boolean).join(getState().locale === 'ja' ? '' : ' ');
// 일본어는 'A んですね。B んですね。'가 겹치지 않게 'A し、B んですね。'로 잇는다 (んですね 앞은 늘 보통형)
const sayBoth = (xs) => {
  const loc = getState().locale;
  if (xs.length === 2 && loc === 'en') return `${xs[0].replace(/.$/, '')}, and ${xs[1].charAt(0).toLowerCase()}${xs[1].slice(1)}`;
  if (xs.length === 2 && loc === 'ja' && /んですね。$/.test(xs[0]) && /んですね。$/.test(xs[1])) return xs[0].replace(/んですね。$/, 'し、') + xs[1];
  return say(...xs);
};
// 이미 말한 건 다시 묻지 않는다: 직접 한 말에 때 · 마음 · 몸 이야기가 들어 있으면 그 질문을 건너뛴다
const skipQ = (id, said, locale) => (id === 'when' && said.some((x) => hasTime(x))) || (id === 'feel' && said.some((x) => hasFeeling(x, locale))) || (id === 'body' && said.some((x) => hasBody(x)));
// 고른 키워드를 기분 기록의 요인 · 상태로 (나의 변화 분석이 쓰는 값)
const TOPIC_EVENT = { '잠이 부족했어요': '잠이 부족했어요' };
const BODY_STATE = { '머리가 멍했어요': '머리가 멍해요', '몸이 무거웠어요': '몸이 무거워요' };
const WHEN_AT = { '아침': 8, '오전 중': 10, '점심 뒤': 13, '오후 늦게': 16, '저녁': 19 }; // 칩마다 대표 시각

// 말로 입력 (브라우저 음성 인식). 들리는 대로 onText, 문장이 끝나면 onDone(들은 말, 걸린 초)
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
function useDictation(locale, onText, onDone) {
  const [listening, setListening] = useState(false);
  const ref = useRef(null);
  useEffect(() => () => ref.current?.abort?.(), []);
  const toggle = () => {
    if (!SR) { toast(t('이 브라우저는 음성 입력을 지원하지 않아요. 글로 적어 주세요.')); return; }
    if (listening) { ref.current?.stop(); return; }
    const rec = new SR();
    const started = Date.now();
    rec.lang = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' }[locale];
    rec.interimResults = true;
    rec.onresult = (e) => {
      const said = [...e.results].map((x) => x[0].transcript).join('');
      onText(said);
      if (e.results[e.results.length - 1].isFinal) onDone?.(said, Math.round((Date.now() - started) / 1000));
    };
    rec.onerror = () => { setListening(false); toast(t('잘 듣지 못했어요. 다시 말하거나 글로 적어 주세요.')); };
    rec.onend = () => setListening(false);
    ref.current = rec;
    setListening(true);
    rec.start();
  };
  return [listening, toggle];
}

// 대답 하나를 '오늘 알아차린 것' 한 줄로
function noticeLine(id, a) {
  if (id === 'topic') return a.text;
  // 영어는 'Feeling: frustrated' 처럼 고른 말을 소문자로 이어 붙인다 (직접 적은 말은 그대로)
  const lc = (x) => (getState().locale === 'en' ? x.charAt(0).toLowerCase() + x.slice(1) : x);
  if (id === 'when') return a.ko === '하루 종일' ? t('하루 종일 그랬어요') : a.ko ? t('{w}에 가장 그랬어요', { w: lc(t(a.ko)) }) : t('때 · {w}', { w: a.text });
  const v = a.ko ? lc(a.text) : a.text;
  // 직접 적은 말은 내용으로 나눈다: 마음 말이 있으면 '마음', 몸 말만 있으면 '몸' ('멍했고 속상했어요'는 마음)
  const feel = a.ko ? id === 'feel' : hasFeeling(a.text, getState().locale) || (id === 'feel' && !hasBody(a.text));
  return feel ? t('마음 · {f}', { f: v }) : t('몸 · {b}', { b: v });
}

function Talk() {
  const s = useStore();
  const todayMood = moodOn(s, dayKey());
  const [msgs, setMsgs] = useState([{ from: 'app', text: t(TALK[0].ask) }]);
  const [step, setStep] = useState(0); // 0~3 질문, 4 기분 고르기, 5 정리
  const [ans, setAns] = useState({}); // { topic: { ko, text } ... }
  const [input, setInput] = useState('');
  const [mood, setMood] = useState(todayMood);
  const [removed, setRemoved] = useState([]);
  const [extra, setExtra] = useState([]); // 요약에서 직접 더한 키워드
  const [adding, setAdding] = useState(false);
  const [newKw, setNewKw] = useState('');
  const [askLeave, setAskLeave] = useState(false);
  const [crisis, setCrisis] = useState(null); // 위기 문장 (답 · 키워드와 따로)
  const [moodEdit, setMoodEdit] = useState(false); // 정리에서 기분을 눌러 바꾸기 (아침 기분이 그대로 들어와 있을 수 있어서)
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs, step]);

  // 키워드는 고른 말(한국어 원문)과 직접 한 말에서 찾는다
  const source = TALK.map((q) => ans[q.id]).filter(Boolean).map((a) => a.ko || a.text).join('. ');
  const kws = [...new Set([...(source ? extractKeywords(source, s.locale) : []), ...extra])].filter((k) => !removed.includes(k));
  const addKw = () => { const v = newKw.trim(); if (v) { setExtra([...extra, v]); setRemoved(removed.filter((x) => x !== v)); } setNewKw(''); setAdding(false); };
  const lines = TALK.filter((q) => ans[q.id]).map((q) => noticeLine(q.id, ans[q.id]));

  const moodNote = (lead, m) => say(lead, t("오늘 기분은 '{m}'(으)로 남겨 두었어요. 오늘 알아차린 걸 정리해 볼게요.", { m: t(moodById(m).short) }));
  // 질문이 끝나면: 오늘 기분이 이미 있으면 바로 정리, 없으면 기분을 묻는다
  const toMood = (next, lead) => {
    if (mood) {
      next.push({ from: 'app', lead, moodNote: true, text: moodNote(lead, mood) });
      setStep(5);
    } else {
      next.push({ from: 'app', text: say(lead, t('오늘 기분은 어디에 가까웠나요?')) });
      setStep(4);
    }
  };

  const answer = (v, chip, secs) => {
    const said = (v ?? input).trim();
    if (!said || step > 3) return;
    const q = TALK[step];
    const a = chip ? { ko: said, text: t(said) } : { ko: null, text: said };
    const nextAns = { ...ans, [q.id]: a };
    setInput('');
    // 위기 글: 다음 질문 · 키워드 받아 주기보다 먼저. 질문을 멈추고 위기 카드를 띄운다 (step 6)
    // 위기 문장은 질문의 답(때 · 마음 · 몸)이나 키워드로 넣지 않고 따로 둔다 ('때 · 그냥 죽고 싶다', '자책' 키워드로 분석에 들어가지 않게)
    if (!chip && isCrisis(said)) {
      setCrisis(said);
      setMsgs([...msgs, { from: 'me', text: a.text, secs }, { from: 'app', text: t('말해 줘서 고마워요. 지금은 기록보다 당신이 더 중요해요. 질문은 여기서 멈출게요.') }]);
      setStep(6);
      return;
    }
    setAns(nextAns);
    // 다음 질문: 직접 한 말에 이미 답이 있는 질문은 건너뛴다
    const typed = Object.values(nextAns).filter((x) => !x.ko).map((x) => x.text);
    let n = step + 1;
    while (n < TALK.length && skipQ(TALK[n].id, typed, s.locale)) n++;
    const next = [...msgs, { from: 'me', text: a.text, secs }];
    let lead = '';
    if (chip) lead = q.id === 'topic' ? t(REFLECT_CHIP[said]) : '';
    else {
      // 직접 한 말은 매번 받아 준다: 마음 키워드를 먼저, 한 줄에 둘까지. 앞에서 이미 받아 준 키워드는 다시 말하지 않는다
      const before = Object.values(ans).filter((x) => !x.ko).flatMap((x) => extractKeywords(x.text, s.locale));
      const found = extractKeywords(said, s.locale).filter((k) => REFLECT[k] && !before.includes(k));
      const pick = [...found.filter((k) => FEEL_KWS.includes(k)), ...(q.id === 'topic' ? found.filter((k) => !FEEL_KWS.includes(k)) : [])].slice(0, 2);
      lead = sayBoth([...new Set(pick.map((k) => t(REFLECT[k])))]) || (q.id === 'topic' ? t('말해 줘서 고마워요.') : '');
    }
    if (n < TALK.length) {
      next.push({ from: 'app', text: say(lead, t(TALK[n].ask)) });
      setStep(n);
    } else toMood(next, lead || t('잘 알려 줬어요.'));
    setMsgs(next);
  };
  const [listening, mic] = useDictation(s.locale, setInput, (said, secs) => answer(said, false, secs));
  const finishEarly = () => { const next = [...msgs]; toMood(next); setMsgs(next); };

  const pickMood = (m) => { setMood(m); setMsgs([...msgs, { from: 'me', moodPick: true, text: t(moodById(m).short) }, { from: 'app', text: t('오늘 알아차린 걸 정리해 볼게요.') }]); setStep(5); };
  // 정리에서 기분을 바꾸면 앞의 말풍선('오늘 기분은 지침으로…' · 내가 고른 기분)도 같이 바꾼다
  const changeMood = (m) => { setMood(m); setMoodEdit(false); setMsgs(msgs.map((x) => (x.moodNote ? { ...x, text: moodNote(x.lead, m) } : x.moodPick ? { ...x, text: t(moodById(m).short) } : x))); };
  const restart = () => { setMsgs([{ from: 'app', text: t(TALK[0].ask) }]); setAns({}); setStep(0); setRemoved([]); setExtra([]); setMood(todayMood); setCrisis(null); };
  const saveAll = () => {
    const chosen = (id) => ans[id]?.ko;
    const said = [...TALK.map((q) => ans[q.id]).filter((a) => a && !a.ko).map((a) => a.text), ...(crisis ? [crisis] : [])].join(' ');
    // 직접 '머리가 멍했어' 라고 말해도 고른 칩과 같은 상태로 남긴다 (처짐 신호)
    const states = [...new Set([...(BODY_STATE[chosen('body')] ? [BODY_STATE[chosen('body')]] : []), ...(hasFog(said) ? ['머리가 멍해요'] : [])])];
    const events = TOPIC_EVENT[chosen('topic')] ? [TOPIC_EVENT[chosen('topic')]] : [];
    // '언제' 답을 기록 시각으로: 밤에 '점심 뒤'라고 답하면 13시 기록이 되게. 아직 안 온 때면 지금. '하루 종일'은 처진 시각 계산에서 뺀다
    // 칩을 안 고르고 직접 '오후에 멍했어요'라고 쓴 경우(질문을 건너뜀)도 그 말의 때를 쓴다
    const typedWhen = chosen('when') ? null : timeFromText(TALK.map((x) => ans[x.id]).filter((a) => a && !a.ko).map((a) => a.text).join(' '));
    const h = WHEN_AT[chosen('when')] ?? (typeof typedWhen === 'number' ? typedWhen : null);
    const whenAt = h != null && new Date().setHours(h, 0, 0, 0) < Date.now() ? new Date(new Date().setHours(h, 0, 0, 0)).toISOString() : null;
    const time = { ...(whenAt ? { at: whenAt } : {}), ...(chosen('when') === '하루 종일' || typedWhen === 'all' ? { allDay: true } : {}) };
    // 오늘 마지막 기분과 같으면 기분 기록을 또 만들지 않는다 (분석에서 두 번 세지 않게)
    if (mood && mood !== moodOn(getState(), dayKey())) addRecord({ type: 'mood', mood, states, events, memo: '', ...time });
    // 상태 · 있었던 일은 대화 기록에도 남긴다: 기분이 그대로라 기분 기록을 안 만들어도 분석에 들어가게
    // 위기 대화엔 키워드를 붙이지 않는다 ('일상 기록' · '자책' 딱지 없이)
    const rec = addRecord({ type: 'diary', text: said || lines.join(sep()), keywords: crisis ? [] : kws, ...(chosen('when') ? { when: t(chosen('when')) } : {}), states, events, mood, source: 'chat', summary: lines[0] || '', notes: lines, msgs: msgs.filter((m) => m.text), ...time });
    replace('aiSummary', { id: rec.id }); // 목업 AI-03: 저장하면 대화 요약으로 (요약 화면이 '기록으로 저장됨'을 보여 주니 토스트는 띄우지 않는다: 제목을 가림)
  };
  const now = new Date();
  const q = TALK[step];
  // 진행 표시: 분모는 처음 그대로 (질문 4개 + 기분을 물을 거면 1). 건너뛴 질문은 한 것으로 쳐서 1/5 → 3/5 처럼 넘어간다
  const total = TALK.length + (todayMood ? 0 : 1);
  const pos = step + 1;
  const progress = <span className="tiny">{pos}/{total}{sep()}{pos >= total ? t('마지막 질문이에요') : t('눌러서 답하기')}</span>;
  // 답한 게 있으면 나가기 전에 저장할지 묻는다 (글로 쓰기의 임시 저장처럼 잃지 않게)
  const leave = () => (Object.keys(ans).length || crisis ? setAskLeave(true) : exit());

  return (
    <Screen
      header={<TopBar title={t('기록 대화')} onBack={leave} />}
      pad={16}
      overlay={<>{askLeave && (
        <Dialog title={t('지금까지 답한 걸 저장할까요?')} desc={t('저장하지 않으면 이 대화는 남지 않아요.')} onClose={() => setAskLeave(false)}
          // 위기 카드 뒤(step 6)엔 '질문은 여기서 멈출게요'라고 했으니 '계속 답하기'를 내밀지 않는다
          actions={[{ label: t('저장 안 함'), kind: 'ghost', run: exit }, ...(step === 6 ? [] : [{ label: t('계속 답하기'), kind: 'secondary', run: () => setAskLeave(false) }]), { label: t('저장'), run: () => { setAskLeave(false); saveAll(); } }]} />
      )}{step <= 3 && (
        <div className="chatbar">
          <button className={`round${listening ? ' rec' : ''}`} aria-label={listening ? t('그만 듣기') : t('말하기')} onClick={mic}><Icon name="mic" size={20} /></button>
          <input className="input grow" value={input} placeholder={listening ? t('듣고 있어요…') : t('말하거나 입력해 주세요')} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && answer()} aria-label={t('말하거나 입력해 주세요')} />
          <button className={`round${input.trim() ? ' on' : ''}`} aria-label={t('보내기')} onClick={() => answer()}><Icon name="up" size={20} /></button>
        </div>
      )}</>}
    >
      <div className="col g12 pt8 pb24">
        <span className="tiny center">{fmtMDW(now)}{sep()}{fmtTime(now)}</span>
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.from}`}>
            {m.secs ? <span className="tiny" style={{ display: 'block', color: 'rgba(255,255,255,.75)' }}>{t('말로 남김 · {n}초', { n: m.secs })}</span> : null}
            {m.text}
          </div>
        ))}
        {step <= 3 && (
          <div className="col g8" aria-label={t('눌러서 답하기')}>
            {progress}
            <div className="rowx wrap g8">
              {q.chips.map((c) => <Chip key={c} onClick={() => answer(c, true)}>{t(c)}</Chip>)}
            </div>
            {step > 0 && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={finishEarly}>{t('여기까지 정리할래요')}</button>}
          </div>
        )}
        {step === 6 && (
          <div className="col g12">
            <CrisisCard />
            <Btn kind="secondary" size="md" onClick={leave}>{t('대화 끝내기')}</Btn>
          </div>
        )}
        {step === 4 && (
          <div className="col g8">{progress}<div className="card"><MoodPicker value={mood} onPick={pickMood} /></div></div>
        )}
        {step === 5 && (
          <div className="card col g12" style={{ borderColor: 'var(--teal-line)' }}>
            <span className="small b em">{t('오늘 알아차린 것')}</span>
            {moodEdit ? (
              <div className="col g8">
                <span className="small b">{t('지금 기분은?')}</span>
                <MoodPicker value={mood} onPick={changeMood} />
              </div>
            ) : mood && (
              <button type="button" className="main rowx g8 b" style={{ fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em', alignSelf: 'flex-start', minHeight: 44 }} onClick={() => setMoodEdit(true)} aria-label={t('기분 바꾸기')}>
                <img src={img(moodById(mood).img)} alt="" width="28" height="28" />{t(moodById(mood).short)}<span className="link small" style={{ fontWeight: 500 }}>{t('바꾸기')}</span>
              </button>
            )}
            {lines.length > 0 && <div className="col g4">{lines.map((x) => <span key={x} style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em', color: 'var(--ink2)' }}>{s.locale === 'ja' ? '・' : '· '}{x}</span>)}</div>}
            <div className="rowx wrap g8">
              {kws.map((k) => <Chip key={k} on onClick={() => setRemoved([...removed, k])} aria-label={`${tr(k)} ${t('지우기')}`}>{tr(k)}<Icon name="x" size={12} /></Chip>)}
              {!adding && <Chip onClick={() => setAdding(true)}>+ {t('직접 추가')}</Chip>}
            </div>
            {adding && (
              <div className="rowx g8">
                <input className="input" autoFocus maxLength={15} value={newKw} onChange={(e) => setNewKw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && addKw()} placeholder={t('키워드')} />
                <Btn kind="soft" size="sm" onClick={addKw}>{t('추가')}</Btn>
              </div>
            )}
            <div className="rowx g8">
              <Btn kind="secondary" size="md" onClick={restart}>{t('처음부터')}</Btn>
              <Btn size="md" onClick={saveAll}>{t('기록으로 저장')}</Btn>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </Screen>
  );
}
Talk.label = '기록 대화';

// ---------- 글로 쓰기 ----------
const draftKey = () => `curatio.draft.${getState().account?.uid || 'guest'}.${dayKey()}`;
const readDraft = () => { try { return JSON.parse(localStorage.getItem(draftKey())) || null; } catch { return null; } };
const writeDraft = (d) => { try { d ? localStorage.setItem(draftKey(), JSON.stringify(d)) : localStorage.removeItem(draftKey()); } catch { /* 저장 못 해도 계속 */ } };

function Diary({ params }) {
  const s = useStore();
  const draft = readDraft();
  const target = params.recordId ? s.records.find((r) => r.id === params.recordId) : null; // 이 기록에 이어 쓰기
  const [text, setText] = useState(draft?.text || target?.text || '');
  const [debounced, setDebounced] = useState(text);
  const [removed, setRemoved] = useState(draft?.removed || []);
  const [extra, setExtra] = useState([...new Set([...(draft?.extra || []), ...(target?.keywords || []).filter((k) => !extractKeywords(target.text || '', s.locale).includes(k)), ...(params.keyword ? [params.keyword] : [])])]);
  const [mood, setMood] = useState(target?.mood || moodOn(s, dayKey()));
  const [moodSheet, setMoodSheet] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newKw, setNewKw] = useState('');
  const [expired, setExpired] = useState(false);
  const [askSkip, setAskSkip] = useState(false);
  const skipNow = () => { writeDraft(null); exit(); };
  // 말로 적기: 쓰던 글 뒤에 들은 말을 이어 붙인다
  const base = useRef('');
  const [listening, dictate] = useDictation(s.locale, (said) => setText((base.current + said).slice(0, 2000)));
  const speak = () => { base.current = text.trim() ? `${text.trimEnd()} ` : ''; dictate(); };
  useEffect(() => { const id = setTimeout(() => setDebounced(text), 400); return () => clearTimeout(id); }, [text]);
  useEffect(() => { writeDraft(text || extra.length ? { text, removed, extra } : null); }, [text, removed, extra]);

  // 화면에는 멈춘 뒤 0.4초 글로, 저장할 때는 지금 글로 찾는다 (바로 저장해도 키워드가 빠지지 않게)
  const keptOf = (src) => [...new Set([...extra, ...(src.trim() ? extractKeywords(src, s.locale).filter((k) => k !== '일상 기록' || !extra.length) : [])])].filter((k) => !removed.includes(k));
  const auto = debounced.trim() ? extractKeywords(debounced, s.locale).filter((k) => k !== '일상 기록' || !extra.length) : [];
  const all = [...new Set([...extra, ...auto])];
  const kept = all.filter((k) => !removed.includes(k));
  const nth = (k) => keywordCountThisWeek(s, k) + 1;
  const top = kept.map((k) => ({ k, n: nth(k) })).sort((a, b) => b.n - a.n)[0];
  const m = moodById(mood);

  const doSave = () => {
    const body = { text: text.trim(), keywords: keptOf(text) };
    if (target) updateRecord(target.id, { ...body, ...(mood ? { mood } : {}) });
    // 기분을 새로 골랐으면 기분과 글을 한 기록으로. 아까 남긴 기분 그대로면 글만 (분석에서 기분을 두 번 세지 않게)
    else if (mood && mood !== moodOn(getState(), dayKey())) addRecord({ type: 'mood', mood, states: [], events: [], memo: '', ...body, source: 'diary' }); // 글로 쓰기 기분: 처진 날로는 세되 처진 시각으로는 쓰지 않는다
    else addRecord({ type: 'diary', ...body, mood, source: 'text' });
    writeDraft(null);
    toast(target ? t('기록에 글을 더했어요') : t('글을 저장했어요'));
    exit();
  };
  const save = () => (getState().sim.sessionExpired ? setExpired(true) : doSave());
  const addKw = () => { const v = newKw.trim(); if (v) { setExtra([...new Set([...extra, v])]); setRemoved(removed.filter((x) => x !== v)); } setNewKw(''); setAdding(false); };

  return (
    <Screen
      // 뒤로 나가도 임시 저장되는 걸 말해 준다 (말없이 저장되면 잃은 줄 안다)
      header={<TopBar title={t('글로 쓰기')} onBack={() => { if (text.trim() && text !== (target?.text || '')) toast(t('쓰던 글은 글로 쓰기를 다시 누르면 이어서 쓸 수 있어요')); exit(); }} />}
      footer={
        <div className="rowx g8">
          <Btn kind="secondary" onClick={() => (text.trim() ? setAskSkip(true) : skipNow())}>{t(s.locale === 'ko' ? '건너뛰기' : '취소')}</Btn>
          <Btn disabled={!text.trim() && !kept.length} onClick={save}>{t('저장')}</Btn>
        </div>
      }
      overlay={
        <>
          {moodSheet && (
            <Sheet onClose={() => setMoodSheet(false)} label={t('기분')}>
              <span className="h3">{t('오늘 기분은 어땠나요?')}</span>
              <div className="mt16"><MoodPicker value={mood} dim={false} onPick={(x) => { setMood(x); setMoodSheet(false); }} /></div>
            </Sheet>
          )}
          {askSkip && (
            <Dialog title={t('쓰던 글을 지울까요?')} desc={t('건너뛰면 지금까지 쓴 글이 저장되지 않아요.')} onClose={() => setAskSkip(false)}
              actions={[{ label: t('계속 쓰기'), kind: 'secondary', run: () => setAskSkip(false) }, { label: t('지우고 나가기'), kind: 'danger', run: skipNow }]} />
          )}
          {expired && (
            <Dialog
              title={t('다시 로그인해 주세요')}
              desc={t('로그인이 만료됐어요. 쓰던 글은 이 기기에 임시로 저장해 두었고, 다시 로그인하면 이어서 쓸 수 있어요.')}
              onClose={() => setExpired(false)}
              actions={[{ label: t('Google로 다시 로그인'), run: () => { merge('sim', { sessionExpired: false }); setExpired(false); doSave(); } }]}
            />
          )}
        </>
      }
    >
      <div className="col g16 pt8 pb24">
        {target && <span className="small rowx g4"><Icon name="clock" size={16} color="var(--teal)" />{t('{time}에 남긴 기록에 이어서 써요', { time: fmtTime(target.at) })}</span>}
        <div className="rowx between">
          <span className="rowx g8 small">
            {fmtMDW(new Date())}{sep()}{t('기분')}{s.locale === 'ja' ? '：' : ''}
            {m ? <span className="badge teal"><img src={img(m.img)} alt="" width="16" height="16" style={{ marginRight: 4 }} />{t(m.short)}</span> : <span className="badge">{t('아직 안 고름')}</span>}
          </span>
          <button className="link" onClick={() => setMoodSheet(true)}>{m ? t('기분 바꾸기') : t('기분 고르기')}</button>
        </div>
        <Field label={t('오늘 하루')} count={`${text.length}/2,000`}>
          <textarea className="input" style={{ minHeight: 180 }} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={listening ? t('듣고 있어요…') : t('오늘 있었던 일, 느낀 것을 편하게 적어 주세요')} />
        </Field>
        {isCrisis(debounced) && <CrisisCard />}
        <Btn kind={listening ? 'primary' : 'soft'} size="sm" onClick={speak} style={{ alignSelf: 'flex-start' }}><Icon name="mic" size={16} />{listening ? t('그만 듣기') : t('말로 적기')}</Btn>
        {/* 위기 카드가 떠 있을 땐 키워드 고르기를 숨긴다 ('혼자 견디지 않아도 돼요' 밑에 '일상 기록' 태그가 붙지 않게) */}
        {all.length > 0 && !isCrisis(debounced) && (
          <div className="col g8">
            <span className="col g4"><span className="h3">{t('AI가 찾은 키워드')}</span><span className="tiny">{t('맞는 것만 남겨 주세요')}</span></span>
            <div className="rowx wrap g8">
              {all.map((k) => {
                const on = !removed.includes(k);
                return (
                  <Chip key={k} on={on} count={on && nth(k) > 1 ? t('{n}번째', { n: nth(k) }) : undefined} onClick={() => setRemoved(on ? [...removed, k] : removed.filter((x) => x !== k))}>{tr(k)}</Chip>
                );
              })}
              {!adding && <Chip onClick={() => setAdding(true)}>+ {t('직접 추가')}</Chip>}
            </div>
          </div>
        )}
        {(adding || !all.length) && (
          adding ? (
            <div className="rowx g8">
              <input className="input" autoFocus maxLength={15} value={newKw} onChange={(e) => setNewKw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && addKw()} placeholder={t('키워드')} />
              <Btn kind="soft" size="sm" onClick={addKw}>{t('추가')}</Btn>
            </div>
          ) : <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}>+ {t('키워드 직접 추가')}</button>
        )}
        {top && top.n > 1 && (
          <div className="note"><Icon name="bulb" size={18} />
            <span>{t('\'{k}\' 키워드는 이번 주 {n}번째예요.', { k: tr(top.k), n: top.n })}<br />{t('남긴 키워드는 나만의 패턴에 쌓여요.')}</span>
          </div>
        )}
      </div>
    </Screen>
  );
}
Diary.label = '글로 쓰기';

// ---------- 기록 탭 ----------
const FILTERS = [
  { id: 'all', ko: '전체', types: null },
  { id: 'mood', ko: '기분', types: ['mood'] },
  { id: 'med', ko: '복약', types: ['med', 'skip', 'reaction'] },
  { id: 'diary', ko: '글', types: ['diary'] },
  { id: 'kw', ko: '키워드', types: null },
];
const weekOffsetOf = (k) => Math.round((weekDays(0, fromKey(k))[0] - weekDays(0)[0]) / (7 * 86400000));

function Records({ params }) {
  const s = useStore();
  const today = dayKey();
  const [day, setDay] = useState(params.day && params.day <= today ? params.day : today);
  const [week, setWeek] = useState(weekOffsetOf(day));
  const [filter, setFilter] = useState('all');
  const [menu, setMenu] = useState(false);
  const [card, setCard] = useState(null);
  // 시각 고치기 { r, v: 'HH:MM' }. 홈 복약 카드의 '시각 고치기'는 fixId로 바로 연다
  const [fix, setFix] = useState(() => { const r = params.fixId && s.records.find((x) => x.id === params.fixId); return r ? { r, v: new Date(r.at).toTimeString().slice(0, 5) } : null; });
  const [backfill, setBackfill] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // 느린 네트워크: 홈처럼 잠깐 불러오는 중을 보여 준다
  const [loading, setLoading] = useState(s.sim.slow);
  useEffect(() => { if (!loading) return undefined; const id = setTimeout(() => setLoading(false), 1400); return () => clearTimeout(id); }, [loading]);

  const recs = recordsOn(s, day);
  const isToday = day === today;
  const types = FILTERS.find((f) => f.id === filter).types;
  const shown = filter === 'kw' ? recs.filter((r) => kwSet([r]).size) : types ? recs.filter((r) => types.includes(r.type) || (filter === 'diary' && r.text)) : recs;
  const pickDay = (k) => { setDay(k); };
  const moveWeek = (n) => { const w = Math.min(0, week + n); setWeek(w); const d = weekDays(w)[0]; const k = w === 0 ? today : dayKey(addDays(d, 6)); setDay(k > today ? today : k); };
  const retry = () => { setRetrying(true); setTimeout(() => setRetrying(false), 1000); };

  const remove = (r) => {
    removeRecord(r.id);
    setCard(null);
    // 연달아 지우면 앞의 되돌리기를 잃지 않게 한 토스트로 묶는다
    const deleted = [...pendingDeleted(), r];
    toast(deleted.length > 1 ? t('기록 {n}개를 지웠어요', { n: deleted.length }) : t('기록을 지웠어요'), { label: t('되돌리기'), keep: true, deleted, run: () => set((st) => ({ records: [...st.records, ...deleted] })) }, 5000);
  };

  // 지난 날 먹은 약 남기기 (G): 그날 예정이던 약마다 버튼. 약이 둘 이상이면 이름을 붙인다 (첫 약만 남고 끝나지 않게)
  const dayMeds = isToday ? [] : medsOf(s).filter((m) => isMedDay(m, fromKey(day)) && !recs.some((r) => r.type === 'med' && r.name === m.name));
  const backfillMeds = dayMeds.length > 0 && (
    <div className="rowx wrap g8" style={{ justifyContent: 'center' }}>
      {dayMeds.map((m) => <Btn key={m.name} kind="soft" size="sm" onClick={() => takeMedOn(day, m)}>{medsOf(s).length > 1 ? t('{med} 이 날 먹었어요', { med: medShort(m) }) : t('이 날 약 먹었어요')}</Btn>)}
    </div>
  );

  let body;
  if (loading) {
    body = (
      <div className="col g12 pt16" aria-busy="true">
        <div className="rowx g8 small" style={{ justifyContent: 'center', padding: 8 }}><Spinner />{t('불러오는 중')}</div>
        <div className="skel" style={{ height: 96 }} />
        <div className="skel" style={{ height: 140 }} />
      </div>
    );
  } else if (s.sim.loadError || retrying) {
    body = (
      <div className="col g12 pt24 center" style={{ alignItems: 'center' }}>
        {retrying ? <span className="spinner" /> : <Icon name="warn" size={40} color="var(--faint)" />}
        <span className="h3">{t('기록을 불러오지 못했어요')}</span>
        <span className="sub">{t('잠시 후 다시 시도해 주세요. 남긴 기록은 사라지지 않았어요.')}</span>
        <Btn kind="secondary" size="sm" disabled={retrying} onClick={retry}>{t('다시 시도')}</Btn>
      </div>
    );
  } else if (!s.records.length) {
    body = <FirstDay />;
  } else if (recs.length && isOldDay(day) && !fullHistory(s)) {
    body = <div className="pt16"><HistoryLock title={t('{d} 기록은 30일이 지났어요', { d: fmtMDW(fromKey(day)) })} /></div>;
  } else if (!recs.length) {
    body = isToday ? <TodayEmpty /> : (
      <div className="col g12 pt24 center" style={{ alignItems: 'center' }}>
        <span className="h3">{fmtMDW(fromKey(day))}</span>
        <span className="sub">{t('이 날은 기록이 없어요')}</span>
        <Btn kind="soft" size="sm" onClick={() => setBackfill(true)}>{t('이 날 기분 남기기')}</Btn>
        {backfillMeds}
      </div>
    );
  } else {
    body = (
      <>
        <DaySummary day={day} recs={recs} filter={filter} onFilter={(id) => setFilter(filter === id ? 'all' : id)} />
        {filter === 'med' && <MedWeek day={day} />}
        {shown.length ? (
          <div className="tline">
            {shown.map((r) => (
              <div key={r.id} className="tline-item">
                <span className="tline-time">{fmtTime(r.at)}</span>
                <RecordCard r={r} all={recs} onMore={() => setCard(r)} />
              </div>
            ))}
          </div>
        ) : (
          <div className="col g12 center" style={{ alignItems: 'center', paddingTop: 36 }}>
            <span className="small">{t('이 날 남긴 {x} 기록이 없어요', { x: t(FILTERS.find((f) => f.id === filter).ko) })}</span>
          </div>
        )}
        {/* 기분은 있고 약만(또는 약 하나만) 빠진 지난 날: 복약 칸을 누르면 여기서 바로 그 날로 남긴다 */}
        {filter === 'med' && backfillMeds && <div className="pt16">{backfillMeds}</div>}
      </>
    );
  }

  return (
    <Screen
      soft
      pad={16}
      tab="records"
      header={
        <div style={{ background: '#fff' }}>
          {/* 다른 화면(나의 변화 달력 · AI 답)에서 날짜를 눌러 들어오면 뒤로 버튼으로 돌아갈 수 있게 */}
          {s.nav.length > 1 ? <TopBar title={t('기록')} onBack={back} /> : (
            <>
              <AppHeader />
              <div className="tabs" role="tablist">
                <button role="tab" aria-selected="true">{t('기록')}</button>
                <button role="tab" aria-selected="false" onClick={() => reset('insights', undefined, 'fade')}>{t('나의 변화')}</button>
              </div>
            </>
          )}
          <div className="rowx between pad16" style={{ paddingTop: 12 }}>
            <span className="b">{fmtYM(fromKey(day))}</span>
            <span className="rowx">
              <button className="iconbtn" aria-label={t('지난주')} onClick={() => moveWeek(-1)} style={{ width: 44, height: 44, margin: -6 }}><Icon name="back" size={16} /></button>
              <button className="iconbtn" aria-label={t('다음 주')} disabled={week === 0} onClick={() => moveWeek(1)} style={{ width: 44, height: 44, margin: -6, opacity: week === 0 ? 0.3 : 1 }}><Icon name="caret" size={16} /></button>
            </span>
          </div>
          <WeekStrip offset={week} selected={day} onSelect={pickDay} />
          <div className="hr" />
        </div>
      }
      fab={<button className={`fab${menu ? ' open' : ''}`} aria-label={t('기록 추가')} onClick={() => setMenu(!menu)}><Icon name="plus" size={26} /></button>}
      overlay={
        <>
          {menu && <QuickMenu onClose={() => setMenu(false)} />}
          {card && (
            <Sheet onClose={() => setCard(null)} label={t('기록')}>
              <div className="col g8">
                {card.type === 'mood' && <button className="opt" onClick={() => { setCard(null); go('moodFlow', { recordId: card.id }); }}><Icon name="pencil" color="var(--teal)" /><span className="grow">{t('고치기')}</span></button>}
                {card.type === 'mood' && <button className="opt" onClick={() => { setCard(null); go('diary', { recordId: card.id }); }}><Icon name="pencil" color="var(--teal)" /><span className="grow">{t(card.text ? '글 고치기' : '글 더 쓰기')}</span></button>}
                {card.type === 'med' && <button className="opt" onClick={() => { setCard(null); go('medFlow', { day }); }}><Icon name="chart" color="var(--teal)" /><span className="grow">{t('약효 흐름 보기')}</span></button>}
                {/* 기록 대화: 요약으로 가면 '한 달 리포트에 붙이기'를 켤 수 있다 (AI 탭 최근 5개 밖의 오래된 대화도) */}
                {card.source === 'chat' && <button className="opt" onClick={() => { setCard(null); go('aiSummary', { id: card.id }); }}><Icon name="chat" color="var(--teal)" /><span className="grow">{t('대화 요약 보기 · 리포트에 붙이기')}</span></button>}
                {(card.type === 'med' || card.type === 'mood') && <button className="opt" onClick={() => { setCard(null); setFix({ r: card, v: new Date(card.at).toTimeString().slice(0, 5) }); }}><Icon name="clock" color="var(--teal)" /><span className="grow">{t('시각 고치기')}</span></button>}
                <button className="opt" onClick={() => remove(card)}><Icon name="x" color="var(--red)" /><span className="grow red">{t('지우기')}</span></button>
              </div>
            </Sheet>
          )}
          {fix && (() => {
            const at = atTime(fix.v, new Date(fix.r.at)); // 같은 날, 시각만
            const future = at > new Date();
            const isMed = fix.r.type === 'med';
            const title = t(isMed ? '몇 시에 먹었어요?' : '언제의 마음이었어요?');
            return (
              <Sheet onClose={() => setFix(null)} label={title}>
                <span className="h3">{title}</span>
                <div className="mt16"><TimeWheel value={fix.v} onChange={(v) => setFix({ ...fix, v })} /></div>
                <div className="mt16"><Btn disabled={future} onClick={() => {
                  // 시각이 그대로면 말없이 닫고, 홈에서 '시각 고치기'로 들어왔으면 고친 뒤 홈으로 돌아간다
                  const same = Math.abs(at - new Date(fix.r.at)) < 60000;
                  if (!same) updateRecord(fix.r.id, { at: at.toISOString() });
                  setFix(null);
                  if (!same) toast(t(isMed ? '먹은 시각을 고쳤어요 · {time}' : '시각을 고쳤어요 · {time}', { time: fmtTime(at) }));
                  if (params.fixId) back();
                }}>{future ? t('아직 오지 않은 시각이에요') : t('이 시각으로 고치기')}</Btn></div>
              </Sheet>
            );
          })()}
          {backfill && (
            <Sheet onClose={() => setBackfill(false)} label={t('이 날 기분 남기기')}>
              <span className="h3">{t('{d}의 기분은 어땠나요?', { d: fmtMDW(fromKey(day)) })}</span>
              <div className="mt16">
                <MoodPicker value={null} dim={false} onPick={(mood) => {
                  const at = fromKey(day); at.setHours(21, 0, 0, 0);
                  addRecord({ type: 'mood', mood, states: [], events: [], memo: '', at: at.toISOString() });
                  setBackfill(false);
                  toast(t('이 날 기분을 남겼어요'));
                }} />
              </div>
            </Sheet>
          )}
        </>
      }
    >
      <div className="col pt12 pb96">
        {body}
      </div>
    </Screen>
  );
}
Records.label = '기록 탭';

function DaySummary({ day, recs, filter, onFilter }) {
  const s = useStore();
  const m = moodById(moodOn(s, day));
  const med = lastOf(recs, 'med');
  const meds = recs.filter((r) => r.type === 'med'); // 하루 두 번 · 여러 약이면 횟수로
  const diaries = recs.filter((r) => r.type === 'diary' || r.text);
  // 마음 기록에서 고른 상태 · 있었던 일도 키워드로 센다 (대화에서 고른 칩이 키워드가 되는 것과 같게)
  const kwN = kwSet(recs).size;
  const isToday = day === dayKey();
  const none = t(isToday ? '아직' : '없음'); // 지난 날은 '아직'이 아니라 '없음'
  // 건너뛴 날·복약일이 아닌 날을 '아직/없음'으로 보이지 않게 (홈 카드와 같은 뜻)
  const medNone = recs.some((r) => r.type === 'skip') ? t('건너뜀') : medsOf(s).length && !medsOf(s).some((x) => isMedDay(x, fromKey(day))) ? t('쉬는 날') : none;
  return (
    <div className="col g8">
      <div className="rowx between" style={{ padding: '16px 2px 4px' }}>
        <span className="b">{fmtMDWLong(fromKey(day))}</span>
        {recs.length > 0 && <span className="small">{t(isToday ? '오늘 {n}번 남겼어요' : '이 날 {n}번 남겼어요', { n: recs.length })}</span>}
      </div>
      <div className="rsum">
        <button type="button" aria-pressed={filter === 'mood'} disabled={!onFilter} onClick={() => onFilter('mood')}>{m ? <img src={img(m.img)} alt="" width="44" height="44" /> : <span className="ic off"><Icon name="heart" size={20} /></span>}<span className="tiny">{t('기분')}</span><span className="v">{m ? t(m.short) : none}</span></button>
        <button type="button" aria-pressed={filter === 'med'} disabled={!onFilter} onClick={() => onFilter('med')}><span className={`ic${med ? '' : ' off'}`}><Icon name="pill" size={20} /></span><span className="tiny">{t('복약')}</span><span className="v">{meds.length > 1 ? t('{n}번', { n: meds.length }) : med ? fmtTime(med.at) : medNone}</span></button>
        <button type="button" aria-pressed={filter === 'diary'} disabled={!onFilter} onClick={() => onFilter('diary')}><span className={`ic${diaries.length ? '' : ' off'}`}><Icon name="pencil" size={20} /></span><span className="tiny">{t('글 · 대화')}</span><span className="v">{diaries.length ? t('{n}번', { n: diaries.length }) : none}</span></button>
        <button type="button" aria-pressed={filter === 'kw'} disabled={!onFilter} onClick={() => onFilter('kw')}><span className={`ic${kwN ? '' : ' off'}`}><Icon name="tag" size={20} /></span><span className="tiny">{t('키워드')}</span><span className="v">{kwN ? t('{n}개', { n: kwN }) : none}</span></button>
      </div>
    </div>
  );
}

// 복약 필터: 이번 주 먹은 날 / 먹을 날
// 고른 날 약을 먹었으면 약효 흐름 그래프를 이 자리에 바로 그린다 (약효 흐름 화면과 같은 그래프)
function MedWeek({ day }) {
  const s = useStore();
  const today = dayKey();
  const days = weekDays(0, fromKey(day)).filter((d) => dayKey(d) <= today);
  const due = days.filter((d) => isMedDay(s.med, d)).length;
  const took = days.filter((d) => medOn(s, dayKey(d))).length;
  const recs = useMemo(() => recordsOn(s, day), [s.records, day]); // 같은 배열을 넘겨 곡선이 매번 다시 그려지지 않게
  const doses = useMemo(() => recs.filter((r) => r.type === 'med'), [recs]);
  return (
    <>
    {doses.length > 0 && (
      <div className="mt12">
        <Curve key={day} doses={doses} live={day === today} reactions={recs.filter((r) => r.type === 'reaction')} moods={recs.filter((r) => r.type === 'mood')} />
      </div>
    )}
    <div className="card col g8 mt12">
      <span className="rowx between">
        <span className="h3">{t('이번 주')}</span>
        <span className="badge teal">{t('{due}일 중 {n}일 먹었어요', { due: Math.max(due, took), n: took })}</span>
      </span>
      <button className="rowx between small" onClick={() => go('medFlow', { day })}>
        <span>{t('약 먹은 뒤의 하루 · 예상 약효 · 참고용')}</span>
        <span className="link">{t('약효 흐름 보기')}</span>
      </button>
    </div>
    </>
  );
}

function RecordCard({ r, all, onMore }) {
  const head = (kind) => (
    <span className="rowx between g12">
      <span className="kind">{t(kind)}</span>
      <span className="rowx g4">
        <button className="iconbtn" style={{ width: 44, height: 44, margin: -6 }} aria-label={t('더 보기')} onClick={onMore}><Icon name="dots" size={18} color="var(--muted)" /></button>
      </span>
    </span>
  );
  if (r.type === 'med') {
    return (
      <div className="card tl">
        {head('복약')}
        <span className="main">{t('먹었어요')}</span>
        <div className="rowx wrap g8"><span className="tag"><Icon name="pill" size={16} color="var(--teal)" />{medShort(r)}</span></div>
      </div>
    );
  }
  if (r.type === 'skip') {
    return (
      <div className="card tl">
        {head('복약')}
        <span className="main">{t('오늘은 건너뛰었어요')}</span>
        <div className="rowx wrap g8"><span className="tag"><Icon name="pill" size={16} color="var(--muted)" />{medShort(r)}</span>{r.reason && <span className="tag">{t(r.reason)}</span>}</div>
      </div>
    );
  }
  if (r.type === 'reaction') {
    return (
      <div className="card tl">
        {head('반응 체크')}
        <span className="main">{r.effects?.length ? r.effects.map(tr).join(sep()) : t('불편한 점 없음')}</span>
      </div>
    );
  }
  if (r.type === 'mood') {
    const m = moodById(r.mood);
    return (
      <div className="card tl">
        {head(r.text ? '마음 기록' : '기분')}
        <span className="main"><img src={img(m.img)} alt="" width="26" height="26" />{[t(m.short), ...(r.states || []).map(tr)].join(sep())}</span>
        {r.events?.length > 0 && (
          <>
            <span className="tiny" style={{ marginBottom: -6 }}>{t(dayKey(new Date(r.at)) === dayKey() ? '오늘 있었던 일' : '그날 있었던 일')}</span>
            <div className="rowx wrap g8">{r.events.map((x) => <span key={x} className="tag">{t(x)}</span>)}</div>
          </>
        )}
        {r.memo && <span className="small" style={{ color: 'var(--ink2)' }}>“{r.memo}”</span>}
        {r.text && <span style={{ fontWeight: 500, fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{r.text}</span>}
        {r.keywords?.length > 0 && (
          <>
            <span className="tiny" style={{ marginBottom: -6 }}>{t('AI가 글에서 찾은 키워드')}</span>
            <div className="rowx wrap g8">{r.keywords.map((k) => <span key={k} className="tag">{tr(k)}</span>)}</div>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="card tl">
      {head(r.source === 'chat' ? '기록 대화' : '글')}
      <span className="main" style={{ fontWeight: 500, fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{r.text || r.summary}</span>
      {/* 대화에서 남긴 몸 상태 · 있었던 일도 보여 준다 (하루 요약 '키워드 N개'가 세는 것과 같게) */}
      {(r.keywords?.length > 0 || r.states?.length > 0) && (
        <>
          <span className="tiny" style={{ marginBottom: -6 }}>{t(r.source === 'chat' ? '대화에서 찾은 키워드' : 'AI가 글에서 찾은 키워드')}</span>
          <div className="rowx wrap g8">{[...new Set([...(r.keywords || []), ...(r.states || []), ...(r.events || [])])].map((k) => <span key={k} className="tag">{tr(k)}</span>)}</div>
        </>
      )}
    </div>
  );
}

// 기록이 하나도 없는 첫날: 설문 답을 보여주고 지켜보자고 한다
function FirstDay() {
  const s = useStore();
  const items = surveyCheck(s);
  return (
    <div className="col g12 pt16">
      {s.survey.done && (
        <div className="card col g12">
          <span className="col g4">
            <span className="h3">{t('설문에서 이렇게 답했어요')}</span>
            <span className="small">{t('정말 그런지, 일주일 동안 같이 지켜봐요')}</span>
          </span>
          {items.filter((x) => x.answer != null).map((x) => (
            <div key={x.ko} className="rowx between g12">
              <span className="col g4 grow">
                <span className="b" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(x.ko)}</span>
                <span className="tiny">{t('설문에서 “{a}”라고 답했어요', { a: t(FREQ[x.answer].ko) })}</span>
              </span>
              <span className="badge">{t('확인 전')}</span>
            </div>
          ))}
        </div>
      )}
      <span className="col g4 pt8">
        <span className="h3">{t('지금 나 어때요?')}</span>
        <span className="small">{t('일주일에 3번이면 패턴이 보여요. 매일 하지 않아도 돼요.')}</span>
      </span>
      <QuickCards />
    </div>
  );
}

function TodayEmpty() {
  const s = useStore();
  return (
    <div className="col g12 pt16">
      <DaySummary day={dayKey()} recs={[]} />
      <span className="col g4 pt8">
        <span className="h3">{s.records.length ? t('오늘은 아직 기록이 없어요') : t('오늘의 첫 기록을 남겨 보세요')}</span>
        <span className="small">{t('남긴 기록은 여기에 시간순으로 쌓여요. 기분 하나만 골라도 돼요.')}</span>
      </span>
      <QuickCards diary />
    </div>
  );
}

function QuickCards({ diary }) {
  const s = useStore();
  const row = (icon, title, desc, label, run) => (
    <div className="card rowx g12">
      <Icon name={icon} size={24} color="var(--teal)" />
      <span className="col g4 grow"><span className="b">{title}</span><span className="tiny">{desc}</span></span>
      <Btn kind="soft" size="sm" onClick={run}>{label}</Btn>
    </div>
  );
  return (
    <div className="col g8">
      {row('heart', t('지금 기분은 어때요?'), t('기분 하나만 고르면 끝나요'), t('고르기'), () => go('moodFlow'))}
      {row('pill', t('오늘 약'), t('먹으면 시간이 함께 남아요'), s.med ? t('먹었어요') : t('약 등록'), () => (s.med ? takeMed() : go('medEdit')))}
      {diary && row('pencil', t('글로 쓰기'), t('쓰고 싶을 때만 · 말로 남겨도 돼요'), t('남기기'), () => go('diary'))}
    </div>
  );
}


export default { moodFlow: MoodFlow, talk: Talk, diary: Diary, records: Records };
