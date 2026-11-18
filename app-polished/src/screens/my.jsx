// MY 탭과 설정 · 계정 화면. 표시 값은 모두 state에서 계산한다.
import { useState } from 'react';
import { back, go, logout, merge, reset, set, setMeds, toast, updateAccount, useStore, withdraw } from '../store.js';
import { fmtDate, fmtDateW, fmtMD, fmtMDY, fmtRange, fmtTime, fmtYM, sep, t } from '../i18n.js';
import { BASE_MOODS, NICK_RE, analyze, dayKey, diffDays, fromKey, groupById, medsOf, mmti, recordDays } from '../logic.js';
import { PROFILES } from '../profiles.js';
import { childName, geneStatus, isChildKit, openGene, planActive, planById, planEnd } from './membership.jsx';
import { PROVIDERS, TERMS } from './auth.jsx';
import { AppHeader, Banner, Btn, Dialog, Field, Icon, Row, Screen, Sheet, Switch, SwitchRow, TimeWheel, TopBar, img, shareText } from '../ui.jsx';

const medShort = (m) => `${(m?.name || '').split('(')[0].trim()} ${m?.dose || ''}`.trim();
const Group = ({ children }) => <div className="lgroup">{children}</div>;
// 로그인 수단 이름: 아이디 · 카카오 · Apple · Google · LINE
const provider = (a) => (a?.provider === 'id' ? t('아이디') : t(PROVIDERS[a?.provider]?.name || 'Google'));

// ---------- MY ----------
function My() {
  const s = useStore();
  const [lang, setLang] = useState(false);
  const a = s.account;
  if (!a) {
    return (
      <Screen tab="my" header={<AppHeader />}>
        <div className="col g16 pt24 center" style={{ alignItems: 'center' }}>
          <Icon name="user" size={40} color="var(--faint)" />
          <span className="h3">{t('로그인하면 내 기록을 볼 수 있어요')}</span>
          <Btn onClick={() => reset('login')}>{t('로그인')}</Btn>
        </div>
      </Screen>
    );
  }
  const group = s.survey.done ? groupById(mmti(s.survey.asrs, s.survey.concern).group) : null;
  const tests = (s.kit && s.kit.for !== 'child' ? 1 : 0) + (s.survey.done ? 1 : 0); // 자녀 키트는 내 검사로 세지 않는다
  const stat = (label, val, unit) => <span>{t(label)} <b style={{ color: 'var(--ink)', fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{val}</b>{unit && t(unit)}</span>;
  return (
    <Screen
      tab="my"
      pad={0}
      header={<AppHeader />}
      overlay={lang && (
        <Sheet onClose={() => setLang(false)} label={t('언어')}>
          <span className="h3">{t('언어')}</span>
          <div className="col g8 mt16">
            {Object.entries(PROFILES).map(([k, p]) => (
              <button key={k} className="opt" aria-pressed={s.locale === k} onClick={() => { set({ locale: k }); setLang(false); }}>
                <span>{p.flag}</span><span className="grow">{{ ko: '한국어', en: 'English', ja: '日本語' }[k]}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    >
      <div className="rowx g20" style={{ padding: '8px 20px 24px' }}>
        <span style={{ width: 76, height: 76, borderRadius: 38, background: 'var(--teal-soft)', display: 'grid', placeItems: 'center', fontSize: 24, fontWeight: 600, color: 'var(--teal-ink)', flex: 'none', lineHeight: '33px', letterSpacing: '-0.03em' }}>{(a.nickname || '?').trim().charAt(0)}</span>
        <span className="col g8">
          <span style={{ fontSize: 18, fontWeight: 600, lineHeight: '26px', letterSpacing: '-0.02em' }}>{a.nickname}</span>
          <span className="rowx wrap g16" style={{ fontSize: 14, color: 'var(--muted)', lineHeight: '21px', letterSpacing: '-0.01em' }}>
            {stat('기록한 날', recordDays(s).length, '일')}
            {stat('검사', tests, '회')}
            {isChildKit(s) && stat('자녀 검사', 1, '회')}
            {stat('유형', group ? t(group.ko) : '—')}
          </span>
        </span>
      </div>
      <div className="list pb24">
        <Group>{t('기록 · 리포트')}</Group>
        <Row label={t('내 약 관리')} value={s.med ? (medsOf(s).length > 1 ? t('{med} 외 {n}개', { med: medShort(s.med), n: medsOf(s).length - 1 }) : medShort(s.med)) : t('등록 안 함')} onClick={() => go('medEdit')} />
        <Row label={t('다음 진료일')} value={s.visit ? fmtMD(fromKey(s.visit.date)) : t('없음')} onClick={() => go('visit')} />
        <Row label={t('진료 준비 리포트')} value={t('최근 30일')} onClick={() => go('visitReport')} />
        <Row label={t('리포트 보관함')} onClick={() => go('reports')} />
        <Group>{t('검사 · 데이터')}</Group>
        <Row label={t('검사 이력')} onClick={() => go('testHistory')} />
        {isChildKit(s) && geneStatus(s)?.done && <Row label={t('{name} 유전자 결과', { name: childName(s) })} onClick={() => openGene(s)} />}
        <Row label={t('내 플랜')} value={planActive(s) ? t('{plan} · {date}까지', { plan: t(planById(s.plan.id).ko), date: fmtMDY(planEnd(s)) }) : t('무료')} onClick={() => go('plans')} />
        <Row label={t('개인 데이터 · 동의')} onClick={() => go('dataConsent')} />
        <Group>{t('설정')}</Group>
        <Row label={t('알림 설정')} onClick={() => go('alarms')} />
        <Row label={t('언어')} value={{ ko: '한국어', en: 'English', ja: '日本語' }[s.locale]} onClick={() => setLang(true)} />
        <Row label={t('계정 정보')} value={provider(a)} onClick={() => go('account')} />
      </div>
    </Screen>
  );
}
My.label = 'MY';

// ---------- 다음 진료일 ----------
function Visit() {
  const s = useStore();
  const [v, setV] = useState(s.visit || { date: '', time: '', remind: true });
  const today = dayKey();
  const d = v.date ? diffDays(fromKey(v.date), new Date()) : null;
  const save = () => {
    set({ visit: { ...v, time: v.time || null } });
    toast(t('{date} 진료일을 저장했어요', { date: fmtMD(fromKey(v.date)) }));
    back();
  };
  return (
    <Screen header={<TopBar title={t('다음 진료일')} />} footer={<Btn disabled={!v.date || v.date < today} onClick={save}>{t('저장')}</Btn>}>
      <div className="col g24 pt16 pb24">
        <Field label={t('날짜')} required count={d != null && d >= 0 ? (s.locale !== 'ko' ? (d === 0 ? t('오늘') : t('{n}일 남음', { n: d })) : d === 0 ? 'D-DAY' : `D-${d}`) : null}>
          <label className="input rowx between" style={{ position: 'relative', cursor: 'pointer' }}>
            <span style={{ color: v.date ? 'var(--ink)' : 'var(--faint)' }}>{v.date ? fmtDateW(fromKey(v.date)) : t('날짜를 골라 주세요')}</span>
            <Icon name="calendar" size={20} color="var(--muted)" />
            <input type="date" aria-label={t('날짜')} min={today} value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} onClick={(e) => e.currentTarget.showPicker?.()}
              style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'pointer' }} />
          </label>
        </Field>
        <Field label={t('시간 (선택)')}>
          <input type="time" className="input" value={v.time || ''} onChange={(e) => setV({ ...v, time: e.target.value })} />
        </Field>
        <div className="card flat" style={{ padding: 0 }}>
          <SwitchRow title={t('하루 전에 알려 주기')} desc={t('전날 오후 8시에 알림이 와요')} checked={v.remind} onChange={(remind) => setV({ ...v, remind })} />
        </div>
        <div className="note"><Icon name="clipboard" size={18} />{t('진료일 전에 \'나를 설명하는 기록\'을 미리 만들어 둘게요.')}</div>
        {s.visit && <button className="small" style={{ alignSelf: 'center', color: 'var(--red)', padding: 8 }} onClick={() => { set({ visit: null }); toast(t('진료일을 지웠어요')); back(); }}>{t('진료일 지우기')}</button>}
      </div>
    </Screen>
  );
}
Visit.label = '다음 진료일';

// ---------- 리포트 보관함 ----------
const monthOf = (r) => dayKey(new Date(r.at)).slice(0, 7);
const monthDate = (m) => fromKey(`${m}-01`);
function monthReports(s) {
  const months = [...new Set(s.records.map(monthOf))].sort().reverse();
  return months.map((m) => {
    const days = recordDays({ records: s.records.filter((r) => monthOf(r) === m) });
    return { kind: 'month', m, days, from: days[0], to: days.at(-1) };
  });
}
function Reports() {
  const s = useStore();
  const list = monthReports(s);
  const items = [...list.map((r) => ({
    key: r.m, sort: r.to, title: t('나를 설명하는 기록 · {month}', { month: fmtYM(monthDate(r.m)) }),
    sub: `${fmtRange(fromKey(r.from), fromKey(r.to))}${sep()}${t('기록 {n}일', { n: r.days.length })}`, open: () => go('report', { month: r.m }),
  })), ...(s.survey.done ? [{ key: 'mmti', sort: (s.survey.doneAt || s.account?.joinedAt) ? dayKey(new Date(s.survey.doneAt || s.account.joinedAt)) : '', title: t('MMTI 설문 결과'), sub: (s.survey.doneAt || s.account?.joinedAt) ? fmtMD(s.survey.doneAt || s.account.joinedAt) : '', open: () => go('mmtiResult') }] : [])]
    .sort((a, b) => (b.sort > a.sort ? 1 : -1));
  return (
    <Screen header={<TopBar title={t('리포트 보관함')} />} pad={0}>
      {items.length ? (
        <div className="col pb24">
          <span className="small" style={{ padding: '8px 20px' }}>{t('모두 {n}개 · 최근 것부터', { n: items.length })}</span>
          {items.map((x) => (
            <button key={x.key} className="lrow" style={{ minHeight: 72 }} onClick={x.open}>
              <Icon name="file" size={22} color="var(--teal)" />
              <span className="grow col g4"><span className="b">{x.title}</span><span className="small">{x.sub}</span></span>
              <span className="link">{t('보기')}</span>
            </button>
          ))}
          <span className="tiny center" style={{ padding: 16 }}>{t('열어 본 뒤 파일로 저장하거나 보낼 수 있어요.')}</span>
        </div>
      ) : (
        <div className="col g12 pt24 center pad" style={{ alignItems: 'center' }}>
          <Icon name="file" size={40} color="var(--faint)" />
          <span className="h3">{t('아직 리포트가 없어요')}</span>
          <span className="sub">{t('기록을 남기면 한 달마다 리포트가 만들어져요.')}</span>
        </div>
      )}
    </Screen>
  );
}
Reports.label = '리포트 보관함';

// 한 달 리포트 (읽기 전용)
function Report({ params }) {
  const s = useStore();
  const m = params.month || dayKey().slice(0, 7);
  const recs = s.records.filter((r) => monthOf(r) === m);
  const a = analyze({ ...s, records: recs }, null);
  const kw = {};
  recs.forEach((r) => (r.keywords || []).forEach((k) => { kw[k] = (kw[k] || 0) + 1; }));
  const topKw = Object.entries(kw).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const title = t('나를 설명하는 기록 · {month}', { month: fmtYM(monthDate(m)) });
  const share = async () => {
    const text = `${title}\n${t('기록 {n}일', { n: a.dayKeys.length })}${sep()}${t('약 먹은 날 {n}일', { n: a.med.on })}`;
    shareText(title, text);
  };
  return (
    <Screen header={<TopBar title={t('리포트')} />} footer={<Btn kind="secondary" onClick={share}><Icon name="share" size={18} />{t('공유 · 저장')}</Btn>}>
      <div className="col g16 pt16 pb24">
        <span className="h2">{title}</span>
        <span className="small">{a.dayKeys.length ? fmtRange(fromKey(a.dayKeys[0]), fromKey(a.dayKeys.at(-1)), true) : ''}{sep()}{t('기록 {n}일', { n: a.dayKeys.length })}</span>
        <div className="card col g12">
          <span className="h3">{t('기분 분포')}</span>
          {BASE_MOODS.map((md) => {
            const x = a.moodDist.find((d) => d.id === md.id);
            return (
              <div key={md.id} className="rowx g8">
                <img src={img(md.img)} alt="" width="22" height="22" />
                <span style={{ width: 52 }} className="small">{t(md.short)}</span>
                <span className="grow" style={{ height: 8, borderRadius: 4, background: 'var(--fill)' }}><span style={{ display: 'block', height: 8, borderRadius: 4, width: `${x.pct}%`, background: 'var(--teal)' }} /></span>
                <span className="small" style={{ width: 36, textAlign: 'right' }}>{x.pct}%</span>
              </div>
            );
          })}
        </div>
        <div className="card col g8">
          <span className="h3">{t('복약')}</span>
          <span className="sub">{t('약 먹은 날 {n}일', { n: a.med.on })}{sep()}{t('안 먹은 날 {n}일', { n: a.med.off })}</span>
        </div>
        {a.topPhrases.length > 0 && (
          <div className="card col g8">
            <span className="h3">{t('자주 남긴 말')}</span>
            {a.topPhrases.map((p) => <span key={p.ko} className="rowx between sub"><span>{t(p.ko)}</span><span>{t('{n}번', { n: p.n })}</span></span>)}
          </div>
        )}
        {topKw.length > 0 && (
          <div className="card col g8">
            <span className="h3">{t('글에서 찾은 키워드')}</span>
            <div className="rowx wrap g6">{topKw.map(([k, n]) => <span key={k} className="chip static">{t(k)} <span className="cnt">{n}</span></span>)}</div>
          </div>
        )}
        <span className="tiny">{t('진단이 아니에요. 내가 남긴 기록을 정리한 거예요.')}</span>
      </div>
    </Screen>
  );
}
Report.label = '월간 리포트';

// ---------- 알림 설정 ----------
function Alarms() {
  const s = useStore();
  const [ask, setAsk] = useState(false);
  const off = s.sim.notifOff;
  const al = (k) => (v) => merge('alarms', { [k]: v });
  const sw = (title, desc, checked, onChange, dis) => <SwitchRow title={title} desc={desc} checked={checked} onChange={onChange} disabled={off || dis} />;
  return (
    <Screen
      header={<TopBar title={t('알림 설정')} />}
      pad={0}
      overlay={ask && (
        <Dialog title={t('마케팅 정보 수신에 동의할까요?')} desc={t('공지 · 이벤트 알림을 받으려면 동의가 필요해요.\n개인 데이터 · 동의에서 언제든 끌 수 있어요.')} onClose={() => setAsk(false)}
          actions={[{ label: t('취소'), kind: 'secondary', run: () => setAsk(false) }, { label: t('동의하기'), run: () => { merge('consents', { marketing: true }); merge('alarms', { marketing: true }); setAsk(false); } }]} />
      )}
    >
      {off && (
        <div className="pad pt16">
          <Banner tone="orange" icon="bell" action={t('설정 열기')} onAction={() => { merge('sim', { notifOff: false }); toast(t('이전 선택을 그대로 되살렸어요')); }}>
            {t('휴대폰 설정에서 CURATIO 알림이 꺼져 있어요. 켜야 아래 알림을 받을 수 있어요.')}
          </Banner>
        </div>
      )}
      <div className="list pb24">
        <Group>{t('복약')}</Group>
        {s.med ? (
          <>
            <div className="lrow" style={{ minHeight: 68, paddingRight: 20 }}>
              <button type="button" className="grow col g4" style={{ textAlign: 'left', minHeight: 56, justifyContent: 'center' }} onClick={() => go('alarmTime')} disabled={off}>
                <span style={{ fontWeight: 500 }}>{t('복약 알림')}</span><span className="small">{medShort(s.med)}{sep()}{fmtTime(s.med.time)} ›</span>
              </button>
              <Switch checked={s.alarms.med} onChange={al('med')} label={t('복약 알림')} disabled={off} />
            </div>
            {/* 복약 알림이 꺼져 있으면 다시 알림도 쓸 수 없다 */}
            {sw(t('다시 알림'), t('\'아직이요\'를 누르면 한 번 더 알려요'), s.alarms.snooze && s.alarms.med, al('snooze'), !s.alarms.med)}
            {/* 기본은 숨김: 잠금화면에 약 이름이 뜨면 복용 사실이 드러날까 봐 알림을 통째로 끄게 된다 */}
            {sw(t('알림에 약 이름 보이기'), t('끄면 잠금화면에 \'오늘 약\'으로만 보여요'), s.alarms.hideName === false, (v) => merge('alarms', { hideName: !v }), !s.alarms.med)}
            {/* 처지는 순간을 시각과 함께 남기게: 약 설명서의 효과 유지 시간이 지날 때 기분을 한 번 묻는다 (홈 복약 카드 FadeAsk 와 같은 시각) */}
            {/* 앱을 열지 않고 먹었어요 · 약효가 줄 때 기분을 누르는 위젯 (미리보기) */}
            <Row label={t('홈 화면 위젯')} sub={t('앱을 열지 않고 먹었어요 · 기분을 바로 남겨요')} onClick={() => go('widget')} />
            {sw(t('약효가 줄 때 기분 묻기'), t('약 설명서 기준으로 약효가 줄어드는 때에 한 번만 물어요'), s.alarms.fade !== false, al('fade'))}
          </>
        ) : (
          <Row label={t('약을 먼저 등록해 주세요')} onClick={() => go('medEdit')} />
        )}
        <Group>{t('도착 알림')}</Group>
        {/* 키트가 없으면 꺼진 채로 두고, 등록하면 저장해 둔 선택대로 켜진다 */}
        {sw(t('유전자 검사 결과 도착'), s.kit ? t('결과가 나오면 바로 알려요') : t('키트를 등록하면 켜져요'), !!s.kit && s.alarms.dnaResult, al('dnaResult'), !s.kit)}
        {sw(t('진료 3일 전 리포트 준비'), t('MY에 입력한 진료일 기준'), s.alarms.clinicReport, al('clinicReport'))}
        {sw(t('월요일 주간 요약'), t('지난주 기록을 정리해서 알려요'), s.alarms.weeklySummary, al('weeklySummary'))}
        <Group>{t('기타')}</Group>
        {sw(t('기록이 뜸할 때'), t('이틀 · 닷새 기록이 없으면 한 번씩, 밤 9시 전에만 알려요'), s.alarms.miss !== false, al('miss'))}
        {sw(t('AI 제안 받기'), t('홈에서 기록을 보고 해 볼 것을 하나 제안해요'), !s.suggestionsOff, (v) => set({ suggestionsOff: !v }))}
        {sw(t('공지 · 이벤트'), s.consents.marketing ? null : t('마케팅 정보 수신 동의가 필요해요'), s.alarms.marketing && s.consents.marketing, (v) => (v && !s.consents.marketing ? setAsk(true) : al('marketing')(v)))}
        <span className="tiny" style={{ padding: '16px 20px' }}>{t('휴대폰 설정에서 알림이 꺼져 있으면 받을 수 없어요')}</span>
      </div>
    </Screen>
  );
}
Alarms.label = '알림 설정';

function AlarmTime() {
  const s = useStore();
  const [time, setTime] = useState(s.med?.time || '08:00');
  if (!s.med) return <Screen header={<TopBar title={t('복약 알림 시간')} />}><div className="pt24"><Btn onClick={() => go('medEdit')}>{t('약 등록하기')}</Btn></div></Screen>;
  const save = () => {
    setMeds([{ ...s.med, time }, ...medsOf(s).slice(1)]);
    toast(t('내일부터 {time}에 알려 드릴게요', { time: fmtTime(time) }));
    back();
  };
  return (
    <Screen header={<TopBar />} footer={<Btn disabled={time === s.med.time} onClick={save}>{t('저장')}</Btn>}>
      <div className="col g8 pt16">
        <h1 className="h1 center">{t('복약 알림을 몇 시에 받을까요?')}</h1>
        <p className="sub center">{t('{med} · 바꾸면 내일부터 이 시간에 알려요.', { med: medShort(s.med) })}</p>
        <div className="mt32"><TimeWheel value={time} onChange={setTime} /></div>
      </div>
    </Screen>
  );
}
AlarmTime.label = '복약 알림 시간';

// ---------- 개인 데이터 · 동의 ----------
function downloadData(s) {
  // 열람 요청에 빠짐없이: 함께 먹는 약 · 동의 내역 · 플랜 · 키트도 넣는다
  const data = { exportedAt: new Date().toISOString(), account: s.account, survey: s.survey, meds: medsOf(s), visit: s.visit, consents: s.consents, plan: s.plan, kit: s.kit, records: s.records };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `curatio-data-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function DataConsent() {
  const s = useStore();
  const [dlg, setDlg] = useState(null); // 'sensitive' | 'research' | 'download'
  const child = isChildKit(s) && geneStatus(s)?.done;
  const mail = s.account?.reportEmail || s.account?.email || '';
  const c = (k) => (v) => merge('consents', { [k]: v });
  const close = () => setDlg(null);
  return (
    <Screen
      header={<TopBar title={t('개인 데이터 · 동의')} />}
      pad={0}
      overlay={
        dlg === 'sensitive' ? (
          <Dialog title={t('유전 정보 처리를 끌까요?')} desc={child ? t('끄면 {name} 결과도 앱에서 보이지 않아요.\n검사 결과는 지우지 않고 보관해요.', { name: childName(s) }) : t('끄면 유전 정보를 쓰는 기능이 꺼져요.\n검사 결과는 지우지 않고 보관해요.')} onClose={close}
            actions={[{ label: t('취소'), kind: 'secondary', run: close }, { label: t('끄기'), kind: 'danger', run: () => { merge('consents', { sensitive: false }); close(); } }]} />
        ) : dlg === 'research' ? (
          <Dialog title={t('연구 활용에 동의할까요?')} desc={t('이름 · 이메일 같은 나를 알아볼 수 있는 정보는 빼고, 기록만 연구에 써요.\n언제든 여기서 끌 수 있어요.')} onClose={close}
            actions={[{ label: t('취소'), kind: 'secondary', run: close }, { label: t('동의하기'), run: () => { merge('consents', { research: true }); close(); } }]} />
        ) : dlg === 'download' ? (
          // 실제로 하는 일(이 기기에 파일 저장)만 말한다. 이메일 발송은 서버가 생기면
          <Dialog title={t('내 데이터를 파일로 저장할까요?')} desc={t('기록 · 약 · 동의 내역을 파일 하나로 만들어 이 기기에 저장해요.')} onClose={close}
            actions={[{ label: t('취소'), kind: 'secondary', run: close }, { label: t('저장'), run: () => { downloadData(s); close(); toast(t('이 기기에 파일로 저장했어요')); } }]} />
        ) : null
      }
    >
      <p className="small" style={{ padding: '8px 20px 0' }}>{t('검사 결과와 기록은 따로 저장돼요. 서로 연결할지는 데이터마다 켜고 끌 수 있어요.')}</p>
      <div className="list pb24">
        <Group>{t('데이터 연결')}</Group>
        <SwitchRow title={t('검사 결과와 기록 연결')} desc={t('나의 변화에서 함께 보기')} checked={s.links.testAndLogs} onChange={(v) => merge('links', { testAndLogs: v })} />
        {isChildKit(s) && <span className="small" style={{ padding: '0 20px 8px' }}>{t('자녀 결과는 내 기록과 연결되지 않아요')}</span>}
        <SwitchRow title={t('복약 기록과 마음 기록 연결')} desc={t('약효 흐름 위에 기분 표시')} checked={s.links.medAndMood} onChange={(v) => merge('links', { medAndMood: v })} />
        <Group>{t('동의 관리')}</Group>
        {/* 가입 때 동의한 필수 항목은 모두 보여 준다 (끌 수 없음) */}
        {TERMS.filter((x) => x.req && x.k !== 'age14').map((x) => <SwitchRow key={x.k} title={t(x.ko)} desc={t('필수')} checked disabled onChange={() => {}} />)}
        <SwitchRow title={t('유전 정보 처리')} desc={child ? t('{name} 결과를 앱에서 보여 주는 데 써요', { name: childName(s) }) : t('키트 결과를 보고 내 기록과 나란히 보는 데만 써요. 끄면 유전 정보를 쓰는 기능이 꺼져요')} checked={s.consents.sensitive} onChange={(v) => (v ? c('sensitive')(true) : setDlg('sensitive'))} />
        <SwitchRow title={t('연구 활용')} desc={t(s.consents.research ? '이름 없이 기록을 연구에 써요 · 켜짐' : '이름 없이 기록을 연구에 써요 · 기본은 꺼짐')} checked={s.consents.research} onChange={(v) => (v ? setDlg('research') : c('research')(false))} />
        <SwitchRow title={t('마케팅 정보 수신')} checked={s.consents.marketing} onChange={(v) => { c('marketing')(v); if (!v) merge('alarms', { marketing: false }); }} />
        <div className="divider mt16" />
        <Row label={t('내 데이터 내려받기')} onClick={() => setDlg('download')} />
        <Row label={t('회원 탈퇴')} onClick={() => go('withdraw')} danger />
        <span className="small" style={{ padding: '8px 20px' }}>{t('탈퇴 후 30일 안에 다시 로그인하면 복구할 수 있어요')}</span>
      </div>
    </Screen>
  );
}
DataConsent.label = '개인 데이터 · 동의';

// ---------- 회원 탈퇴 ----------
function Withdraw() {
  const s = useStore();
  const [ok, setOk] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const items = ['30일 안에 다시 로그인하면 기록과 검사 결과를 되살릴 수 있어요', '30일이 지나면 기록, 검사 결과, 유전 정보가 모두 삭제되고 되돌릴 수 없어요'];
  return (
    <Screen
      header={<TopBar title={t('회원 탈퇴')} />}
      footer={<><Btn kind="danger" disabled={!ok} onClick={() => setConfirm(true)}>{t('탈퇴하기')}</Btn><Btn kind="ghost" onClick={back}>{t('계속 이용하기')}</Btn></>}
      overlay={confirm && (
        <Dialog title={t('정말 탈퇴할까요?')} desc={t('30일 안에는 다시 로그인해서 되살릴 수 있어요.')} onClose={() => setConfirm(false)}
          actions={[{ label: t('취소'), kind: 'secondary', run: () => setConfirm(false) }, { label: t('탈퇴하기'), kind: 'danger', run: () => { withdraw(); toast(t('탈퇴를 신청했어요')); } }]} />
      )}
    >
      <div className="col g16 pt16">
        <h1 className="h1">{t('탈퇴하기 전에')}<br />{t('확인해 주세요')}</h1>
        <div className="card soft col g12">
          {items.map((x) => {
            // 번역문에서도 '30일 / 30 days / 30日' 을 굵게
            const parts = t(x).split(/(30\s?(?:일|days?|日))/);
            return <span key={x} className="rowx g8" style={{ alignItems: 'flex-start', fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}><span aria-hidden="true" style={{ color: 'var(--muted)' }}>•</span><span>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</span></span>;
          })}
        </div>
        {planActive(s) && s.plan.id !== '1w' && <div className="note"><Icon name="warn" size={18} />{t('플랜은 한 번 결제라 따로 해지할 건 없어요. 탈퇴하면 남은 이용 기간도 함께 끝나요.')}</div>}
        <label className="rowx g12" style={{ cursor: 'pointer', padding: '8px 0' }}>
          <input type="checkbox" className="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span style={{ fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{t('위 내용을 확인했어요')}</span>
        </label>
      </div>
    </Screen>
  );
}
Withdraw.label = '회원 탈퇴';

// ---------- 계정 정보 ----------
function Account() {
  const s = useStore();
  const [ask, setAsk] = useState(false);
  const a = s.account;
  if (!a) return <Screen header={<TopBar title={t('계정 정보')} />}><div className="pt24"><Btn onClick={() => reset('login')}>{t('로그인')}</Btn></div></Screen>;
  return (
    <Screen
      header={<TopBar title={t('계정 정보')} />}
      pad={0}
      overlay={ask && (
        <Dialog title={t('로그아웃할까요?')} desc={t('기록은 그대로 남아 있어요.\n다시 로그인하면 이어서 볼 수 있어요')} onClose={() => setAsk(false)}
          actions={[{ label: t('취소'), kind: 'secondary', run: () => setAsk(false) }, { label: t('로그아웃'), run: logout }]} />
      )}
    >
      <div className="list pb24">
        <Group>{t('로그인 계정')}</Group>
        <div className="lrow" style={{ minHeight: 68 }}>
          <span className="grow col g4"><span className="b">{provider(a)}</span><span className="small">{a.provider === 'id' ? a.uid : a.email}</span></span>
          {a.provider !== 'id' && <span className="badge teal">{t('연결됨')}</span>}
        </div>
        <span className="small" style={{ padding: '0 20px 8px' }}>{a.provider === 'id' ? t('아이디와 비밀번호로 로그인해요.') : t('{p} 계정으로 로그인해요. 다른 계정을 쓰려면 로그아웃한 뒤 그 계정으로 로그인해 주세요.', { p: provider(a) })}</span>
        <Group>{t('내 정보')}</Group>
        <Row label={t('닉네임')} value={a.nickname} onClick={() => go('nickname')} />
        <Row label={t('결과 · 리포트 받을 이메일')} value={a.pendingEmail ? t('확인 중') : a.reportEmail || a.email} onClick={() => go('email')} />
        <span className="small" style={{ padding: '0 20px 8px' }}>{t('바꾸면 새 주소로 확인 메일을 보내요. 확인하기 전까지는 지금 주소로 받아요.')}</span>
        <Group>{t('계정 관리')}</Group>
        <Row label={t('로그아웃')} onClick={() => setAsk(true)} />
        <Row label={t('회원 탈퇴')} onClick={() => go('withdraw')} danger />
        <span className="small" style={{ padding: '8px 20px' }}>{t('탈퇴 후 30일 안에 다시 로그인하면 복구할 수 있어요')}</span>
      </div>
    </Screen>
  );
}
Account.label = '계정 정보';

// ---------- 닉네임 ----------
function Nickname() {
  const s = useStore();
  const [v, setV] = useState(s.account?.nickname || '');
  const val = v.trim();
  const same = val === s.account?.nickname;
  const err = !val ? null
    : !NICK_RE.test(val) ? t('한글, 영문, 숫자 2~10자로 입력해 주세요')
      : !same && s.users.some((u) => u.email !== s.account?.email && u.nickname === val) ? t('이미 사용 중인 닉네임이에요')
        : null;
  const save = () => { updateAccount({ nickname: val }); toast(t('닉네임을 바꿨어요')); back(); };
  return (
    <Screen header={<TopBar title={t('닉네임')} />} footer={<Btn disabled={same || !val || !!err} onClick={save}>{t('저장')}</Btn>}>
      <div className="pt16">
        <Field label={t('닉네임')} count={`${val.length}/10`} error={err} hint={t('한글, 영문, 숫자 2~10자로 입력해 주세요')}>
          <input className={`input${err ? ' err' : ''}`} value={v} maxLength={10} onChange={(e) => setV(e.target.value)} autoFocus />
        </Field>
      </div>
    </Screen>
  );
}
Nickname.label = '닉네임';

// ---------- 이메일 변경 ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function Email() {
  const s = useStore();
  const a = s.account || {};
  // 로그인 이메일(a.email)은 그대로 두고, 결과를 받을 주소만 따로 바꾼다
  const cur = a.reportEmail || a.email;
  const [v, setV] = useState('');
  const val = v.trim();
  const err = val && !EMAIL_RE.test(val) ? t('이메일 형식을 확인해 주세요') : val && val === cur ? t('지금 쓰는 주소예요') : null;
  if (!s.account) return <Screen header={<TopBar title={t('이메일 변경')} />}><div className="pt24"><Btn onClick={() => reset('login')}>{t('로그인')}</Btn></div></Screen>;
  if (a.pendingEmail) {
    return (
      <Screen header={<TopBar title={t('이메일 변경')} />} footer={<Btn kind="secondary" onClick={() => updateAccount({ pendingEmail: null })}>{t('변경 취소')}</Btn>}>
        <div className="col g12 pt24 center" style={{ alignItems: 'center' }}>
          <Icon name="checkBox" size={40} color="var(--teal)" />
          <span className="h3">{t('확인 메일을 보냈어요')}</span>
          <span className="b">{a.pendingEmail}</span>
          <span className="sub">{t('메일의 링크를 누르면 바뀌어요. 확인하기 전까지는 지금 주소({email})로 받아요.', { email: cur })}</span>
          <button className="link mt16" onClick={() => { updateAccount({ reportEmail: a.pendingEmail, pendingEmail: null }); toast(t('이메일을 바꿨어요')); back(); }}>{t('(테스트) 확인 완료로 처리')}</button>
        </div>
      </Screen>
    );
  }
  return (
    <Screen header={<TopBar title={t('이메일 변경')} />} footer={<Btn disabled={!val || !!err} onClick={() => updateAccount({ pendingEmail: val })}>{t('확인 메일 보내기')}</Btn>}>
      <div className="col g16 pt16">
        <Field label={t('결과 · 리포트 받을 이메일')} error={err} hint={t('새 주소로 확인 메일을 보내요. 확인하기 전까지는 지금 주소({email})로 받아요.', { email: cur })}>
          <input type="email" className={`input${err ? ' err' : ''}`} value={v} placeholder={cur} onChange={(e) => setV(e.target.value)} autoFocus />
        </Field>
      </div>
    </Screen>
  );
}
Email.label = '이메일 변경';

export default { my: My, visit: Visit, reports: Reports, report: Report, alarms: Alarms, alarmTime: AlarmTime, dataConsent: DataConsent, withdraw: Withdraw, account: Account, nickname: Nickname, email: Email };
