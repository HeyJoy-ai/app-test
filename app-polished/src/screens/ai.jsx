// AI 탭 (목업 AI-01-Home · AI-03-Summary). AI 키 없이 이 기기 안에서 규칙으로만 답한다.
// 자유 대화(목업의 '마음 이야기')는 언어 모델 없이는 정직하게 할 수 없어서, 답할 수 있는 질문만 고르게 한다.
import { useState } from 'react';
import { back, getState, go, removeRecord, reset, toast, updateRecord, useStore } from '../store.js';
import { fmtDuration, fmtList, fmtMD, fmtMDW, paren, sep, t } from '../i18n.js';
import { ASRS_TIPS, FREQ, GROUPS, analyze, answerTips, dayKey, fromKey, groupById, mmti, moodById, visitSummary } from '../logic.js';
import { AppHeader, Btn, Chip, Icon, Screen, Switch, TopBar } from '../ui.jsx';
import { crashNote, crashSpan, fmtQuestion, hourRange, medLabel, missLine } from './insights.jsx';
import { tr } from './record.jsx';
import { geneStatus, isChildKit } from './membership.jsx';
import { LEVELS, geneHighSymptoms } from '../gene.js';
import './ai.css';

// 기록 대화로 저장된 일기 = 대화 하나
const chats = (s) => s.records.filter((r) => r.type === 'diary' && r.source === 'chat').sort((a, b) => new Date(b.at) - new Date(a.at));
// 제목은 내가 한 말(첫 대답) 그대로: 앱이 '미루기' 같은 명사로 판정하지 않게. 키워드는 아래 줄에 따로 보인다
export const chatTitle = (r) => {
  const own = (r.summary || '').trim();
  // 칩으로만 답하면 첫 대답이 매일 같아서, 고른 때('하루 종일')를 붙여 날마다 구분되게
  if (own) return `${own.length > 28 ? `${own.slice(0, 28)}…` : own}${r.when ? `${sep()}${r.when}` : ''}`;
  const k = (r.keywords || []).filter((x) => x !== '일상 기록');
  return k.length ? k.slice(0, 3).map(tr).join(sep()) : (r.text || '').slice(0, 24);
};
const whenLabel = (at) => {
  const d = Math.round((fromKey(dayKey()) - fromKey(dayKey(new Date(at)))) / 864e5);
  return d === 0 ? t('오늘') : d === 1 ? t('어제') : fmtMD(new Date(at));
};

const KINDS = [
  { id: 'record', icon: 'pencil', ko: '오늘 있었던 일 기록하기', sub: '키워드를 눌러 답하면 오늘의 마음이 정리돼요', open: () => go('talk') },
  { id: 'mmti', icon: 'help', ko: '내 MMTI 결과 물어보기', sub: '작동 유형과 4축 코드를 쉬운 말로 설명해요', open: () => go('aiAsk', { kind: 'mmti' }) },
  { id: 'records', icon: 'chart', ko: '내 기록 물어보기', sub: '처지는 시간, 잠, 약 먹은 날을 기록으로 답해요', open: () => go('aiAsk', { kind: 'records' }) },
];

function AiHome() {
  const s = useStore();
  const name = s.account?.nickname;
  const recent = chats(s).slice(0, 5);
  // AI가 이미 답을 찾아 둔 질문: 근거가 된 날이 있는 것만 (답이 '아직 없어요'인 질문은 올리지 않는다)
  const a = analyze(s, 30);
  const found = ['crash', 'med', 'sleep'].map((id) => {
    const ans = recordAnswer(id, a, s);
    const n = new Set([...(ans.days || []), ...(ans.groups || []).flatMap((g) => g.days)]).size;
    return { id, q: ASKS.records.find((x) => x.id === id).q, n };
  }).filter((x) => x.n > 0);
  return (
    <Screen tab="ai" header={<AppHeader />}>
      <div className="col g16 pt16 pb24">
        <span className="col g4">
          <span className="h2">{name ? t('{name}님, 무엇을 이야기할까요?', { name }) : t('무엇을 이야기할까요?')}</span>
          <span className="small">{t('질문에 답하다 보면 오늘의 나를 알아차리게 돼요.')}</span>
        </span>
        {/* 왜 AI 인가: 떠올려 답하면 어긋나기 쉬운 것(ADHD 성인의 회상 자기평가 어긋남, Butzbach 2021)을
            따로 누른 한 번 탭 기록을 이어서 찾는다. 분석은 기기 안 규칙으로만 (학습 · 전송 없음) */}
        <div className="card col g12">
          <span className="col g4">
            <span className="b" style={{ fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{t('기억으로는 안 보이는 연결을 찾아요')}</span>
            <span className="small">{t('약 먹은 시각, 기분, 잠처럼 따로 누른 기록을 AI가 이어 봐요. 지난 일을 떠올려 답하면 어긋나기 쉬워서, 그때그때 남긴 기록으로만 답해요.')}</span>
          </span>
          {found.length ? found.map((x) => (
            <button key={x.id} type="button" className="lrow" style={{ minHeight: 56, margin: '0 -20px', padding: '0 20px' }} onClick={() => go('aiAsk', { kind: 'records', ask: x.id })}>
              <span className="grow col g4" style={{ textAlign: 'left' }}>
                <span className="b">{t(x.q)}</span>
                <span className="small">{t('기록 {n}일을 이어서 답을 찾아 뒀어요', { n: x.n })}</span>
              </span>
              <span className="caret"><Icon name="caret" size={16} /></span>
            </button>
          )) : <span className="small b" style={{ color: 'var(--ink2)' }}>{t('기록이 3일 쌓이면 여기에 찾은 답이 생겨요')}</span>}
          <span className="tiny rowx g4"><Icon name="lock" size={14} color="var(--muted)" />{t('분석은 이 휴대폰 안에서만 해요. 내 기록을 AI 학습에 쓰지 않아요.')}</span>
        </div>
        <div className="col g12">
          {KINDS.map((k) => (
            <button key={k.id} type="button" className="card aikind" onClick={k.open}>
              <span className="aikind-ico"><Icon name={k.icon} size={22} color="var(--teal)" /></span>
              <span className="grow col g4">
                <span className="b" style={{ fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{t(k.ko)}</span>
                <span className="small">{t(k.sub)}</span>
              </span>
              <Icon name="caret" size={16} color="var(--faint)" />
            </button>
          ))}
        </div>
        <span className="label mt8">{t('최근 대화')}</span>
        {recent.length ? (
          <div className="col" style={{ margin: '-8px -24px 0' }}>
            {recent.map((r) => (
              <button key={r.id} type="button" className="lrow" style={{ minHeight: 68 }} onClick={() => go('aiSummary', { id: r.id })}>
                <span className="grow col g4">
                  <span>{chatTitle(r)}</span>
                  <span className="small">{t('기록 대화')}{sep()}{r.report ? t('리포트에 붙임') : t('기록으로 저장됨')}</span>
                </span>
                <span className="val">{whenLabel(r.at)}</span>
                <span className="caret"><Icon name="caret" size={16} /></span>
              </button>
            ))}
          </div>
        ) : (
          <span className="small">{t('아직 대화가 없어요. 오늘 있었던 일을 이야기해 보세요.')}</span>
        )}
        <div className="card flat small">{t('AI는 진단, 처방, 복용량 판단을 하지 않아요. 급한 상황에서는 의료진과 상의해 주세요.')}</div>
      </div>
    </Screen>
  );
}
AiHome.label = 'AI · 상담 홈';

// ---------- 물어보기 (정해진 질문 → 내 기록 · 설문 결과로 계산한 답) ----------
const ASKS = {
  records: [
    { id: 'crash', q: '약 먹고 언제 처져요?' },
    { id: 'sleep', q: '잠이 부족한 날은 어때요?' },
    { id: 'med', q: '약 먹은 날은 뭐가 달라요?' },
    { id: 'visit', q: '진료 때 뭘 말하면 좋을까요?' },
  ],
  mmti: [
    { id: 'group', q: '내 작동 유형은 무슨 뜻이에요?' },
    { id: 'code', q: '4축 코드는 뭘 말해요?' },
    { id: 'tip', q: '가장 먼저 해 볼 만한 건 뭐예요?' },
    { id: 'others', q: '다른 유형도 있어요?' },
    { id: 'gene', q: '유전자 결과는 뭘 말해요?', gene: true }, // 결과가 있는 사람에게만
  ],
};

function recordAnswer(id, a, s) {
  // 진료 질문: 다른 질문처럼 대화 안에서 답한다 (리포트와 같은 규칙으로 고른 질문 3개 + 리포트 보기)
  if (id === 'visit') {
    const qs = visitSummary(s, 30).questions.slice(0, 3).map(fmtQuestion);
    return { text: qs.length ? t('진료 때 이렇게 물어보면 좋아요.') : t('아직 기록에서 고른 질문이 없어요. 리포트에서 기록을 한눈에 볼 수 있어요.'), list: qs, more: { ko: '리포트 보기', go: () => go('visitReport') } };
  }
  if ((id === 'crash' || id === 'med') && !s.med) return { text: t('약을 먼저 등록하면 약 먹은 날을 기준으로 볼 수 있어요.'), more: { ko: '약 등록하기', go: () => go('medEdit') } };
  if (!a.enough) return { text: t('기록이 3일 이상 쌓이면 답할 수 있어요. 기분 하나만 골라도 돼요.') };
  if (id === 'crash') {
    if (!a.crash.length) return { text: t("약 먹은 날 '지침' · '힘듦' · '머리가 멍해요'를 남기면 계산할 수 있어요. 기록 대화로 남겨도 돼요.") };
    const when = a.crashWindow ? ` ${t('처진 기록은 {w}에 가장 많았어요.', { w: hourRange(a.crashWindow.from, a.crashWindow.to) })}` : '';
    const d = crashSpan(a); // 분 단위 평균 대신 시간 범위
    return { text: `${t('약 먹고 {d}쯤 뒤에 처졌어요.', { d })}${when}\n${crashNote(a)}`, days: a.crash.map((c) => c.day) };
  }
  // 근거 칩(days)은 문장에 나온 숫자와 같은 목록에서 뽑는다
  if (id === 'sleep') {
    if (!a.sleep.lack) return { text: t("아직 '잠이 부족했어요' 기록이 없어요.") };
    if (!a.sleep.lackProc) return { text: t("잠이 부족한 {n}일에는 '미루기'가 함께 나오지 않았어요.", { n: a.sleep.lack }), days: a.sleep.days };
    return { text: t("잠이 부족한 {n}일 중 {m}일은 '미루기'도 함께 있었어요. 잘 잔 날은 {w}일 중 {v}일이었어요.", { n: a.sleep.lack, m: a.sleep.lackProc, w: a.sleep.well, v: a.sleep.wellProc }), days: a.sleep.procDays };
  }
  // 나의 변화와 같은 기준: 여러 약이면 기준 약 먹은 날 vs 안 먹은 날, 처진 날 수
  const med = medLabel(a);
  if (!a.med.on || !a.med.off) return { text: t('{med} 먹은 날과 안 먹은 날이 모두 있어야 비교할 수 있어요.', { med }) };
  const miss = missLine(a);
  return {
    text: `${t('처진 날이 {med} 먹은 날은 {n}일 중 {m}일, 안 먹은 날은 {x}일 중 {y}일이었어요.', { med, n: a.med.on, m: a.med.onLow, x: a.med.off, y: a.med.offLow })}${miss ? `\n${miss}${getState().locale === 'ja' ? '。' : '.'}` : ''}`,
    note: t('안 먹은 날에는 복용 예정이 없던 날도 들어가요'), // 나의 변화 카드와 같은 안내
    groups: [{ label: t('{med} 먹은 날 중 처진 날', { med }), days: a.med.onLowDays }, { label: t('안 먹은 날 중 처진 날'), days: a.med.offLowDays }],
  };
}

function mmtiAnswer(id, s) {
  const m = mmti(s.survey.asrs, s.survey.concern);
  const g = groupById(m.group);
  if (id === 'group') return { text: `${t('{g}이에요.', { g: t(g.ko) })} ${t(g.desc)}`, more: { ko: 'MMTI 결과 보기', go: () => go('mmtiResult') } };
  // '산만형 · 과부하형' 같은 이름은 딱지처럼 들려서, 축마다 '어떤 편인지'를 풀어 쓴 한 줄로 답한다
  if (id === 'code') return { text: m.axes.map((x) => (x.mid ? `${t(x.ko)}${sep()}${t('가운데')}` : `${t(x.ko)} ${x.letter}${sep()}${t(AXIS_PLAIN[x.score >= 60 ? x.hi : x.lo])}`)).join('\n') + `\n${t('4가지 축에서 어느 쪽에 가까운지를 글자 하나씩으로 줄인 거예요.')}` };
  if (id === 'tip') {
    const top = answerTips(s.survey.asrs)[0];
    if (!top) return { text: t('자주 겪는다고 답한 어려움은 없었어요. 기록을 남기면 실제 패턴을 찾아 드려요.') };
    return { text: `${t("'{f}' 겪는다고 답한 '{issue}'부터 볼게요.", { f: t(FREQ[top.v].ko), issue: t(ASRS_TIPS[top.i].issue) })} ${t(top.tip)}` };
  }
  if (id === 'gene') {
    const list = fmtList(geneHighSymptoms().map((x) => `${t(x.ko)}${paren(t(LEVELS[x.level])).trimStart()}`));
    return { text: t('유전자 검사에서는 {list} 항목이 높은 쪽으로 나왔어요. 진단이 아니라, 내 기록을 이해하는 참고예요.', { list }), more: { ko: '유전 지표 보기', go: () => go('mmtiDetail', { tab: 'gene' }) } };
  }
  return { text: fmtList(GROUPS.map((x) => `${t(x.ko)}${x.id === m.group ? paren(t('나')) : ''}`)), more: { ko: '6개 작동 유형 둘러보기', go: () => go('mmtiGroups') } };
}

const askedMemo = {};
const AXIS_PLAIN = {
  '집중형 F': '한 가지에 오래 머무는 편이에요', '산만형 S': '관심이 여러 곳으로 옮겨 가는 편이에요',
  '차분형 C': '속도가 비교적 일정한 편이에요', '과열형 H': '몸과 마음이 빨리 달아오르는 편이에요',
  '안정형 E': '감정이 비교적 고른 편이에요', '반응형 R': '감정이 크게 오르내리는 편이에요',
  '정돈형 O': '할 일을 나눠서 처리하는 편이에요', '과부하형 L': '할 일이 쌓이면 손이 멈추는 편이에요',
};
function AiAsk({ params }) {
  const s = useStore();
  const kind = params?.kind === 'mmti' ? 'mmti' : 'records';
  // 답 안의 날짜를 눌러 기록을 보고 돌아와도 받은 답이 남게 (ponytail: 모듈 변수. 새로고침하면 어차피 처음부터)
  // params.ask: 그 질문의 답을 연 채로 (AI 홈 '찾아 둔 답' · MMTI 결과 '쉬운 말로 보기'). 전에 받은 답 뒤에 붙인다
  const [asked, setAskedRaw] = useState(() => (params?.ask ? [...(askedMemo[kind] || []).filter((y) => y !== params.ask), params.ask] : askedMemo[kind] || []));
  const setAsked = (v) => { askedMemo[kind] = v; setAskedRaw(v); };
  const a = kind === 'records' ? analyze(s, 30) : null;
  const ready = kind === 'records' || s.survey.done;
  const hasGene = geneStatus(s)?.done && s.geneSeen && s.consents.sensitive !== false && !isChildKit(s);
  const qs = ASKS[kind].filter((x) => !x.gene || hasGene);
  const ask = (x) => setAsked([...asked.filter((y) => y !== x.id), x.id]);
  const answer = (id) => (kind === 'mmti' ? mmtiAnswer(id, s) : recordAnswer(id, a, s));
  return (
    <Screen header={<TopBar title={t(kind === 'mmti' ? '내 MMTI 결과 물어보기' : '내 기록 물어보기')} />} pad={16}>
      <div className="col g12 pt16 pb24">
        <span className="bubble app">{t(kind === 'mmti' ? '설문 결과를 쉬운 말로 풀어 드릴게요. 궁금한 걸 눌러 보세요.' : '최근 30일 기록만 보고 답해요. 궁금한 걸 눌러 보세요.')}</span>
        {!ready ? (
          <>
            <span className="bubble app">{t('설문을 마치면 답할 수 있어요.')}</span>
            <Btn onClick={() => go('survey', { step: 'intro' })}>{t('설문 이어서 하기')}</Btn>
          </>
        ) : asked.map((id) => {
          const ans = answer(id);
          return (
            <div key={id} className="col g8 rise">
              <span className="bubble me">{t(ASKS[kind].find((x) => x.id === id).q)}</span>
              <span className="bubble app" style={{ whiteSpace: 'pre-line' }}>{ans.text}</span>
              {ans.list?.map((x) => <span key={x} className="bubble app">{x}</span>)}
              {ans.note && <span className="tiny">{ans.note}</span>}
              {/* 근거 칩: 묶음이 둘이면(약 먹은 날 · 안 먹은 날) 따로 이름을 붙인다 */}
              {(ans.groups || [{ days: ans.days || [] }]).filter((g) => g.days.length).map((g, gi) => (
                <div key={gi} className="rowx wrap g6" style={{ alignItems: 'center' }}>
                  <span className="tiny">{g.label || (g.days.length > 5 ? t('근거가 된 날 {n}일 중 최근 5일', { n: g.days.length }) : t('근거가 된 날 {n}일', { n: g.days.length }))}</span>
                  {g.days.slice(-5).map((k) => <Chip key={k} onClick={() => go('records', { day: k })}>{fmtMD(fromKey(k))}</Chip>)}
                </div>
              ))}
              {ans.more && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={ans.more.go}>{t(ans.more.ko)}</button>}
            </div>
          );
        })}
        {ready && (
          <div className="rowx wrap g8 mt8">
            {qs.map((x) => <Chip key={x.id} on={asked.at(-1) === x.id} onClick={() => ask(x)}>{t(x.q)}</Chip>)}
          </div>
        )}
        <span className="tiny mt8">{t('AI는 진단, 처방, 복용량 판단을 하지 않아요. 급한 상황에서는 의료진과 상의해 주세요.')}</span>
      </div>
    </Screen>
  );
}
AiAsk.label = 'AI · 물어보기';

// ---------- 대화 요약 (목업 AI-03) ----------
function AiSummary({ params }) {
  const s = useStore();
  const r = s.records.find((x) => x.id === params?.id);
  const [full, setFull] = useState(false);
  if (!r) return <Screen header={<TopBar title={t('대화 요약')} />}><span className="sub pt16">{t('지운 대화예요.')}</span></Screen>;
  const mood = r.mood && moodById(r.mood);
  // 제목이 첫 대답이라 목록 첫 줄에 같은 말을 또 쓰지 않는다
  const lines = r.notes?.length ? [...r.notes.filter((x, i) => !(i === 0 && x === r.summary)), mood && t('기분은 {m}(으)로 남겼어요', { m: t(mood.short) })].filter(Boolean) : [
    r.summary || r.text.split(/[.!?。\n]/)[0],
    r.keywords?.length > 0 && t('{k} 이야기가 나왔어요', { k: fmtList(r.keywords.map(tr)) }),
    mood && t('기분은 {m}(으)로 남겼어요', { m: t(mood.short) }),
  ].filter(Boolean);
  const msgs = r.msgs || [{ from: 'me', text: r.text }];
  const day = dayKey(new Date(r.at));
  const del = () => { removeRecord(r.id); toast(t('대화를 지웠어요')); back(); };
  return (
    <Screen
      header={<TopBar title={t('대화 요약')} />}
      // 버튼 하나: 들어온 곳(홈 · AI 탭)으로 돌아간다. 기록 보기는 아래 '기록에 저장됨' 줄에 있다
      footer={<Btn onClick={() => (getState().nav.length > 1 ? back() : reset('home'))}>{t('확인')}</Btn>}
    >
      <div className="col g16 pt16 pb24">
        <span className="col g4">
          <span className="small">{fmtMDW(new Date(r.at))}{sep()}{t('기록 대화')}</span>
          <span className="h2">{chatTitle(r)}</span>
        </span>
        <div className="card col g8">
          <span className="small b em">{t('오늘 알아차린 것')}</span>
          {lines.map((x) => <span key={x}>{getState().locale === 'ja' ? '・' : '· '}{x}</span>)}
        </div>
        <span className="label mt8">{t('이 대화로 한 일')}</span>
        <div className="col" style={{ margin: '-8px -24px 0' }}>
          <button type="button" className="lrow" style={{ minHeight: 68 }} onClick={() => go('records', { day })}>
            <span className="grow col g4">
              <span>{t('{d} 기록에 저장됨', { d: whenLabel(r.at).replace(/^(Today|Yesterday)$/, (w) => w.toLowerCase()) /* en: "Saved to today's log" */ })}</span>
              <span className="small">{[mood && `${t('기분')}${{ ja: '：', en: ': ' }[getState().locale] || ' '}${t(mood.short)}`, r.keywords?.length > 0 && fmtList(r.keywords.slice(0, 3).map(tr))].filter(Boolean).join(sep())}</span>
            </span>
            <span className="val">{t('보기')}</span>
            <span className="caret"><Icon name="caret" size={16} /></span>
          </button>
          <label className="lrow" style={{ minHeight: 68, cursor: 'pointer' }}>
            <span className="grow col g4">
              <span>{t('한 달 리포트에 붙이기')}</span>
              <span className="small">{t('진료 때 직접 보여줄 수 있어요. 자동으로 보내지 않아요.')}</span>
            </span>
            <Switch checked={r.report} label={t('한 달 리포트에 붙이기')} onChange={(v) => updateRecord(r.id, { report: v })} />
          </label>
          <button type="button" className="lrow" onClick={() => setFull(!full)} aria-expanded={full}>
            <span className="grow">{t('대화 전체 보기')}</span>
            <span className="caret" style={{ transform: full ? 'rotate(90deg)' : undefined }}><Icon name="caret" size={16} /></span>
          </button>
          {full && (
            <div className="col g8" style={{ padding: '4px 24px 12px' }}>
              {msgs.map((m, i) => <span key={i} className={`bubble ${m.from}`}>{m.text}</span>)}
            </div>
          )}
          <button type="button" className="lrow" onClick={del}>
            <span className="grow" style={{ color: 'var(--red)' }}>{t('이 대화 지우기')}</span>
            <span className="caret"><Icon name="caret" size={16} /></span>
          </button>
        </div>
        <div className="card flat small">{t('요약은 대화 내용을 줄인 것이에요. 원인을 판단하거나 진단하지 않아요.')}</div>
      </div>
    </Screen>
  );
}
AiSummary.label = 'AI · 대화 요약';

export default { ai: AiHome, aiAsk: AiAsk, aiSummary: AiSummary };
