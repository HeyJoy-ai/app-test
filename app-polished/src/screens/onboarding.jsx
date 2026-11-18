// 시작 · 설문 · 설문 결과. 설문 15단계는 STEPS 데이터 하나로 그린다.
// 약을 안 먹는다고 답하면 복약 시간 단계가 빠지고 전체 단계 수도 같이 줄어든다.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PreviewState, getState, go, initialState, merge, reset, set, toast, useStore } from '../store.js';
import { demoState } from '../demo.js';
import homeScreens from './home.jsx';
import insightsScreens from './insights.jsx';
import { fmtTime, sep, t } from '../i18n.js';
import { ASRS, CONCERNS, FREQ, GENDERS, GOALS, JOBS, answerTips, groupById, mmti } from '../logic.js';
import { Btn, Dialog, Icon, Opt, Screen, Sheet, TimeWheel, TopBar, toggle } from '../ui.jsx';
import { GoogleFlow, PROVIDERS } from './auth.jsx';
import { profile } from '../profiles.js';
import './onboarding.css';

// '요즘 가장 [신경 쓰이는] 게\n무엇인가요?' → 대괄호는 강조, \n은 줄바꿈
export const Rich = ({ text }) => text.split(/(\[[^\]]+\])/).map((p, i) => (p.startsWith('[') ? <span key={i} className="em">{p.slice(1, -1)}</span> : p));

const yesNo = [{ v: 'yes', ko: '네, 받았어요' }, { v: 'no', ko: '아니요' }, { v: 'unsure', ko: '잘 모르겠어요' }];
const STEPS = [
  { id: 'intro', kind: 'intro' }, // 질문 수 · 걸리는 시간 + '부족한 게 아니에요'를 한 화면에 (예전 'why' 화면을 합침)
  { id: 'concern', kind: 'multi', key: 'concern', only: 'unsure', q: '요즘 가장 [신경 쓰이는] 게\n무엇인가요?', sub: '해당하는 것을 모두 골라 주세요. 홈 화면을 여기에 맞춰 드려요.', options: CONCERNS.map((c) => ({ v: c.id, ko: c.ko, icon: c.img })) },
  { id: 'goals', kind: 'multi', key: 'goals', q: '어떤 [도움]을\n받고 싶으세요?', sub: '해당하는 것을 모두 골라 주세요.', options: GOALS.map((g) => ({ v: g, ko: g })) },
  { id: 'diagnosed', kind: 'single', key: 'diagnosed', q: '[ADHD 진단]을\n받은 적이 있나요?', sub: '결과를 해석할 때 참고해요.', options: yesNo },
  { id: 'takingMed', kind: 'single', key: 'takingMed', q: '지금 [ADHD 약]을\n복용하고 계신가요?', sub: '복약 알림을 준비하는 데만 써요.', options: [{ v: true, ko: '네, 복용하고 있어요' }, { v: false, ko: '아니요' }] },
  { id: 'medTime', kind: 'time', key: 'medTime', q: '약은 보통\n[몇 시]에 드세요?', sub: '이 시간에 알려 드릴게요. 나중에 바꿀 수 있어요.', when: (sv) => sv.takingMed !== false },
  { id: 'gender', kind: 'single', key: 'gender', q: '[성별]을 알려 주세요', sub: '결과를 해석할 때 참고해요.', options: GENDERS.map((g) => ({ v: g, ko: g })) },
  // 출신 지역은 유전자 결과 해석에만 쓰여서, 설문이 아니라 키트 등록 화면에서 (선택으로) 묻는다
  { id: 'job', kind: 'job', key: 'job', q: '지금 [어떤 일]을\n하고 계세요?', sub: '가장 가까운 것을 골라 주세요. 없으면 기타에 적어 주세요.' },
  ...ASRS.map((q, i) => ({ id: `asrs${i}`, kind: 'asrs', i, q, sub: '지난 6개월을 떠올려 주세요.' })),
];
const visibleSteps = (sv) => STEPS.filter((x) => !x.when || x.when(sv));
const isQ = (x) => x.kind !== 'intro';
// 질문 수는 늘 전체(13개)로 센다. 답에 따라 빠진 질문은 건너뛴 것으로 치고 진행 칸을 넘긴다 (4/13 → 6/13)
const ALL_QS = STEPS.filter(isQ);
// 실제로 답한 질문 수 (약을 안 먹으면 복약 시간이 빠져 12개). 결과 문장 · 가입 안내 · MMTI 결과가 같이 쓴다
export const surveyAnswerCount = (sv) => visibleSteps(sv).filter(isQ).length;

const answered = (st, sv) => {
  if (st.kind === 'single') return sv[st.key] != null;
  if (st.kind === 'multi') return sv[st.key].length > 0;
  if (st.kind === 'asrs') return sv.asrs[st.i] != null;
  if (st.kind === 'job') return !!sv.job.trim();
  return true; // intro, time
};

// ---------- 시작 ----------
// 디자인 F01-start: 초록 배경 + 실제 홈 · 나의 변화 화면을 예시 데이터로 줄여 기울여 보여 준다.
// 로그인 버튼은 두지 않는다. 로그인은 설문을 마친 뒤 가입 안내에서 한다 (디자인 설명 그대로).
// 작은 폰 두 개는 390×560 한 장의 그림으로 두고, 기기 화면 폭 · 높이에 맞춰 통째로 줄이거나 키운다 (비율 유지)
function useFitHero() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const ro = new ResizeObserver(([e]) => {
      const { width: w, height: h } = e.contentRect;
      el.style.setProperty('--k', Math.min(w / 390, h / 560, 1.15).toFixed(3));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return ref;
}

function Start() {
  const s = useStore();
  // 미리보기에는 체험 종료 배너를 띄우지 않는다 (첫 화면이 '결제' 배너를 광고하지 않게)
  const demo = useMemo(() => ({ ...demoState(s.locale, s.os), plan: null, suggestionsOff: true, sim: { ...initialState().sim } }), [s.locale, s.os]);
  const Home = homeScreens.home;
  const Insights = insightsScreens.insights;
  const fitHero = useFitHero();
  return (
    <div className="scr start">
      <div className="start-head">
        <span className="start-logo">CURATIO</span>
        <h1 className="start-title">{/* 앱이 하는 일 세 단계: 이해 → 기록 → 변화 확인 */}
          {['나를 이해하고,', '기록하고,', '변화를 확인해요'].map((x) => <span key={x}>{t(x)}</span>)}</h1>
      </div>
      <div className="start-hero" aria-hidden="true" inert="" ref={fitHero}>
        <div className="start-art">
          <PreviewState.Provider value={demo}>
            <div className="start-phone left"><div className="start-screen"><Insights params={{}} /></div></div>
            <div className="start-phone right"><div className="start-screen"><Home params={{}} /></div></div>
          </PreviewState.Provider>
        </div>
      </div>
        {/* 설문을 이미 끝냈다면(가입은 아직) 15단계를 다시 넘기지 않고 결과로 바로 간다 */}
      <div className="start-cta">
        <button type="button" className="btn" style={{ background: '#fff', color: 'var(--teal)' }} onClick={() => (s.survey.done && !s.account ? go('surveyResult') : go('survey', { step: 'intro' }))}>{t('시작하기')}</button>
        {/* 이미 가입한 사람은 설문을 건너뛰고 로그인으로 */}
        <button type="button" className="start-login" onClick={() => go('login')}>{t('이미 계정이 있어요 · 로그인')}</button>
      </div>
    </div>
  );
}
Start.statusBar = { bg: '#0B7F70', fg: '#fff' };
Start.label = '시작 화면';

// ---------- 설문 한 단계 ----------
function Survey({ params }) {
  const s = useStore();
  const sv = s.survey;
  const steps = visibleSteps(sv);
  const idx = Math.max(0, steps.findIndex((x) => x.id === params.step));
  const st = steps[idx];
  const questions = ALL_QS;
  const qn = questions.indexOf(st) + 1;
  const ok = answered(st, sv);
  const set = (v) => merge('survey', { [st.key]: v });
  // 고르기만 하고 넘어가지 않는다. 모든 질문은 '계속' 버튼으로 다음으로
  const next = () => {
    // 답을 바꿔 단계 목록이 달라졌을 수 있으니 지금 상태로 다시 계산
    const now = visibleSteps(getState().survey);
    const n = now[now.findIndex((x) => x.id === st.id) + 1];
    if (n) return go('survey', { step: n.id });
    merge('survey', { done: true, doneAt: new Date().toISOString() });
    go('surveyResult');
  };

  if (st.kind === 'intro') {
    return (
      <Screen header={<TopBar noBack={s.nav.length < 2} title="" />} footer={<Btn onClick={next}>{t('첫 질문 보기')}</Btn>}>
        <div className="col center" style={{ minHeight: '100%', justifyContent: 'center', alignItems: 'center', paddingBottom: 40 }}>
          <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--teal)', marginBottom: 24 }}>CURATIO</span>
          <h1 className="h1 qtitle" style={{ paddingTop: 0, fontSize: 28, lineHeight: '38px', letterSpacing: '-0.03em' }}>
            <Rich text={t('시작하기 전에\n[질문 {n}개]에 답해 주세요', { n: questions.length })} />
          </h1>
          <p className="sub" style={{ whiteSpace: 'pre-line', marginTop: 16, fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>
            {t('약 2분이면 끝나요. 하나씩 눌러 답하면 돼요.\n가입은 결과를 본 다음에 해도 돼요.')}
          </p>
          <p className="sub" style={{ whiteSpace: 'pre-line', marginTop: 14, fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{t('부족한 게 아니라 다르게 작동할 뿐이에요.\n맞고 틀린 답은 없어요.')}</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      header={<TopBar progress={qn / questions.length} step={`${qn} / ${questions.length}`} />}
      footer={<Btn disabled={!ok} onClick={next}>{t('계속')}</Btn>}
    >
      <h1 className={`h1 qtitle${st.kind === 'asrs' ? ' long' : ''}`}><Rich text={t(st.q)} /></h1>
      <p className="sub center" style={{ padding: '12px 8px 0' }}>{t(st.sub)}</p>
      <div className="col g12" style={{ paddingTop: 28, paddingBottom: 24 }}>
        {st.kind === 'single' && st.options.map((o) => <Opt key={String(o.v)} on={sv[st.key] === o.v} icon={o.icon} onClick={() => set(o.v)}>{t(o.ko)}</Opt>)}
        {/* only: '잘 모르겠어요'처럼 다른 답과 같이 고를 수 없는 답. 고르면 나머지를 비우고, 다른 답을 고르면 이것을 뺀다 */}
        {st.kind === 'multi' && st.options.map((o) => <Opt key={o.v} multi on={sv[st.key].includes(o.v)} icon={o.icon}
          onClick={() => set(o.v === st.only ? toggle(sv[st.key].includes(o.v) ? [o.v] : [], o.v) : toggle(sv[st.key].filter((x) => x !== st.only), o.v))}>{t(o.ko)}</Opt>)}
        {st.kind === 'asrs' && FREQ.map((o) => (
          <Opt key={o.v} icon={o.img} on={sv.asrs[st.i] === o.v} onClick={() => merge('survey', (x) => ({ asrs: x.asrs.map((a, j) => (j === st.i ? o.v : a)) }))}>{t(o.ko)}</Opt>
        ))}
        {st.kind === 'time' && <TimeWheel value={sv.medTime} onChange={set} />}
        {st.kind === 'job' && <JobPick value={sv.job} onChange={set} onEnter={() => ok && next()} />}
      </div>
    </Screen>
  );
}
Survey.label = '설문 (단계별)';


// 직업: 목록에서 고르고, 없으면 '기타'를 눌러 직접 적는다. 직접 쓴 값은 그대로 저장한다.
function JobPick({ value, onChange, onEnter }) {
  const other = value === '기타' || (!!value && !JOBS.includes(value));
  return (
    <>
      {JOBS.map((j) => <Opt key={j} on={j === '기타' ? other : value === j} onClick={() => onChange(j)}>{t(j)}</Opt>)}
      {other && (
        <input className="input rise" autoFocus maxLength={30} value={value === '기타' ? '' : value} placeholder={t('예: 디자이너, 대학원생')} aria-label={t('하는 일')}
          onChange={(e) => onChange(e.target.value.trim() ? e.target.value : '기타')} onKeyDown={(e) => e.key === 'Enter' && onEnter()} />
      )}
    </>
  );
}

// 설문에서 '때때로' 이상으로 답한 어려움과 해 볼 만한 방법. 설문 결과 미리보기와 MMTI 결과에서 같이 쓴다.
export function AnswerTips({ asrs, limit }) {
  const all = answerTips(asrs);
  const tips = limit ? all.slice(0, limit) : all;
  return (
    <div className="card col g16" style={{ textAlign: 'left' }}>
      <span className="col g4">
        <span className="b">{t('내 답변에서 보인 점')}</span>
        <span className="small">{t('자주 겪는다고 답한 것부터 보여 드려요')}</span>
      </span>
      {!tips.length && <span className="small">{t('자주 겪는다고 답한 어려움은 없었어요. 기록을 남기면 실제 패턴을 찾아 드려요.')}</span>}
      {tips.map((x) => (
        <div key={x.i} className="col g8">
          <span className="rowx g8"><span className="badge teal">{t(FREQ[x.v].ko)}</span><span className="b" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(x.issue)}</span></span>
          <span className="rowx g8 small" style={{ alignItems: 'flex-start', color: 'var(--ink2)' }}><Icon name="bulb" size={18} color="var(--teal)" style={{ marginTop: 1 }} />{t(x.tip)}</span>
        </div>
      ))}
      {limit && all.length > limit && <span className="tiny">{t('나머지 {n}개는 전체 결과에서 볼 수 있어요', { n: all.length - limit })}</span>}
    </div>
  );
}

// ---------- 설문 결과 ----------
const CONCERN_SHORT = { focus: '집중', procrastinate: '미루기', forget: '깜빡함', emotion: '감정 기복', sleep: '불규칙한 잠' };

function SurveyResult() {
  const s = useStore();
  const sv = s.survey;
  const r = mmti(sv.asrs, sv.concern);
  const g = groupById(r.group);
  const [join, setJoin] = useState(false);
  const [restart, setRestart] = useState(false);
  const [flow, setFlow] = useState(null); // 누른 가입 수단 (로그인 화면과 같은 목록 · Apple 은 iOS 에서만)
  const logins = profile(s.locale).logins.filter((id) => id !== 'apple' || s.os === 'ios');
  const takes = sv.takingMed !== false;
  const qCount = surveyAnswerCount(sv);
  const concerns = sv.concern.map((c) => CONCERN_SHORT[c]).filter(Boolean).map((c) => t(c));
  const rows = [
    { t: '세부 분석', d: t('작동 유형을 더 자세히 풀어 드려요') },
    { t: '나에게 맞는 기록 방법', d: concerns.length ? t("'{c}' 고민에 맞춘 홈 화면", { c: concerns.join(sep()) }) : t('나에게 맞춘 홈 화면') },
    takes && { t: '복약 알림', d: t('{time}에 알려 드려요', { time: fmtTime(sv.medTime) }) },
  ].filter(Boolean);

  return (
    <Screen
      header={<TopBar title="" />}
      footer={<Btn onClick={() => (s.account ? go('mmtiResult') : setJoin(true))}>{t(s.account ? '전체 결과 보기' : '가입하고 전체 결과 보기')}</Btn>}
      overlay={<>
        {join && (
          <Sheet onClose={() => setJoin(false)} label={t('가입 안내')}>
            <div className="col g8">
              <h2 className="h2" style={{ whiteSpace: 'pre-line' }}><Rich text={t('방금 답한 내용,\n[그대로 이어서] 시작해요')} /></h2>
              <span className="sub">{t('가입하면 아래 내용이 계정에 저장돼요.')}</span>
              <div className="col g8 mt12">
                {[t('설문 답변 {n}개와 작동 유형', { n: qCount }), takes && t('복약 알림 시간 ({time})', { time: fmtTime(sv.medTime) }), t('고민에 맞춘 홈 화면')].filter(Boolean).map((x) => (
                  <span key={x} className="rowx g8" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}><Icon name="check" size={18} color="var(--teal)" />{x}</span>
                ))}
              </div>
              <span className="small mt12">{t('가입하지 않으면 답변이 저장되지 않아요.')}</span>
              <div className="col g8 mt16">
                {logins.map((id) => {
                  const P = PROVIDERS[id];
                  return <button key={id} type="button" className={`sso ${P.cls}`} onClick={() => { setJoin(false); set({ joinNext: 'mmtiResult' }); setFlow(id); }}><P.Mark size={20} />{t(P.label)}</button>;
                })}
                <Btn kind="secondary" size="md" onClick={() => { setJoin(false); set({ joinNext: 'mmtiResult' }); go('signupInfo'); }}>{t('아이디로 가입하기')}</Btn>
                {/* 닫기가 먼저 눈에 띄게, 답을 지우는 '처음으로'는 회색 · 한 번 더 묻기 */}
                <Btn kind="soft" onClick={() => setJoin(false)}>{t('닫기')}</Btn>
                <button type="button" className="small" style={{ alignSelf: 'center', padding: 8 }} onClick={() => setRestart(true)}>{t('처음으로')}</button>
              </div>
            </div>
          </Sheet>
        )}
        {restart && <Dialog title={t('처음으로 돌아갈까요?')} desc={t('답한 내용이 사라져요.')} onClose={() => setRestart(false)}
          actions={[{ label: t('취소'), kind: 'secondary', run: () => setRestart(false) }, { label: t('처음으로'), run: () => reset('start') }]} />}
        {flow && <GoogleFlow provider={flow} onClose={() => setFlow(null)} onError={() => toast(t('{p} 로그인에 실패했어요. 다시 시도해 주세요.', { p: t(PROVIDERS[flow].name) }))} />}
      </>}
    >
      <div className="col pb24">
        <span className="sub center" style={{ paddingTop: 12 }}>{t('답변을 정리했어요')}</span>
        <h1 className="h1 center" style={{ marginTop: 8, whiteSpace: 'pre-line' }}>
          <Rich text={t('가장 가까운 작동 유형은\n[{g}]이에요', { g: t(g.ko) })} />
        </h1>
        <p className="sub center" style={{ padding: '12px 4px 0' }}>{t(g.desc)}</p>
        <div className="mt24"><AnswerTips asrs={sv.asrs} limit={2} /></div>
        <span className="b" style={{ fontSize: 14, padding: '28px 0 10px', lineHeight: '21px', letterSpacing: '-0.01em' }}>{t(s.account ? '이어서 볼 수 있어요' : '가입하면 이어서 볼 수 있어요')}</span>
        <div className="card flat" style={{ padding: 0 }}>
          {rows.map((x) => (
            <div key={x.t} className="lockrow">
              <span className="grow col g4"><span className="b" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(x.t)}</span><span className="small">{x.d}</span></span>
              {!s.account && <Icon name="lock" size={16} color="var(--teal)" />}{/* 줄마다 '가입 후 열려요'를 되풀이하지 않는다. 제목이 이미 말해 준다 */}
            </div>
          ))}
        </div>
        <span className="small center" style={{ paddingTop: 14 }}>{t('작동 유형은 진단이 아니에요. 답 {n}개 중 6개 문항으로 본 성향이에요.', { n: qCount })}</span>
      </div>
    </Screen>
  );
}
SurveyResult.label = '설문 결과 미리보기';

export default { start: Start, survey: Survey, surveyResult: SurveyResult };
