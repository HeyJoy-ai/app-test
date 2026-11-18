import { useEffect, useLayoutEffect, useState } from 'react';
import { back, current, getState, go, loadState, merge, reset, resetAll, set, useStore } from './store.js';
import { PERSONAS, personaState } from './demo.js';
import { clockHM, missing, t } from './i18n.js';
import { Screen, TopBar, systemBack } from './ui.jsx';
import { PROFILES } from './profiles.js';
import Feedback, { sendToSheet } from './feedback.jsx';
import { PALETTES, START_VARS, applyPalette } from './devPalette.js';

// screens/*.jsx 가 export default { 화면이름: 컴포넌트 } 를 내보내면 자동 등록된다
const mods = import.meta.glob('./screens/*.jsx', { eager: true });
export const SCREENS = Object.assign({}, ...Object.values(mods).map((m) => m.default));

// 화면 흐름도(/flow/)에서 화면 바로 열기: ?screen=home&user=pro&lang=en&os=android  (params 는 &p={"kind":"med"})
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search);
  const user = q.get('user'), screen = q.get('screen'), lang = q.get('lang'), os = q.get('os') === 'android' ? 'android' : 'ios';
  if (user && PERSONAS.some((x) => x.id === user)) loadState(personaState(user, os, PROFILES[lang] ? lang : undefined));
  else if (lang || os !== 'ios') set({ ...(PROFILES[lang] ? { locale: lang } : {}), os });
  if (screen && SCREENS[screen]) { let p; try { p = JSON.parse(q.get('p') || 'null') || undefined; } catch { /* 잘못된 값은 무시 */ } reset(screen, p, 'none'); }
}

function Missing({ name }) {
  return (
    <Screen header={<TopBar title={name} />}>
      <p className="sub pt24 center">{t('준비 중인 화면이에요')}</p>
    </Screen>
  );
}

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  return <span>{clockHM(now)}</span>;
}

export default function App() {
  const s = useStore();
  const top = current();
  const Comp = SCREENS[top.name];
  const [devOpen, setDevOpen] = useState(false);

  // 실제 네트워크 상태도 반영
  useEffect(() => {
    const on = () => merge('sim', { offline: !navigator.onLine });
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  useEffect(() => { document.documentElement.lang = s.locale; }, [s.locale]);

  // 연타 방지: 화면이 바뀌거나 기록이 늘어난 직후 잠깐 입력을 막는다.
  // 저장을 두 번 누르면 두 번째 탭이 바뀐 화면의 하단 탭이나 밀려 내려온 버튼을 누르던 문제를 막는다.
  const navKey = s.nav.length + top.name + JSON.stringify(top.params || '');
  const [guard, setGuard] = useState(false);
  useLayoutEffect(() => {
    setGuard(true);
    const id = setTimeout(() => setGuard(false), 350);
    return () => clearTimeout(id);
  }, [navKey, s.records.length]);

  const anim = s.dir === 'push' ? 'anim-push' : s.dir === 'pop' ? 'anim-pop' : s.dir === 'fade' ? 'anim-fade' : '';

  return (
    <div className="stage">
      <div className={`phone os-${s.os}`} style={Comp?.statusBar ? { "--sb-bg": Comp.statusBar.bg, "--hb-bg": Comp.statusBar.hb || Comp.statusBar.bg, "--sb-fg": Comp.statusBar.fg } : undefined}>
        <div className="island" />
        <div className="statusbar">
          <Clock />
          <span className="icons" aria-hidden="true">
            {s.sim.offline ? <span style={{ fontSize: 12 }}>✈︎</span> : <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5" width="3" height="7" rx="1" /><rect x="10" y="2.5" width="3" height="9.5" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>}
            <svg width="26" height="12" viewBox="0 0 26 12" fill="none"><rect x=".5" y=".5" width="22" height="11" rx="3" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="17" height="8" rx="1.6" fill="currentColor" /><rect x="24" y="4" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".4" /></svg>
          </span>
        </div>
        <div className="viewport">
          <div key={s.nav.length + top.name + JSON.stringify(top.params || '')} className={anim} style={{ position: 'absolute', inset: 0 }}>
            {Comp ? <Comp params={top.params || {}} /> : <Missing name={top.name} />}
          </div>
          {guard && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 40 }} />}
          {s.toast && (
            <div className="toast" role="status" key={s.toast.id} onClick={(e) => { if (e.target === e.currentTarget || !s.toast.action) set({ toast: null }); }}>{/* 눌러서 바로 닫기: 제목 · 배지를 가릴 때 */}
              <span className="grow">{s.toast.msg}</span>
              {s.toast.action && <button type="button" onClick={() => { s.toast.action.run(); set({ toast: null }); }}>{s.toast.action.label}</button>}
            </div>
          )}
        </div>
        <div className="homebar">
          {s.os === 'ios' ? <span className="pill" /> : (
            <>
              <button className="anav" aria-label="Back" onClick={systemBack}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><polygon points="17 20 7 12 17 4 17 20" /></svg></button>
              <button className="anav" aria-label="Home" onClick={() => reset(s.account ? 'home' : 'start')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="7" /></svg></button>
              <button className="anav" aria-label="Recents" onClick={() => setDevOpen((x) => !x)}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="5" width="14" height="14" rx="2" /></svg></button>
            </>
          )}
        </div>
      </div>
      {DEMO && <DevPanel open={devOpen} />}
      {DEMO && <button className="devfab" onClick={() => setDevOpen((x) => !x)} aria-label="테스트 패널">⚙</button>}
      {DEMO && <Feedback locale={s.locale} ctx={() => { const st = getState(); const c = current(); return { screen: c.name, screenLabel: SCREENS[c.name]?.label || c.name, locale: st.locale, os: st.os, user: st.account?.nickname || '' }; }} />}
    </div>
  );
}

const SIMS = [
  ['offline', '오프라인'],
  ['notifOff', '휴대폰 알림 권한 꺼짐'],
  ['loadError', '기록 불러오기 실패'],
  ['slow', '느린 네트워크 (로딩 보기)'],
  ['googleFail', 'Google 로그인 실패'],
  ['signupFail', '가입 실패'],
  ['sessionExpired', '로그인 만료'],
];

// 지금은 시연용 목업이라 테스트 패널 · 의견 버튼을 배포 주소에서도 보인다. 주소에 ?app 을 붙이면 앱만 보인다
const DEMO = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('app'));

// 화면 캡처 스크립트용 (개발 서버에서만). 파라미터가 있는 화면 이동 · 상태 바꾸기에 쓴다.
if (import.meta.env.DEV && typeof window !== 'undefined') window.__dev = { go, reset, set, merge, loadState, resetAll, personaState, getState };

// 테스트 전용. 실제 앱에는 들어가지 않는 패널.
// 하나만 고르는 것: 칸 폭이 같은 한 줄
function Seg({ label, opts, value, onPick }) {
  return (
    <div className="seg-row">
      <h4>{label}</h4>
      <div className="seg" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${opts.length}, 1fr)` }}>
        {opts.map(([k, text, title]) => <button key={k} role="radio" aria-checked={value === k} title={title} onClick={() => onPick(k)}>{text}</button>)}
      </div>
    </div>
  );
}

// 가끔 쓰는 것: 접어 둔다
function Fold({ title, children }) {
  return <details className="fold"><summary>{title}</summary><div className="fold-body">{children}</div></details>;
}

const short = (name) => name.split(' ').pop(); // 'A · 세이지 민트' → '민트'
const SV_SHORT = { v0: '파스텔', v1: '밝은 바탕', b1: '점 격자', b2: '큰 원', b3: '아래 띠' };

// 색 시안 투표: 지금 고른 시안(+ 시작 화면 바탕)에 한 표. 의견과 같은 구글 시트에 '투표' 줄로 쌓인다.
// 시트 열은 그대로: 종류=투표, 내용=시안 이름, 화면=색 시안 투표, 화면 코드=vote:시안:바탕 #투표한 브라우저
// 다시 투표하면 새 줄이 생기고 내용에 (다시 투표)가 붙는다. 같은 #번호는 마지막 줄만 세면 된다.
const VOTE_KEY = 'curatio.vote';
const readVote = () => { try { return JSON.parse(localStorage.getItem(VOTE_KEY) || 'null'); } catch { return null; } };
function Vote({ pal, sv }) {
  const [mine, setMine] = useState(readVote); // { pal, sv, label, voter, name }
  const [name, setName] = useState(mine?.name || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const palObj = PALETTES.find((x) => x.id === pal);
  const label = palObj ? `${palObj.name}${sv ? ` · 시작 화면 ${SV_SHORT[sv] || sv}` : ''}` : '지금 · 청록';
  const same = mine && mine.pal === pal && (mine.sv || '') === (sv || '');
  const vote = async () => {
    if (busy || same) return;
    setBusy(true);
    const voter = mine?.voter || Math.random().toString(36).slice(2, 8);
    const st = getState();
    const result = await sendToSheet({
      at: new Date().toISOString(), type: '투표', text: mine ? `${label} (다시 투표)` : label, name: name.trim(),
      screenLabel: '색 시안 투표', screen: `vote:${pal}${sv ? `:${sv}` : ''} #${voter}`,
      locale: st.locale, os: st.os, user: st.account?.nickname || '', url: location.href, ua: navigator.userAgent,
    });
    if (result === 'fail') { setMsg('보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); setBusy(false); return; }
    const next = { pal, sv, label, voter, name: name.trim() };
    try { localStorage.setItem(VOTE_KEY, JSON.stringify(next)); } catch { /* 저장이 막힌 브라우저 */ }
    setMine(next);
    setMsg(result === 'local' ? '시트 주소가 없어 이 기기에만 저장했어요.' : '');
    setBusy(false);
  };
  return (
    <div className="vote">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="이름 (선택)" maxLength={40} aria-label="투표하는 사람 이름" />
      <button className="vote-btn" onClick={vote} disabled={busy || same}>
        {busy ? '보내는 중…' : same ? '✓ 이 시안에 투표했어요' : `🗳 「${palObj ? short(palObj.name) : '청록'}」에 투표하기`}
      </button>
      {mine && !same && <div className="vote-note">지금 내 표: {mine.label}. 누르면 이 시안으로 바뀌어요.</div>}
      {msg && <div className="vote-note warn">{msg}</div>}
    </div>
  );
}

function DevPanel({ open }) {
  const s = useStore();
  const top = current();
  const names = Object.keys(SCREENS);
  const [who, setWho] = useState(''); // 마지막으로 불러온 사용자
  const [pal, setPal] = useState('now'); // 색 시안 (컬러보드의 4안). 기본 색 · 출시 화면은 그대로
  const [sv, setSv] = useState('');
  const pick = (p, v) => { setPal(p); setSv(v); applyPalette(p === 'now' ? null : p, v); };
  const palObj = PALETTES.find((x) => x.id === pal);
  const curWho = s.account ? who : 'fresh';
  const whoName = s.account ? s.account.nickname : '로그인 안 함';
  const onCount = SIMS.filter(([k]) => s.sim[k]).length;
  const p = PROFILES[s.locale];
  return (
    <aside className={`dev${open ? ' show' : ''}`} aria-label="테스트 패널">
      <div className="dev-top">
        <button className="fbopen" onClick={() => window.dispatchEvent(new Event('curatio-feedback-open'))}>💬 의견 남기기</button>
        <a className="flowlink" href="/flowmap/" target="_blank" rel="noopener">🔀 화면 연결 흐름도 ↗</a>
        <a className="flowlink" href="/flow/" target="_blank" rel="noopener">🗺 화면 사진 흐름도 ↗</a>
      </div>
      <div className="dev-pal">
        <Seg label="색 시안" value={pal} onPick={(k) => pick(k, '')} opts={[['now', '청록', '지금 색'], ...PALETTES.map((x) => [x.id, short(x.name), x.name])]} />
        {palObj && <Seg label="시작 화면 바탕" value={sv || palObj.startVar} onPick={(k) => pick(pal, k)} opts={START_VARS.map(([k, label]) => [k, SV_SHORT[k] || label, label])} />}
        <Vote pal={pal} sv={palObj ? sv || palObj.startVar : ''} />
      </div>
      <div className="dev-sum">
        <b>지금</b> {whoName} · {p.flag} {p.label} · {s.os === 'ios' ? 'iOS' : 'Android'} · {palObj ? short(palObj.name) : '청록'}
        {onCount > 0 && <span className="dev-on"> · 상황 {onCount}개 켜짐</span>}
      </div>
      <div>
        <h4>화면</h4>
        <select value="" onChange={(e) => e.target.value && go(e.target.value)} aria-label="화면으로 이동">
          <option value="">{SCREENS[top.name]?.label || top.name} · {top.name}{top.params ? ` ${JSON.stringify(top.params)}` : ''}</option>
          {names.map((n) => <option key={n} value={n}>{SCREENS[n].label ? `${SCREENS[n].label} · ${n}` : n}</option>)}
        </select>
      </div>
      <div>
        <h4>사용자</h4>
        <div className="who" role="radiogroup" aria-label="사용자">
          {PERSONAS.map((x) => {
            const [name, ...rest] = x.label.split(' · ');
            return (
              <button key={x.id} role="radio" aria-checked={curWho === x.id} data-persona={x.id} onClick={() => { setWho(x.id); loadState(personaState(x.id, s.os)); }}>
                <span className="who-name">{name}</span><span className="who-desc">{rest.join(' · ')}</span>
              </button>
            );
          })}
          <button role="radio" aria-checked={curWho === 'fresh'} onClick={() => { setWho(''); resetAll(); }}>
            <span className="who-name">처음 설치</span><span className="who-desc">빈 상태</span>
          </button>
        </div>
        {s.account && <div className="tiny mt8" style={{ color: '#99A3AE' }}>{s.account.nickname} · 기록 {s.records.length}개</div>}
      </div>
      <Seg label="언어 · 나라" value={s.locale} onPick={(k) => set({ locale: k })} opts={Object.entries(PROFILES).map(([k, x]) => [k, `${x.flag} ${x.label}`])} />
      <Seg label="기기" value={s.os} onPick={(k) => set({ os: k })} opts={[['ios', 'iOS'], ['android', 'Android']]} />
      <Fold title={`상황 만들기${onCount ? ` (${onCount}개 켜짐)` : ''}`}>
        {SIMS.map(([k, label]) => (
          <button key={k} className="sw" role="switch" aria-checked={!!s.sim[k]} onClick={() => merge('sim', { [k]: !s.sim[k] })}>
            <span>{label}</span><i aria-hidden="true" />
          </button>
        ))}
      </Fold>
      <Fold title="알림 미리보기 (잠금 화면)">
        <div className="btns">
          <button onClick={() => go('lock', { kind: 'med' })}>복약 시간</button>
          <button onClick={() => go('lock', { kind: 'reaction' })}>약 먹은 뒤 반응</button>
          <button onClick={() => go('lock', { kind: 'checkin' })}>기분 체크</button>
          <button onClick={() => go('lock', { kind: 'miss' })}>기록이 뜸할 때</button>
          <button onClick={() => go('widget')}>홈 화면 위젯</button>
        </div>
      </Fold>
      <Fold title="기록 비우기 · 이동">
        <div className="btns">
          <button onClick={() => { const cut = new Date(); cut.setDate(cut.getDate() - 1); cut.setHours(0, 0, 0, 0); set((st) => ({ records: st.records.filter((r) => new Date(r.at) < cut) })); }}>최근 이틀 기록 비우기</button>
          <button onClick={systemBack}>◀ 뒤로</button>
          <button onClick={() => reset(getState().account ? 'home' : 'start')}>⌂ 처음 화면</button>
        </div>
      </Fold>
      {import.meta.env.DEV && s.locale !== 'ko' && <MissingI18n />}
    </aside>
  );
}

function MissingI18n() {
  useStore();
  const list = [...missing];
  if (!list.length) return null;
  return (
    <details>
      <summary className="tiny" style={{ color: '#F2C34B', cursor: 'pointer' }}>번역 없는 문구 {list.length}개</summary>
      <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, color: '#99A3AE' }}>{list.join('\n')}</pre>
    </details>
  );
}

