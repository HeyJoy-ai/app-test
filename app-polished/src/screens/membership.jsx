// 멤버십 탭 · 플랜 · 키트 등록 · 분석 진행 · MMTI 결과 · 세부 분석 · 작동 유형
import { useEffect, useRef, useState } from 'react';
import { back, go, merge, replace, reset, set, toast, useStore } from '../store.js';
import { fmtMD, fmtMDY, sep, t } from '../i18n.js';
import { ASRS, BACKGROUNDS, FREQ, GROUPS, addDays, asrsPositive, dayKey, diffDays, groupById, kwSet, mmti } from '../logic.js';
import { profile } from '../profiles.js';
import { AppHeader, Btn, Dialog, Field, Icon, Row, Screen, Sheet, Spinner, SwitchRow, TopBar } from '../ui.jsx';
import { AnswerTips, surveyAnswerCount } from './onboarding.jsx';
import { TermRow, TermSheet } from './auth.jsx';
import { GENE_REPORT, HIGH, LEVELS, geneEvidence, geneHigh, geneHighSymptoms, genePdf } from '../gene.js';
import './insights.css';
import './ai.css';

export const PLANS = [
  { id: '1w', ko: '1주', desc: '1주 동안 써 보며 첫 패턴 보기', days: 7 },
  { id: '2w', ko: '2주', desc: '2주 기록으로 패턴 살펴보기', days: 14 },
  { id: '4w', ko: '4주', desc: '4주 기록으로 반복되는 패턴 보기', days: 28 },
  { id: '3m', ko: '3개월', desc: '3개월 기록으로 변화 흐름 보기', days: 90 },
  { id: '1y', ko: '1년', desc: '1년 기록으로 시기별 흐름 보기', days: 365, kit: true },
];
export const planById = (id) => PLANS.find((p) => p.id === id);
// 문장 안에 넣을 플랜 이름. 영어는 버튼 · 목록엔 '3-Month Plan', 문장엔 '3-month plan' (planLc)
const pv = (p) => ({ plan: t(p.ko), planLc: t(p.ko).toLowerCase() });
// 월 환산 가격: 가격 ÷ 개월 수 (3개월 ÷ 3, 1년 ÷ 12). 4주 이하 플랜은 보여 주지 않는다 (30일로 늘려 계산하면 원래 값보다 비싸 보여서)
// '₩45,900' → '₩15,300' · '$169.00' → '$14.08' · '¥5,800' → '¥1,930'
const MONTHS = { '3m': 3, '1y': 12 };
export function perMonth(price, planId) {
  const months = MONTHS[planId];
  const n = parseFloat(String(price).replace(/[^\d.]/g, ''));
  if (!months || !n) return null;
  const sym = String(price).match(/^[^\d]*/)[0];
  const v = n / months;
  return sym === '$' ? `$${v.toFixed(2)}` : `${sym}${(Math.round(v / (sym === '₩' ? 100 : 10)) * (sym === '₩' ? 100 : 10)).toLocaleString()}`;
}
// 플랜이 끝나는 날 (시작일 포함 days 일째)
export const planEnd = (s) => addDays(new Date(s.plan.startedAt), planById(s.plan.id).days - 1);
// 키트 번호가 'KIT-5757-' / '2345' 로 끊기지 않게 (줄바꿈 없는 하이픈)
const nb = (code) => String(code).replace(/-/g, '\u2011');
// 플랜 기간 안인가. 끝난 플랜은 '이용 중'으로 보지 않고 다시 시작할 수 있다.
export const planActive = (s, now = new Date()) => !!s.plan && diffDays(now, new Date(s.plan.startedAt)) + 1 <= planById(s.plan.id).days;
// 무료 범위: 기록은 늘 무료로 남기고, 최근 30일은 무료로 본다. 30일이 지난 기록 · 전체 기간 패턴은 플랜(체험 포함)이 있을 때만 본다.
export const FREE_DAYS = 30;
// 무료 체험을 이미 썼나 (계정당 한 번). 예전 상태처럼 trialUsed 가 없어도 1주 플랜 기록이 있으면 쓴 것
export const trialDone = (s) => !!s.trialUsed || s.plan?.id === '1w';
const PRO_PERKS = ['30일이 지난 기록도 언제든 다시 봐요', '전체 기간에 걸친 내 흐름을 한눈에 봐요', '기록은 플랜이 없어도 계속 남아요'];
export const fullHistory = (s) => planActive(s);
export const isOldDay = (k) => k < dayKey(addDays(new Date(), -(FREE_DAYS - 1)));
export const TRIAL_AFTER = '끝나도 기록은 계속 남기고, 최근 30일은 그대로 볼 수 있어요';
// 30일이 지난 기록을 열었을 때 (기록 탭 · 나의 변화 전체 기간)
export function HistoryLock({ title, onRecent }) {
  return (
    <div className="icard" style={{ alignItems: 'center', textAlign: 'center' }}>
      <span className="pro">PRO</span>
      <span className="ttl">{title}</span>
      <span className="small">{t('기록은 그대로 남아 있어요. 최근 30일은 무료로 보고, 그보다 지난 기록은 플랜이 있으면 다시 볼 수 있어요.')}</span>
      <div className="rowx g8" style={{ width: '100%' }}>
        {onRecent && <Btn kind="secondary" onClick={onRecent}>{t('최근 30일 보기')}</Btn>}
        <Btn onClick={() => go('plans')}>{t('플랜 보기')}</Btn>
      </div>
    </div>
  );
}
// 오늘이 1주 무료 체험 마지막 날인가 (홈에 한 줄 안내)
export const trialLastDay = (s, now = new Date()) => s.plan?.id === '1w' && diffDays(now, new Date(s.plan.startedAt)) + 1 === planById('1w').days;

// 유전자 분석 진행 단계: 0 보내는 중, 1 검체 도착(+2일), 2 분석 중(+3일), 3 리포트 생성(+12일), 4 도착(+14일)
// ponytail: 실제 검사 기관 연동 전까지 등록일 기준으로 날짜를 계산한다
export function geneStatus(s, now = new Date()) {
  if (s.geneUploaded) return { step: 4, done: true };
  if (!s.kit) return null;
  const reg = new Date(s.kit.registeredAt);
  const d = diffDays(now, reg);
  const step = d >= 14 ? 4 : d >= 12 ? 3 : d >= 3 ? 2 : d >= 2 ? 1 : 0;
  return { step, done: step === 4, arriveAt: addDays(reg, 2), doneAt: addDays(reg, 14) };
}
// 작동 유형 색 (app.css 의 보조 색)
const GROUP_COLORS = ['#0B7F70', '#2E66C0', '#F2C34B', '#E98C8C', '#7C5CFC', '#5DB8A6'];
const STEP_LABEL = ['검체 보내는 중', '검체 도착', '분석 중', '리포트 생성 중', '결과 도착'];


// 등록된 키트가 자녀 검사인가. 자녀 결과는 부모(사용자) 기록 · MMTI · 진료 리포트와 연결하지 않고 따로 보여 준다.
export const isChildKit = (s) => s.kit?.for === 'child';
export const childName = (s) => s.kit?.child || t('우리 아이');
// 유전자 결과로 가기: 처음 한 번은 읽는 법 안내(geneIntro), 그다음부터는 바로 결과
export const openGene = (s) => (!s.geneSeen ? go('geneIntro') : isChildKit(s) ? go('childGene') : go('mmtiDetail', { tab: 'gene' }));

// 멤버십 탭과 검사 이력이 같이 쓰는 현황 목록
function StatusList({ planCta = true }) {
  const s = useStore();
  const plan = s.plan && planById(s.plan.id);
  const g = geneStatus(s);
  const used = plan ? diffDays(new Date(), new Date(s.plan.startedAt)) + 1 : 0;
  const active = planActive(s);
  const kws = plan ? kwSet(s.records.filter((r) => new Date(r.at) >= new Date(s.plan.startedAt))).size : 0; // 기록 탭 하루 요약과 같은 '키워드' 정의
  const pos = asrsPositive(s.survey.asrs);
  // 설문을 끝낸 날. 이전 데이터처럼 기록이 없으면 가입일로 대신한다
  const surveyAt = s.survey.doneAt || s.account?.joinedAt;
  const surveyDate = surveyAt ? fmtMD(new Date(surveyAt)) : '';
  const left = plan ? plan.days - used : 0; // 남은 날 (0 = 오늘이 마지막 날)
  const trialEnding = active && plan.id === '1w' && left <= 1;
  const kitValue = s.kit ? `${isChildKit(s) ? `${childName(s)}${sep()}` : ''}${nb(s.kit.barcode)}${sep()}${t(STEP_LABEL[g.step])}` : s.kitGuide?.method ? t(s.kitGuide.method === 'clinic' ? '병원 목록 받음' : '주문 사이트 안내 받음') : t('등록 전');
  return (
    <div className="col g8">
      {plan && (
        <div className="hero">
          <span className="rowx g8"><span className="pro" style={{ background: '#fff', color: 'var(--teal)' }}>PRO</span><span className="tiny muted">{plan.id === '1w' ? (active ? t('무료 체험 중') : t('무료 체험이 끝났어요')) : active ? t('{plan} 플랜 이용 중', pv(plan)) : t('{plan} 플랜 종료', pv(plan))}</span></span>
          <span className="h2">{t('나를 알아 가는 시간')}</span>
          <span className="small muted">
            {!active ? t('플랜이 끝났어요 · 기록은 계속 남길 수 있어요') : t('플랜 {n}일째 · 키워드 {k}개 쌓임', { n: used, k: kws })}
          </span>
          {active && !trialEnding && <span className="small muted">{t('{date}에 끝나요', { date: fmtMDY(planEnd(s)) })}</span>}
          {trialEnding && <span className="small" style={{ color: '#fff' }}>{t(left ? '내일 무료 체험이 끝나요' : '오늘 무료 체험이 끝나요')}{sep()}{t(TRIAL_AFTER)}</span>}
        </div>
      )}
      <div className="card col" style={{ padding: 0 }}>
        <span className="lgroup">{t('검사 현황')}</span>
        {plan && <Row icon="chart" label={t('플랜 이용')} value={active ? t('{n}일째', { n: used }) : t('끝남')} onClick={() => reset('insights')} />}
        <Row icon="clipboard" label={t('사전 설문')} sub={s.survey.done ? t('기준 이상인 영역') : undefined} value={s.survey.done ? `${surveyDate}${sep()}${t('{n}/6', { n: pos })}` : t('결과 없음')} onClick={() => go('mmtiResult')} />
        <Row icon="kit" label={t('정밀 검사 키트')} value={kitValue} onClick={() => go(s.kit ? 'reportProgress' : 'kitGet')} />
        <Row icon="file" label={t('분석 리포트')} value={!g ? t('키트 등록 후') : g.done ? (isChildKit(s) ? t('{name} · 결과 도착', { name: childName(s) }) : t('결과 도착')) : t('{s} · 결과 예정 {d}', { s: t(STEP_LABEL[g.step]), d: fmtMD(g.doneAt) })} onClick={() => (g?.done ? openGene(s) : go('reportProgress'))} />
      </div>
      <div className="col g8 mt8">
        {planCta && <Btn kind={trialEnding || (plan && !active) ? 'primary' : 'secondary'} onClick={() => go('plans')}>{trialEnding ? t('플랜 이어 가기') : plan && !active ? t('플랜 고르기') : plan ? t('플랜 바꾸기') : t('PRO 멤버십 혜택 보기')}</Btn>}
        <Btn kind="ghost" onClick={() => go('mmtiGroups')}><Icon name="grid" size={18} />{t('MMTI 6개 작동 유형 둘러보기')}</Btn>
      </div>
    </div>
  );
}

function Membership() {
  const s = useStore();
  return (
    <Screen soft pad={16} tab="membership" header={<div style={{ background: '#fff' }}><AppHeader title={t('멤버십')} /></div>}>
      <div className="col g12 pt16 pb24">
        {!s.plan && (
          <div className="hero">
            <span className="pro" style={{ background: '#fff', color: 'var(--teal)', alignSelf: 'flex-start' }}>PRO</span>
            <span className="h2">{t('나를 알아 가는 시간')}</span>
            <span className="small muted">{t('오래 기록할수록 내가 또렷이 보여요')}</span>
            <div className="col g6 mt8">
              {PRO_PERKS.map((x) => (
                <span key={x} className="rowx g8 small" style={{ color: '#fff' }}><Icon name="check" size={16} />{t(x)}</span>
              ))}
            </div>
            <button className="btn btn-md mt12" style={{ background: '#fff', color: 'var(--teal-ink)' }} onClick={() => go('plans')}>{t('1주 무료로 시작하기')}</button>
            <span className="tiny center" style={{ color: 'rgba(255,255,255,.85)' }}>{t('카드 등록 없음 · 자동 결제 없음')}</span>
          </div>
        )}
        <StatusList planCta={!!s.plan} />
      </div>
    </Screen>
  );
}
Membership.label = '멤버십';

function TestHistory() {
  return (
    <Screen soft pad={16} header={<div style={{ background: '#fff' }}><TopBar title={t('검사 이력')} /></div>}>
      <div className="pt16 pb24"><StatusList /></div>
    </Screen>
  );
}
TestHistory.label = '검사 이력';

function Plans() {
  const s = useStore();
  const prices = profile(s.locale).planPrices;
  const kitInPlan = !!profile(s.locale).kitInPlan; // 플랜에 키트가 들어가는 나라 (지금은 한국만)
  // 체험 중이면 이어 갈 플랜(2주)을 먼저 골라 둔다. 지금 쓰는 1주를 고르면 버튼이 '지금 이용 중이에요'가 돼서 막힌 것처럼 보인다
  const [pick, setPick] = useState(trialDone(s) && (s.plan?.id || '1w') === '1w' ? '2w' : s.plan?.id || '1w');
  const p = planById(pick);
  const active = planActive(s);
  const isCurrent = (id) => active && s.plan?.id === id;
  const [ask, setAsk] = useState(false);
  const [term, setTerm] = useState(null);
  const ends = fmtMDY(addDays(new Date(), p.days - 1));
  const trialLeft = active && s.plan.id === '1w' ? planById('1w').days - (diffDays(new Date(), new Date(s.plan.startedAt)) + 1) : null; // 0 = 오늘 끝남
  const cur = active && planById(s.plan.id);
  const curDay = cur ? diffDays(new Date(), new Date(s.plan.startedAt)) + 1 : 0;
  const tryStart = () => {
    if (isCurrent(pick)) return back();
    setAsk(true); // 무료 체험도 확인을 한 번 받는다 (언제 끝나는지, 결제가 되는지 먼저 알려 준다)
  };
  const start = () => {
    setAsk(false);
    set((x) => ({ plan: { id: pick, startedAt: new Date().toISOString() }, trialUsed: x.trialUsed || pick === '1w' }));
    // 멤버십 카드가 새 플랜을 바로 보여 주니 토스트는 짧게 (카드 배지를 오래 가리지 않게)
    toast(pick === '1w' ? t('1주 무료 체험을 시작했어요') : t('{plan} 플랜을 시작했어요', pv(p)), undefined, 1500);
    reset('membership');
    if (p.kit && profile(s.locale).kitInPlan && !s.kit) go('kitGet'); // 키트 포함 플랜이면 키트 받는 방법으로 이어 준다
  };
  return (
    <Screen
      header={<TopBar title={t('PRO 멤버십')} />}
      footer={
        <div className="rowx g8">
          {!s.kit && <Btn kind="secondary" onClick={() => go('kitRegister')}>{t('키트가 있어요')}</Btn>}
          <Btn onClick={tryStart}>{isCurrent(pick) ? t('지금 이용 중이에요') : pick === '1w' ? t('1주 무료로 시작하기') : t('{plan} 시작하기', pv(p))}</Btn>
        </div>
      }
      overlay={<>
        {ask && (
          <Dialog title={pick === '1w' ? t('1주 무료 체험을 시작할까요?') : t('{plan} 플랜을 시작할까요?', pv(p))}
            desc={[
              pick === '1w' ? t('카드 등록 없이 시작해요. {date}에 끝나고, 자동으로 결제되지 않아요.', { date: ends }) : t('{price} · 한 번 결제 · {date}까지 · 자동 갱신 없음', { price: prices[PLANS.indexOf(p)], date: ends }),
              // 남은 기간이 말없이 사라지지 않게 남은 날을 먼저 말한다 (오늘이 마지막 날이면 '오늘 끝나요')
              cur && cur.id !== '1w' ? (cur.days - curDay > 0 ? t('지금 {plan} 플랜이 {n}일 남아 있어요. 새 플랜을 시작하면 남은 기간은 끝나요.', { ...pv(cur), n: cur.days - curDay, newLc: pv(p).planLc }) : t('지금 {plan} 플랜은 오늘 끝나요.', pv(cur))) : null,
            ].filter(Boolean).join('\n')}
            onClose={() => setAsk(false)}
            actions={[{ label: t('취소'), kind: 'secondary', run: () => setAsk(false) }, { label: pick === '1w' ? t('무료 체험 시작') : t('플랜 시작하기'), run: start }]} />
        )}
        {term && <TermSheet k={term} onClose={() => setTerm(null)} />}
      </>}
    >
      <div className="col g16 pt16 pb24">
        {/* 목업 F06-pro: PRO 배지 + 제목 + 혜택 세 줄 */}
        <div className="col g8">
          <span className="pro" style={{ alignSelf: 'flex-start' }}>PRO</span>
          <span className="h2">{t('나를 알아 가는 시간')}</span>
          <span className="sub">{t('오래 기록할수록 내가 또렷이 보여요')}</span>
          <div className="col g6 mt8">
            {PRO_PERKS.map((x) => (
              <span key={x} className="rowx g8 small" style={{ color: 'var(--ink2)' }}><Icon name="check" size={16} color="var(--teal)" />{t(x)}</span>
            ))}
          </div>
        </div>
        <div className="col g8" role="radiogroup" aria-label={t('플랜')}>
          {PLANS.map((x, i) => (
            <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} className="opt" onClick={() => setPick(x.id)} disabled={x.id === '1w' && trialDone(s) && !isCurrent('1w')} style={{ alignItems: 'flex-start', ...(x.id === '1w' && trialDone(s) && !isCurrent('1w') ? { opacity: 0.5 } : {}) }}>
              <span className="col g4 grow">
                <span className="rowx g8"><b style={{ fontSize: 18, lineHeight: '26px', letterSpacing: '-0.02em' }}>{t(x.ko)}</b>{x.kit && kitInPlan && <span className="badge teal">{t('키트 포함')}</span>}{isCurrent(x.id) && <span className="badge solid">{t(x.id === '1w' && trialLeft === 0 ? '오늘 끝나요' : x.id === '1w' && trialLeft === 1 ? '내일 끝나요' : '이용 중')}</span>}</span>
                <span className="small">{x.id === '1w' && trialDone(s) && !isCurrent('1w') ? t('무료 체험은 계정당 한 번이에요') : t(x.desc)}</span>
                {x.id === '1w' && trialLeft != null && trialLeft <= 1 && <span className="small" style={{ color: 'var(--teal-ink)' }}>{t(TRIAL_AFTER)}</span>}
              </span>
              <span className="col" style={{ alignItems: 'flex-end' }}>
                <b style={{ fontSize: 16, whiteSpace: 'nowrap', lineHeight: '24px', letterSpacing: '-0.02em' }}>{prices[i]}</b>
                {/* 월 환산 · 한 번 결제 · 키트 포함가를 짧은 두 줄로 (한 줄이면 플랜 이름 칸을 좁혀 줄바꿈시킨다) */}
                {perMonth(prices[i], x.id) && <span className="tiny" style={{ whiteSpace: 'nowrap' }}>{t('월 약 {p}', { p: perMonth(prices[i], x.id) })}</span>}
                {perMonth(prices[i], x.id) && <span className="tiny" style={{ whiteSpace: 'nowrap' }}>{t('한 번 결제')}{x.kit && kitInPlan ? `${sep()}${t('키트 포함가')}` : ''}</span>}
              </span>
            </button>
          ))}
        </div>
        {p.kit && kitInPlan && <span className="small">{s.kit ? t('포함 키트는 이미 사용했어요 ({code})', { code: nb(s.kit.barcode) }) : t('키트 1개 포함 · 본인 또는 자녀 검사에 한 번 쓸 수 있어요')}</span>}
        {p.kit && kitInPlan && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => go('kitGet')}>{s.kit ? t('다른 키트 받는 방법') : t('키트는 어떻게 받나요?')}</button>}
        <span className="small">{t('플랜 없이도 기록은 계속 남기고 최근 30일은 볼 수 있어요. 플랜이 있으면 30일이 지난 기록과 전체 기간 패턴까지 봐요.')}</span>
        <span className="small">{t('모든 플랜은 한 번 결제예요. 자동으로 갱신되지 않고, 끝나면 다시 고르면 돼요. 기록은 플랜이 끝나도 계속 남길 수 있어요.')}</span>
        <div className="rowx wrap g12 tiny">
          <button type="button" className="link tiny" onClick={() => setTerm('terms')}>{t('이용약관')}</button>
          <button type="button" className="link tiny" onClick={() => setTerm('privacy')}>{t('개인정보 처리방침')}</button>
          <button type="button" className="link tiny" onClick={() => setTerm('refund')}>{t('결제 · 환불')}</button>
          <button type="button" className="link tiny" onClick={() => toast(planActive(s) ? t('지금 플랜이 이 계정에 적용돼 있어요.') : t('이 계정에 저장된 구매 내역이 없어요. 다른 계정으로 샀다면 그 계정으로 로그인해 주세요.'), undefined, 4000)}>{t('구매 복원')}</button>
        </div>
      </div>
    </Screen>
  );
}
Plans.label = '플랜 고르기';

const USED_BARCODES = ['KIT-0000-0000', 'KIT-5757-2345'];
const fmtBarcode = (v) => { const d = v.replace(/\D/g, '').slice(0, 8); return d ? `KIT-${d.slice(0, 4)}${d.length > 4 ? `-${d.slice(4)}` : ''}` : ''; };

function KitRegister() {
  const s = useStore();
  const [code, setCode] = useState('');
  const [err, setErr] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [who, setWho] = useState(profile(s.locale).kitBuy.includes('clinic') ? s.kitFor || 'me' : 'me');
  const [child, setChild] = useState(''); // 새 키트는 다른 아이일 수 있어서 이름을 비워 둔다
  // 유전 정보 동의는 가입 때 선택이라, 아직 안 했으면 여기서 받는다. 출신 지역도 결과 해석에만 쓰므로 여기서 (선택)
  const needConsent = !s.consents.sensitive;
  const [agree, setAgree] = useState(false);
  const [term, setTerm] = useState(null);
  const [bg, setBg] = useState(s.survey.background || '답하지 않을래요'); // '고르지 않음'과 '답하지 않을래요'가 겹쳐서 하나로
  const valid = /^KIT-\d{4}-\d{4}$/.test(code);
  const register = () => {
    if (needConsent) merge('consents', { sensitive: true });
    if (who === 'me' && bg) merge('survey', { background: bg });
    set({ kit: { barcode: code, registeredAt: new Date().toISOString(), for: who, ...(who === 'child' && child.trim() ? { child: child.trim() } : {}) }, kitFor: who, geneUploaded: false, geneSeen: false });
    toast(t('키트를 등록했어요'));
    replace('reportProgress');
  };
  const submit = () => {
    if (!valid) return setErr(t('KIT-0000-0000 형식으로 입력해 주세요'));
    if (needConsent && !agree) return setErr(t('유전 정보 처리에 동의해야 결과를 받을 수 있어요'));
    if (USED_BARCODES.includes(code) || s.kit?.barcode === code) return setErr(t('이미 등록된 바코드예요. 번호를 다시 확인해 주세요.'));
    // 이미 키트가 있으면 바꾸기 전에 묻는다. 바꾸면 이전 키트의 진행 상황과 결과가 새 키트 기준으로 바뀐다.
    if (s.kit) return setConfirm(true);
    register();
  };
  return (
    <Screen header={<TopBar title={t('키트 등록')} />} footer={<Btn disabled={!code} onClick={submit}>{t('등록하기')}</Btn>}
      overlay={confirm && (
        <Dialog title={t('등록된 키트를 바꿀까요?')} desc={isChildKit(s) ? t('지금 키트는 {name}의 검사예요. 바꾸면 {name}의 결과를 앱에서 더 볼 수 없어요. 먼저 원본 PDF를 저장해 두세요.', { name: childName(s) }) : t('지금 키트({old})의 분석 진행과 받은 결과가 새 키트 기준으로 바뀌어요.', { old: s.kit?.barcode })} onClose={() => setConfirm(false)}
          actions={[{ label: t('취소'), kind: 'secondary', run: () => setConfirm(false) }, { label: t('바꾸기'), kind: 'danger', run: () => { setConfirm(false); register(); } }]} />
      ) || (term && <TermSheet k={term} onClose={() => setTerm(null)} />)}>
      <div className="col g20 pt16 pb24">
        {/* ponytail: 카메라 스캔은 자리만. 실제 앱에서 BarcodeDetector나 네이티브 스캐너로 채운다 */}
        <div className="scan">
          <span className="frame" />
          <span className="col g8 center" style={{ alignItems: 'center', zIndex: 1, padding: '0 64px' }}>
            <Icon name="kit" size={32} color="#fff" />
            <span className="small" style={{ color: '#fff' }}>{t('키트 상자의 바코드를 네모 안에 맞춰 주세요')}</span>
          </span>
        </div>
        {profile(s.locale).kitBuy.includes('clinic') && <WhoPick value={who} onChange={setWho} />}
        {who === 'child' && (
          <Field label={t('자녀 이름 또는 별명')} count={`${child.length}/10`} hint={t('결과 화면에서 누구 결과인지 알아보기 쉽게 써요. 비워 두면 \'우리 아이\'로 보여요.')}>
            <input className="input" maxLength={10} value={child} onChange={(e) => setChild(e.target.value)} placeholder={t('예: 이름이나 별명')} />
          </Field>
        )}
        <Field label={t('직접 입력')} required count={`${code.length}/13`} error={err} hint={t('카메라를 허용하지 않았다면 번호를 직접 입력해요. 이미 등록된 바코드는 다시 등록할 수 없어요.')}>
          <input className={`input${err ? ' err' : ''}`} inputMode="numeric" placeholder="KIT-0000-0000" value={code} onChange={(e) => {
            const raw = e.target.value.replace(/^\s*kit/i, '').replace(/[\s-]/g, '');
            setCode(fmtBarcode(e.target.value));
            setErr(/[^0-9]/.test(raw) ? t('숫자만 입력할 수 있어요') : null);
          }} />
        </Field>
        {who === 'me' && (
          <Field label={t('출신 지역 (선택)')} hint={t('유전자 결과를 해석할 때만 써요')}>
            <select className="input" value={bg} onChange={(e) => setBg(e.target.value)}>
              {BACKGROUNDS.map((b) => <option key={b} value={b}>{t(b)}</option>)}
            </select>
          </Field>
        )}
        {needConsent && (
          <TermRow id="kit-sensitive" label={t('유전 정보 처리에 동의해요')} req checked={agree} onChange={(v) => { setAgree(v); setErr(null); }} onView={() => setTerm('sensitive')} />
        )}
        {s.kit ? <span className="small">{t('지금 등록된 키트')}{sep()}{nb(s.kit.barcode)}</span>
          : <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => replace('kitGet')}>{t('아직 키트가 없어요')}</button>}
      </div>
    </Screen>
  );
}
KitRegister.label = '키트 등록';

function ReportProgress() {
  const s = useStore();
  const g = geneStatus(s);
  const [busy, setBusy] = useState(false);
  // 기관 조회 중 화면을 떠나면 조회를 취소한다 (떠난 뒤 다른 화면이 결과 화면으로 바뀌던 문제)
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const finish = () => { set({ geneUploaded: true }); toast(t('결과를 등록했어요')); replace('geneIntro'); };
  if (!g) {
    return (
      <Screen header={<TopBar title={t('분석 리포트')} />}>
        <div className="col g16 pt24 center" style={{ alignItems: 'center' }}>
          <Icon name="kit" size={40} color="var(--faint)" />
          <span className="h3">{t('아직 등록한 키트가 없어요')}</span>
          <span className="sub">{t('키트를 등록하면 분석 과정을 여기서 볼 수 있어요.')}</span>
          <Btn onClick={() => go('kitRegister')}>{t('키트 등록하기')}</Btn>
        </div>
      </Screen>
    );
  }
  const steps = ['검체 도착', '분석 중', '리포트 생성', '결과 도착'];
  const cur = Math.max(0, g.step - 1); // 단계 1~4 → 0~3
  return (
    <Screen header={<TopBar title={t('분석 리포트')} />}>
      <div className="col g20 pt16 pb24">
        {isChildKit(s) && <span className="small b">{t('{name} · 자녀 검사', { name: childName(s) })}</span>}
        <div className="steps">
          {steps.map((x, i) => (
            <span key={x} className={`s${g.step > i + 1 || g.done ? ' on' : i === cur ? ' now' : ''}`}>
              <span className="c">{(g.step > i + 1 || g.done) && <Icon name="check" size={14} />}</span>{t(x)}
            </span>
          ))}
        </div>
        {!g.done && <span className="small b em">{t('지금 단계 · {s}', { s: t(STEP_LABEL[g.step]) })}</span>}
        <div className="card col" style={{ padding: 0 }}>
          {g.done ? (
            <>
              <Row icon="check" label={t('결과 도착')} value={isChildKit(s) ? t('{name} 결과 보기', { name: childName(s) }) : t('유전 지표 보기')} onClick={() => openGene(s)} />
              <a className="lrow" href={genePdf(s.locale).url} target="_blank" rel="noreferrer"><Icon name="file" size={22} color="var(--ink3)" /><span className="grow">{t(genePdf(s.locale).ko)}</span><span className="caret"><Icon name="caret" size={16} /></span></a>
            </>
          ) : (
            <>
              <div className="lrow"><Icon name="pin" size={22} color="var(--ink3)" /><span className="grow">{t('검체 도착')}</span><span className="val">{g.step >= 1 ? fmtMD(g.arriveAt) : t('{d} 예정', { d: fmtMD(g.arriveAt) })}</span></div>
              <div className="lrow"><Icon name="clock" size={22} color="var(--ink3)" /><span className="grow">{t('결과 예정')}</span><span className="val">{fmtMD(g.doneAt)}</span></div>
            </>
          )}
          {!g.done && <SwitchRow title={t('완료 알림')} desc={t('결과가 나오면 바로 알려요')} checked={s.alarms.dnaResult} onChange={(v) => merge('alarms', { dnaResult: v })} />}
        </div>
        {!g.done && (
          <div className="col g8">
            <span className="label">{t('결과를 직접 등록할래요')}</span>
            <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
              <Icon name="up" size={18} />{t('PDF 업로드')}
              <input type="file" accept="application/pdf" hidden onChange={(e) => e.target.files?.length && finish()} />
            </label>
            <Btn kind="secondary" disabled={busy} onClick={() => { if (timer.current) return; setBusy(true); timer.current = setTimeout(finish, 1500); }}>
              {busy ? <><Spinner /> {t('기관에서 불러오는 중')}</> : <><Icon name="file" size={18} />{t('기관 조회')}</>}
            </Btn>
          </div>
        )}
        {/* 키트를 하나 쓴 뒤에도 추가 키트 경로를 찾을 수 있게 (자녀 키트면 병원 경로로 열린다) */}
        <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => go('kitGet')}>{t('다른 키트 받는 방법')}</button>
      </div>
    </Screen>
  );
}
ReportProgress.label = '분석 진행';

// 설문을 다 안 했을 때 (F06-xm1)
function SurveyIncomplete() {
  const s = useStore();
  const n = s.survey.asrs.filter((v) => v != null).length;
  return (
    <div className="col g16 pt16">
      <span className="h2">{s.account ? t('{name} 님, 아직 MMTI 결과가 없어요', { name: s.account.nickname }) : t('아직 MMTI 결과가 없어요')}</span>
      <div className="card col g8">
        <span className="small b">{t('설문')}</span>
        <span className="h1">{n}<span className="sub"> / {t('6 문항')}</span></span>
        <span className="small">{n ? t('{n}번 문항까지 저장돼 있어요.', { n }) : t('아직 답한 문항이 없어요.')} {t('남은 {r}문항만 답하면 결과가 나와요.', { r: 6 - n })}</span>
      </div>
      <span className="small">{t('설문은 진단이 아니에요. 결과는 작동 유형으로 보여 드려요.')}</span>
      <div className="rowx g8">
        <Btn kind="secondary" size="md" onClick={() => go('survey')}>{t('처음부터')}</Btn>
        <Btn size="md" onClick={() => go('survey', { step: 'asrs' + Math.max(0, s.survey.asrs.findIndex((v) => v == null)) })}>{t('이어서 하기')}</Btn>
      </div>
    </div>
  );
}

function MmtiResult() {
  const s = useStore();
  const g = geneStatus(s);
  if (!s.survey.done) {
    return <Screen header={<TopBar title={t('MMTI 결과')} />}><SurveyIncomplete /></Screen>;
  }
  const m = mmti(s.survey.asrs, s.survey.concern);
  const grp = groupById(m.group);
  return (
    <Screen header={<TopBar title={t('MMTI 결과')} />} footer={!s.records.length && <Btn onClick={() => reset('home')}>{t('홈에서 첫 기록 남기기')}</Btn>}>
      <div className="col g16 pt16 pb24">
        <span className="h2">{s.account ? t('{name} 님의 MMTI 결과예요', { name: s.account.nickname }) : t('나의 MMTI 결과예요')}</span>
        <div className="hero">
          <span className="tiny muted">{t('나의 작동 유형')}</span>
          <span className="rowx g8" style={{ alignItems: 'baseline' }}><span className="h1">{t(grp.ko)}</span>{s.locale !== 'en' && <span className="small muted">{grp.en}</span>}</span>
          <span style={{ fontSize: 15, fontWeight: 600, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(grp.desc)}</span>
          <span className="rowx between mt8"><span className="tiny muted rowx g8">{t('4축 코드')}<button className="link tiny" style={{ color: '#fff', textDecoration: 'underline' }} onClick={() => go('aiAsk', { kind: 'mmti', ask: 'code' })}>{t('쉬운 말로 보기')}</button></span><b>{m.code}</b></span>
        </div>
        <span className="small">{t('MMTI는 설문 답 {n}개 중 6개 문항으로 본 나의 작동 방식이에요. 코드는 4가지 축에서 가까운 쪽을 영문 머리글자 하나로 나타내요.', { n: surveyAnswerCount(s.survey) })}</span>
        <AnswerTips asrs={s.survey.asrs} />
        <div className="card col g8">
          <span className="rowx between"><span className="b">{t('설문 결과')}</span><span className="badge">{t('진단이 아니에요')}</span></span>
          {/* '기준 이상'은 점수 · 판정처럼 읽혀서, 처음 보는 결과 화면에선 셈 말투로 */}
          <span className="small">{t('6문항 중 {n}개에서 어려움이 있다고 답했어요', { n: m.positive })}</span>
        </div>
        <div className="card col g8">
          <span className="b">{t('유전자 분석')}</span>
          {isChildKit(s) ? (
            <><span className="small">{t('등록된 키트는 {name}의 검사예요. 내 작동 유형과는 연결하지 않고 따로 보여 드려요.', { name: childName(s) })}</span>{g.done && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => openGene(s)}>{t('{name} 결과 보기', { name: childName(s) })}</button>}</>
          ) : !g ? (
            <><span className="small">{t('키트로 유전 지표를 더하면 작동 유형을 더 정확하게 풀어 드려요.')}</span><button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => go('kitGet')}>{t('키트 받는 방법')}</button></>
          ) : g.done && s.consents.sensitive === false ? (
            <><span className="small">{t('유전 정보 처리를 꺼서 유전 지표를 보여 드릴 수 없어요')}</span><button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => go('dataConsent')}>{t('동의 관리로 가기')}</button></>
          ) : g.done ? (
            <><span className="small">{t('결과가 도착했어요. 유전 지표와 내 패턴을 함께 볼 수 있어요.')}</span><button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => openGene(s)}>{t('유전 지표 보기')}</button></>
          ) : (
            <><span className="small">{t('분석 중이에요 · 결과 예정 {d}', { d: fmtMD(g.doneAt) })}</span><span className="tiny">{t('도착하면 알려 드려요')}</span><button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => go('reportProgress')}>{t('검사 현황 보기')}</button></>
          )}
        </div>
        <span className="label mt8">{t('다음 행동')}</span>
        <div className="col" style={{ margin: '0 -24px' }}>
          <Row icon="clipboard" label={t('세부 분석 보기')} onClick={() => go('mmtiDetail')} />
          <Row icon="chart" label={t('내 기록과 함께 보기')} value={t('나의 변화')} onClick={() => reset('insights')} />
          <Row icon="share" label={t('PDF로 저장하기')} onClick={() => window.print()} />
          <Row icon="grid" label={t('6개 작동 유형 둘러보기')} onClick={() => go('mmtiGroups')} />
        </div>
        <span className="small">{t('작동 유형은 진단이 아니라 성향을 이해하기 위한 표현이에요. 의학 검사가 아니에요.')}</span>
      </div>
    </Screen>
  );
}
MmtiResult.label = 'MMTI 결과';

function MmtiDetail({ params }) {
  const s = useStore();
  const [tab, setTab] = useState(params.tab || 'axes');
  const TABS = [['axes', '축별 점수'], ['symptom', '증상 관련'], ['gene', '유전 지표']];
  return (
    <Screen
      header={
        <>
          <TopBar title={t('세부 분석')} />
          <div className="tabs" role="tablist">
            {TABS.map(([k, ko]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(ko)}</button>)}
          </div>
        </>
      }
    >
      {!s.survey.done ? <SurveyIncomplete /> : tab === 'axes' ? <Axes /> : tab === 'symptom' ? <Symptoms /> : <Genes />}
    </Screen>
  );
}
MmtiDetail.label = '세부 분석';

function Axes() {
  const s = useStore();
  const m = mmti(s.survey.asrs, s.survey.concern);
  return (
    <div className="col pt8 pb24">
      {m.axes.map((x) => (
        <div className="axis" key={x.key}>
          <span className="rowx between"><b>{t(x.ko)}</b>{x.mid ? <span className="badge teal">{t('가운데')}</span> : <span className="letter">{x.letter}</span>}</span>
          <span className="track"><span style={{ left: `${x.score}%` }} /></span>
          <span className="rowx between tiny"><span>{t(x.lo)}</span><span>{x.score}</span><span>{t(x.hi)}</span></span>
        </div>
      ))}
      <div className="note mt16"><Icon name="warn" size={18} />{t('참고용 정보예요. 진단이나 처방을 대신하지 않아요.')}</div>
      <div className="mt16"><Btn kind="secondary" onClick={() => reset('insights')}>{t('내 기록과 함께 보기')}</Btn></div>
    </div>
  );
}

function Symptoms() {
  const s = useStore();
  const pos = asrsPositive(s.survey.asrs);
  return (
    <div className="col g12 pt16 pb24">
      <span className="h3">{t('6문항 중 {n}개 기준 이상', { n: pos })}</span>
      <span className="small">{t('1~3번은 \'때때로\' 이상, 4~6번은 \'자주\' 이상이면 기준 이상으로 봐요.')}</span>
      {ASRS.map((q, i) => {
        const v = s.survey.asrs[i];
        const hit = v != null && v >= (i < 3 ? 2 : 3);
        return (
          <div className="card flat col g8" key={q}>
            <span className="small">{i + 1}. {t(q)}</span>
            <span className="rowx between">
              <b>{v == null ? '—' : t(FREQ[v].ko)}</b>
              {hit && <span className="badge orange">{t('기준 이상')}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Genes() {
  const s = useStore();
  const g = geneStatus(s);
  if (s.consents.sensitive === false) {
    return (
      <div className="col g16 pt24">
        <span className="h2">{t('유전 정보 처리에 동의하지 않아서 유전 지표를 보여 드릴 수 없어요')}</span>
        <span className="sub">{t('검사 결과는 지우지 않고 보관하고 있어요. 동의하면 바로 볼 수 있어요. 축별 점수와 증상 관련 분석은 동의 없이도 볼 수 있어요.')}</span>
        <Btn onClick={() => go('dataConsent')}>{t('동의 관리로 가기')}</Btn>
      </div>
    );
  }
  if (isChildKit(s)) {
    return (
      <div className="col g16 pt24 center" style={{ alignItems: 'center' }}>
        <Icon name="kit" size={40} color="var(--faint)" />
        <span className="h3">{t('등록된 키트는 {name}의 검사예요', { name: childName(s) })}</span>
        <span className="sub">{t('자녀 결과는 내 MMTI와 연결하지 않고 따로 보여 드려요.')}</span>
        {g?.done ? <Btn kind="secondary" onClick={() => openGene(s)}>{t('{name} 결과 보기', { name: childName(s) })}</Btn> : <Btn kind="secondary" onClick={() => go('reportProgress')}>{t('검사 현황 보기')}</Btn>}
      </div>
    );
  }
  if (!g?.done) {
    return (
      <div className="col g16 pt24 center" style={{ alignItems: 'center' }}>
        <Icon name="lock" size={40} color="var(--faint)" />
        <span className="h3">{g ? t('분석 중이에요 · 결과 예정 {d}', { d: fmtMD(g.doneAt) }) : t('유전자 분석 결과가 오면 열려요')}</span>
        <span className="sub">{t('설문 결과는 지금 볼 수 있고, 유전 지표가 들어간 분석은 결과 도착 뒤에 보여 드려요')}</span>
        <Btn kind="secondary" onClick={() => go(g ? 'reportProgress' : 'kitGet')}>{g ? t('검사 현황 보기') : t('키트 받는 방법')}</Btn>
      </div>
    );
  }
  return <GeneReport s={s} g={g} />;
}
// 보고서 구조(종합 + 증상 5 + 신경전달물질 4) 그대로. 높게 나온 항목만 목업 F06-gene 카드로 풀어 쓴다.
// child: 자녀 결과. 내 기록과 잇는 '이어질 수 있는 패턴'과 '내 패턴과 함께 보기'를 빼고 보고서 내용만.
function GeneReport({ s, g, child }) {
  const rep = GENE_REPORT;
  const high = child ? geneHighSymptoms() : geneHigh(rep); // 자녀 결과는 신경전달물질을 '높게 나온 항목'에서 빼고 전체 항목에만 (양으로 읽히기 쉬워서)
  const hiSym = rep.symptoms.filter((x) => x.level >= HIGH).length;
  const hiNeuro = rep.neuro.filter((x) => x.level >= HIGH).length;
  return (
    <div className="col g12 pt16 pb24">
      {child ? (
        <>
          <span className="h2">{t('{name}의 유전자 검사 결과예요', { name: childName(s) })}</span>
          <span className="sub">{t('아이의 타고난 경향을 이해하는 참고예요. 내 기록과는 연결하지 않아요.')}</span>
        </>
      ) : (
        <>
          <span className="h2">{t('내가 이상한 게 아니에요.')}</span>
          <span className="sub">{t('이런 특성과 이런 패턴이 함께 보이기도 해요')}</span>
        </>
      )}
      <div className="note"><Icon name="bulb" size={18} />{t('단계는 물질의 양이나 증상이 아니라, 관련 유전 변이로 본 상대적 경향이에요. 생활과 환경은 들어 있지 않아요.')}</div>
      <div className="card col g12">
        <span className="rowx between"><span className="b">{t('유전적 경향 종합')}</span><span className="badge">{t('진단이 아니에요')}</span></span>
        <span className="h2">{t(LEVELS[rep.overall])}</span>
        <LevelBar level={rep.overall} />
        <span className="small">{t(child ? '영역 5개 중 {a}개, 신경전달물질 4개 중 {b}개가 높은 쪽으로 나왔어요.' : '증상 5개 중 {a}개, 신경전달물질 4개 중 {b}개가 높은 쪽으로 나왔어요.', { a: hiSym, b: hiNeuro })}</span>
        <span className="tiny">{t('{seller} 검사 (분석 기관: {lab})', { seller: rep.seller, lab: rep.lab })}{sep()}{t('보고일 {d}', { d: fmtMD(g.doneAt || new Date()) })}</span>
      </div>
      {child && (
        <div className="card col g8">
          <span className="b">{t('다음에 할 일')}</span>
          <span className="small">{t('결과는 검사한 병원이나 아이 담당 의사와 함께 보세요. 원본 PDF를 저장해 두면 진료 때 보여 줄 수 있어요.')}</span>
          <a className="btn btn-secondary btn-md" href={genePdf(s.locale).url} target="_blank" rel="noreferrer"><Icon name="file" size={18} />{t('PDF 저장해서 병원에 보여 주기')}</a>
        </div>
      )}
      <span className="label mt8">{t('높게 나온 항목')}</span>
      {high.map((x) => {
        const n = !child && s.links.testAndLogs ? geneEvidence(s, x) : null; // '검사 결과와 기록 연결'을 끄면 내 기록 줄을 숨긴다
        return (
          <div className="card col g8" key={x.id}>
            <span className="rowx between"><b>{t(x.ko)}</b><span className="badge orange">{t(LEVELS[x.level])}</span></span>
            <span className="small">{t(x.plain)}</span>
            {x.hi && <span className="small">{t(x.hi)}</span>}
            <span className="tiny">{t('관련 유전자')}{sep()}{x.genes.join(', ')}</span>
            {x.pattern && n != null && (
              <div className="ibox col g4" style={{ flexDirection: 'column' }}>
                {/* 2일 미만은 근거가 약해서 '비슷하게 보였다'고 하지 않는다 */}
                <span className="tiny b" style={{ color: 'var(--teal-ink)' }}>{n >= 2 ? t('내 기록에서 비슷하게 보인 점') : n ? t('아직 내 기록에서는 뚜렷하지 않아요') : t('아직 내 기록에서는 안 보였어요')}</span>
                <b style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(x.pattern)}</b>
                <span className="tiny">{n >= 2 ? t("내 기록 · '{kw}' 2주 중 {n}일", { kw: t(x.kw), n }) : n ? t("내 기록 · 2주간 '{kw}' {n}일뿐이라 더 지켜볼게요", { kw: t(x.kw), n }) : t("내 기록 · 2주간 '{kw}' 기록은 없었어요", { kw: t(x.kw) })}</span>
              </div>
            )}
          </div>
        );
      })}
      <span className="label mt8">{t('전체 항목')}</span>
      <div className="card col g12">
        {[[child ? '영역' : '증상', rep.symptoms], ['신경전달물질', rep.neuro]].map(([k, list]) => (
          <div key={k} className="col g8">
            <span className="tiny b">{t(k)}</span>
            {k === '신경전달물질' && <span className="tiny">{t('높을수록 이 물질과 관련된 유전 변이에서 ADHD 경향이 크게 나온 거예요. 물질의 양과는 달라요.')}</span>}
            {list.map((x) => (
              <span key={x.id} className="col g4">
                <span className="rowx between"><span>{t(x.ko)}</span><span className={`badge${x.level >= HIGH ? ' orange' : ''}`}>{t(LEVELS[x.level])}</span></span>
                {x.hi && <span className="tiny">{t(x.hi)}</span>}
              </span>
            ))}
          </div>
        ))}
      </div>
      {!child && <a className="btn btn-secondary" href={genePdf(s.locale).url} target="_blank" rel="noreferrer"><Icon name="file" size={18} />{t(genePdf(s.locale).ko)}</a>}
      <div className="note"><Icon name="warn" size={18} />{t('참고용 정보예요. 유전 요인 하나가 패턴을 정하지는 않아요. 진단이나 처방을 대신하지 않아요.')}</div>
      {!child && s.links.testAndLogs && <Btn kind="secondary" onClick={() => reset('insights')}>{t('내 패턴과 함께 보기')}</Btn>}
    </div>
  );
}
// 자녀 유전자 결과 (부모 계정에서 따로 보는 화면)
function ChildGene() {
  const s = useStore();
  const g = geneStatus(s);
  if (!isChildKit(s) || !g?.done) return <Screen header={<TopBar title={t('자녀 유전자 검사 결과')} />}><span className="sub pt16">{t('아직 도착한 자녀 결과가 없어요.')}</span></Screen>;
  if (s.consents.sensitive === false) {
    return (
      <Screen header={<TopBar title={t('자녀 유전자 검사 결과')} />}>
        <div className="col g16 pt24">
          <span className="h2">{t('유전 정보 처리를 꺼서 {name} 결과를 보여 드릴 수 없어요', { name: childName(s) })}</span>
          <span className="sub">{t('검사 결과는 지우지 않고 보관하고 있어요. 다시 동의하면 바로 볼 수 있어요.')}</span>
          <Btn onClick={() => go('dataConsent')}>{t('동의 관리로 가기')}</Btn>
        </div>
      </Screen>
    );
  }
  return <Screen header={<TopBar title={t('자녀 유전자 검사 결과')} />}><GeneReport s={s} g={g} child /></Screen>;
}
ChildGene.label = '자녀 유전자 결과';
// 5단계 막대 (낮음 ~ 높음)
function LevelBar({ level }) {
  return (
    <div className="col g4">
      <span className="lvl" role="img" aria-label={t(LEVELS[level])}>{LEVELS.map((x, i) => <span key={x} className={i <= level ? 'on' : ''} />)}</span>
      <span className="rowx between tiny"><span>{t(LEVELS[0])}</span><span>{t(LEVELS[4])}</span></span>
    </div>
  );
}

function MmtiGroups() {
  const s = useStore();
  const mine = s.survey.done ? mmti(s.survey.asrs, s.survey.concern).group : null;
  return (
    <Screen header={<TopBar title={t('MMTI 6개 작동 유형')} />}>
      <div className="col g12 pt16 pb24">
        <span className="sub">{t('결과는 6개 유형 중 하나로 보여 드려요.')}</span>
        {GROUPS.map((g, i) => {
          const Tag = mine === g.id ? 'button' : 'div';
          return (
          <Tag key={g.id} className={`group${mine === g.id ? ' mine' : ''}`} onClick={mine === g.id ? () => go('mmtiResult') : undefined}>
            <span className="rowx g8" style={{ alignItems: 'baseline' }}>
              <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: GROUP_COLORS[i], alignSelf: 'center' }} />
              <b style={{ fontSize: 18, lineHeight: '26px', letterSpacing: '-0.02em' }}>{t(g.ko)}</b>{s.locale !== 'en' && <span className="small">{g.en}</span>}
              {mine === g.id && <span className="badge solid" style={{ marginLeft: 'auto' }}>{t('내 그룹')}</span>}
            </span>
            <span style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{t(g.desc)}</span>
          </Tag>
          );
        })}
      </div>
    </Screen>
  );
}
MmtiGroups.label = 'MMTI 작동 유형';

// 유전자 결과를 처음 열 때 한 번 (홈 도착 카드 · 분석 리포트에서). 무엇을 보게 되는지, 어떻게 읽는지, 동의 상태.
const INTRO_SEE = ['종합 경향 1개, 증상 5개, 신경전달물질 4개를 5단계로 보여 드려요', '높게 나온 항목은 내 기록에서 이어질 수 있는 패턴과 함께 보여 드려요', '원본 보고서(PDF)도 그대로 볼 수 있어요'];
const INTRO_READ = ['단계는 물질의 양이나 증상이 아니라, 관련 유전 변이로 본 상대적 경향이에요', '생활과 환경은 들어 있지 않아서, 같은 결과여도 사람마다 다르게 나타나요', '진단이 아니에요. 약이나 치료는 의사와 함께 정해 주세요'];
function GeneIntro() {
  const s = useStore();
  const g = geneStatus(s);
  const child = isChildKit(s);
  // 안내를 한 번 열었으면 '본 것'으로 친다: 뒤로 나가도 다음엔 MY · 홈에서 결과로 바로 간다
  useEffect(() => { set({ geneSeen: true }); }, []);
  const see = () => { child ? replace('childGene') : replace('mmtiDetail', { tab: 'gene' }); };
  const pdfLine = GENE_REPORT.pdf[s.locale] ? INTRO_SEE[2] : '원본 보고서(PDF)는 지금 한국어로만 있어요. 앱 안의 결과는 이 언어로 볼 수 있어요';
  const seeList = child ? ['종합 경향 1개, 영역 5개, 신경전달물질 4개를 5단계로 보여 드려요', '자녀 결과는 내 기록이나 MMTI와 연결하지 않고 따로 보여 드려요', pdfLine] : [INTRO_SEE[0], INTRO_SEE[1], pdfLine];
  const readList = child ? [INTRO_READ[0], INTRO_READ[1], '진단이 아니에요. 치료는 아이 담당 의사와 함께 정해 주세요'] : INTRO_READ;
  return (
    <Screen header={<TopBar title={t('유전자 검사 결과')} />} footer={<Btn onClick={see}>{t('결과 보기')}</Btn>}>
      <div className="col g16 pt16 pb24">
        <span className="col g4">
          <span className="h2">{child ? t('{name}의 유전자 검사 결과가 도착했어요', { name: childName(s) }) : t('유전자 검사 결과가 도착했어요')}</span>
          <span className="small">{t('{seller} 검사 (분석 기관: {lab})', { seller: GENE_REPORT.seller, lab: GENE_REPORT.lab })}{g?.doneAt ? `${sep()}${t('보고일 {d}', { d: fmtMD(g.doneAt) })}` : ''}</span>
        </span>
        <div className="card col g12">
          <span className="b">{t('이렇게 보여 드려요')}</span>
          {seeList.map((x) => <span key={x} className="rowx g8" style={{ alignItems: 'flex-start' }}><Icon name="check" size={18} color="var(--teal)" style={{ marginTop: 2 }} />{t(x)}</span>)}
        </div>
        <div className="card col g12">
          <span className="b">{t('읽기 전에')}</span>
          {readList.map((x) => <span key={x} className="rowx g8" style={{ alignItems: 'flex-start' }}><Icon name="warn" size={18} color="var(--ink3)" style={{ marginTop: 2 }} />{t(x)}</span>)}
        </div>
        <div className="col" style={{ margin: '0 -24px' }}>
          <Row icon="lock" label={t('유전 정보 처리')} value={s.consents.sensitive ? t('동의함') : t('동의 안 함')} onClick={() => go('dataConsent')} />
        </div>
        {child && <span className="small">{t('이 동의는 앱에서 결과를 보여 주는 데 대한 내 동의예요. 아이의 검사 동의는 병원에서 받아요.')}</span>}
      </div>
    </Screen>
  );
}
GeneIntro.label = '유전자 결과 · 처음 안내';

// 키트 받는 방법. 나라마다 경로가 다르다 (profiles.kitBuy).
//  clinic: 검사할 수 있는 병원 목록을 이메일로 보내 준다 (앱에서 바로 안내하지 않음)
//  overseas: 미국 판매 사이트 직구 안내 · direct: 판매 사이트에서 바로 주문 (미국)
const KIT_SHOP = 'https://dnabankgroup.com/services?idx=6';
const KIT_WAYS = {
  clinic: { icon: 'pin', ko: '가까운 병원에서 검사받기', sub: '검사할 수 있는 병원 목록을 이메일로 보내 드려요' },
  overseas: { icon: 'share', ko: '해외 직구로 키트 사기', sub: '미국 DNA Bank 사이트에서 직접 주문해요' },
  direct: { icon: 'kit', ko: '키트 주문하기', sub: 'DNA Bank 사이트에서 주문하면 집으로 배송돼요' },
};
function KitGet() {
  const s = useStore();
  const who = profile(s.locale).kitBuy.includes('clinic') ? s.kitFor || 'me' : 'me'; // 자녀 검사는 병원 경로가 있는 나라만
  const child = who === 'child';
  const all = profile(s.locale).kitBuy;
  const ways = child ? all.filter((x) => x === 'clinic') : all; // 자녀 검사는 병원 경로만
  const [mail, setMail] = useState(null); // 이메일 입력 시트에 쓰는 값
  const [leave, setLeave] = useState(false);
  const sent = s.kitGuide?.method === 'clinic' && (s.kitGuide.for || 'me') === who ? s.kitGuide : null;
  const ordered = s.kitGuide && s.kitGuide.method !== 'clinic' ? s.kitGuide : null;
  const inPlan = profile(s.locale).kitInPlan && planActive(s) && planById(s.plan.id).kit ? planById(s.plan.id) : null; // 지금 플랜에 키트가 들어 있음
  const validMail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail || '');
  const send = () => {
    set({ kitGuide: { method: 'clinic', email: mail.trim(), at: new Date().toISOString(), for: who } });
    toast(t('{email}로 병원 목록을 보냈어요', { email: mail.trim() }));
    setMail(null);
  };
  const open = () => {
    set({ kitGuide: { method: ways.includes('direct') ? 'direct' : 'overseas', at: new Date().toISOString() } });
    setLeave(false);
    window.open(KIT_SHOP, '_blank', 'noopener');
  };
  return (
    <Screen
      header={<TopBar title={t('키트 받는 방법')} />}
      footer={(!child || ways.length > 0) && <Btn onClick={() => go('kitRegister')}>{t('키트를 받았어요 · 등록하기')}</Btn>}
      overlay={
        <>
          {mail != null && (
            <Sheet onClose={() => setMail(null)} label={t('병원 목록 받기')}>
              <div className="col g16">
                <span className="col g4"><span className="h3">{t('병원 목록을 어디로 보낼까요?')}</span><span className="small">{child ? t('자녀 검사를 할 수 있는 병원과 예약 방법을 정리해 보내 드려요.') : t('검사할 수 있는 병원과 예약 방법을 정리해 보내 드려요.')}</span></span>
                <Field label={t('이메일')}><input className="input" type="email" inputMode="email" value={mail} onChange={(e) => setMail(e.target.value)} /></Field>
                <Btn disabled={!validMail} onClick={send}>{t('보내기')}</Btn>
              </div>
            </Sheet>
          )}
          {leave && (
            <Dialog title={t('DNA Bank 사이트로 이동해요')} desc={inPlan ? t('플랜에 포함된 키트를 받는 절차는 DNA Bank 사이트에서 이어져요. 배송 기간은 사이트에서 확인해 주세요. 키트를 받으면 CURATIO에 바코드를 등록해 주세요.') : t('주문, 결제, 배송은 DNA Bank에서 해요. 배송 기간과 비용은 사이트에서 확인해 주세요. 키트를 받으면 CURATIO에 바코드를 등록해 주세요.')} onClose={() => setLeave(false)}
              actions={[{ label: t('취소'), kind: 'secondary', run: () => setLeave(false) }, { label: t('이동하기'), run: open }]} />
          )}
        </>
      }
    >
      <div className="col g16 pt16 pb24">
        <span className="col g4">
          <span className="h2">{t('유전자 검사 키트를 받는 방법이에요')}</span>
          <span className="sub">{child ? t('자녀 검사는 병원을 통해서만 안내해요. 결과는 내 기록과 연결하지 않고 따로 보여 드려요.') : all.includes('clinic') ? t('편한 방법을 골라 주세요. 어느 쪽이든 받은 키트는 앱에 등록하면 결과가 이어져요.') : t('키트를 주문하고, 받으면 앱에 등록해 주세요. 결과가 오면 내 기록과 이어서 보여 드려요.')}</span>
        </span>
        {inPlan && (s.kit
          ? <div className="note"><Icon name="kit" size={18} />{t('{plan} 플랜에 포함된 키트는 이미 사용했어요 ({code}). 추가 검사는 따로 신청해요.', { ...pv(inPlan), code: nb(s.kit.barcode) })}</div>
          : <div className="ibox small" style={{ color: 'var(--teal-ink)' }}><Icon name="check" size={18} />{t('{plan} 플랜에 키트가 포함돼 있어요. 따로 사지 않아도 돼요.', pv(inPlan))}</div>)}
        {/* ponytail: 결과는 한 번에 하나만 보관한다 (여러 키트 보관은 결정 전). 새로 받기 전에 먼저 알린다 */}
        {geneStatus(s)?.done && <div className="note"><Icon name="warn" size={18} />{t('앱에는 검사 결과를 1개만 보관해요. 새 키트를 등록하기 전에 지금 결과를 PDF로 저장해 두세요.')}</div>}
        {all.includes('clinic') && <WhoPick value={who} onChange={(v) => set({ kitFor: v })} />}
        <div className="col g12">
          {ways.map((id) => {
            const w = KIT_WAYS[id];
            return (
              <button key={id} type="button" className="card aikind" onClick={() => (id === 'clinic' ? setMail(sent?.email || s.account?.email || '') : setLeave(true))}>
                <span className="aikind-ico"><Icon name={w.icon} size={22} color="var(--teal)" /></span>
                <span className="grow col g4">
                  <span className="b" style={{ fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{t(w.ko)}</span>
                  <span className="small">{id === 'clinic' && sent ? t('{d} · {email}로 보냈어요 · 다시 보내기', { d: fmtMD(new Date(sent.at)), email: sent.email })
                    : id !== 'clinic' && ordered ? t('{d}에 사이트로 이동했어요 · 키트가 오면 등록해 주세요', { d: fmtMD(new Date(ordered.at)) }) : t(w.sub)}</span>
                </span>
                <Icon name="caret" size={16} color="var(--faint)" />
              </button>
            );
          })}
        </div>
        {(!child || ways.length > 0) && (
          <>
            <span className="label mt8">{t('키트를 받은 뒤')}</span>
            <div className="card col g12">
              {(child ? ['병원에서 받은 키트의 바코드를 앱에 등록해요', '검체는 병원 안내대로 보내요', '약 2주 뒤 결과가 앱에 도착해요'] : ['키트 상자의 바코드를 앱에 등록해요', '안내서대로 침을 받아 보내요', '약 2주 뒤 결과가 앱에 도착해요']).map((x, i) => (
                <span key={x} className="rowx g12"><span className="badge teal">{i + 1}</span>{t(x)}</span>
              ))}
            </div>
          </>
        )}
        {child && ways.length > 0 && <div className="note"><Icon name="warn" size={18} />{t('검사 절차와 보호자 동의는 병원에서 안내받아요.')}</div>}
        <div className="note"><Icon name="warn" size={18} />{child ? t('유전자 검사는 진단이 아니에요. 결과는 아이를 이해하는 참고로만 보여 드려요.') : t('유전자 검사는 진단이 아니에요. 결과는 내 기록을 이해하는 참고로만 보여 드려요.')}</div>
      </div>
    </Screen>
  );
}
KitGet.label = '키트 받는 방법';

// 누구 검사인가요? 나 / 자녀 (키트 받는 방법 · 키트 등록에서 같이 쓴다)
function WhoPick({ value, onChange }) {
  return (
    <div className="col g8">
      <span className="label">{t('누구 검사인가요?')}</span>
      <div className="seg" role="group" aria-label={t('누구 검사인가요?')}>
        {[['me', '본인'], ['child', '자녀']].map(([v, ko]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{t(ko)}</button>)}
      </div>
    </div>
  );
}

export default { membership: Membership, testHistory: TestHistory, plans: Plans, kitRegister: KitRegister, reportProgress: ReportProgress, mmtiResult: MmtiResult, mmtiDetail: MmtiDetail, mmtiGroups: MmtiGroups, kitGet: KitGet, geneIntro: GeneIntro, childGene: ChildGene };
