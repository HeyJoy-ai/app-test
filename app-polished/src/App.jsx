import { useEffect, useLayoutEffect, useState } from 'react';
import { back, current, getState, go, loadState, merge, reset, resetAll, set, useStore } from './store.js';
import { PERSONAS, personaState } from './demo.js';
import { clockHM, missing, t } from './i18n.js';
import { Screen, TopBar, systemBack } from './ui.jsx';
import { PROFILES } from './profiles.js';
import Feedback, { FEEDBACK_URL, downloadFeedback, savedFeedback } from './feedback.jsx';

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
function DevPanel({ open }) {
  const s = useStore();
  const top = current();
  const names = Object.keys(SCREENS);
  const [fbCount, setFbCount] = useState(0);
  useEffect(() => {
    const sync = () => setFbCount(savedFeedback().length);
    sync();
    window.addEventListener('curatio-feedback', sync);
    return () => window.removeEventListener('curatio-feedback', sync);
  }, []);
  return (
    <aside className={`dev${open ? ' show' : ''}`} aria-label="테스트 패널">
      <header>
        <strong>테스트 패널</strong>
        <span>앱에는 없는 시연용 조작판이에요</span>
        <button className="fbopen" onClick={() => window.dispatchEvent(new Event('curatio-feedback-open'))}>💬 의견 남기기</button>
        <a className="flowlink" href="/flow/" target="_blank" rel="noopener">🗺 화면 흐름도 보기 ↗</a>
      </header>
      <section>
        <h4>지금 화면</h4>
        <div className="now"><b>{SCREENS[top.name]?.label || top.name}</b><code>{top.name}{top.params ? ` ${JSON.stringify(top.params)}` : ''}</code></div>
        <select value="" onChange={(e) => e.target.value && go(e.target.value)} aria-label="화면으로 이동">
          <option value="">다른 화면으로 바로 가기…</option>
          {names.map((n) => <option key={n} value={n}>{SCREENS[n].label ? `${SCREENS[n].label} · ${n}` : n}</option>)}
        </select>
        <div className="btns">
          <button onClick={systemBack}>◀ 뒤로</button>
          <button onClick={() => reset(getState().account ? 'home' : 'start')}>⌂ 처음 화면</button>
        </div>
      </section>
      <section>
        <h4>사용자 바꾸기</h4>
        <div className="who">{s.account ? <>지금: <b>{s.account.nickname}</b> · 기록 {s.records.length}개</> : '지금: 로그인 안 함'}</div>
        <div className="list">
          <button onClick={() => resetAll()}><b>🌱 처음 설치</b><span>아무 기록도 없는 빈 상태</span></button>
          {PERSONAS.map((x) => { const [name, ...rest] = x.label.split(' · '); return <button key={x.id} data-persona={x.id} onClick={() => loadState(personaState(x.id, s.os))}><b>{name}</b><span>{rest.join(' · ')}</span></button>; })}
        </div>
      </section>
      <section>
        <h4>언어 · 나라</h4>
        <div className="btns">
          {Object.entries(PROFILES).map(([k, p]) => <button key={k} aria-pressed={s.locale === k} onClick={() => set({ locale: k })}>{p.flag} {p.label}</button>)}
        </div>
      </section>
      <section>
        <h4>기기</h4>
        <div className="btns">
          <button aria-pressed={s.os === 'ios'} onClick={() => set({ os: 'ios' })}>iOS</button>
          <button aria-pressed={s.os === 'android'} onClick={() => set({ os: 'android' })}>Android</button>
        </div>
      </section>
      <section>
        <h4>상황 만들기 <small>누르면 켜지고, 다시 누르면 꺼져요</small></h4>
        <div className="btns">
          {SIMS.map(([k, label]) => <button key={k} aria-pressed={!!s.sim[k]} onClick={() => merge('sim', { [k]: !s.sim[k] })}>{label}</button>)}
        </div>
        <div className="btns">
          <button onClick={() => { const cut = new Date(); cut.setDate(cut.getDate() - 1); cut.setHours(0, 0, 0, 0); set((st) => ({ records: st.records.filter((r) => new Date(r.at) < cut) })); }}>최근 이틀 기록 비우기</button>
        </div>
      </section>
      <section>
        <h4>알림 미리보기 <small>잠금 화면</small></h4>
        <div className="btns">
          <button onClick={() => go('lock', { kind: 'med' })}>💊 복약 시간</button>
          <button onClick={() => go('lock', { kind: 'reaction' })}>🩺 약 먹은 뒤 반응</button>
          <button onClick={() => go('lock', { kind: 'checkin' })}>🙂 기분 체크</button>
          <button onClick={() => go('lock', { kind: 'miss' })}>🥺 기록이 뜸할 때</button>
        </div>
      </section>
      <section>
        <h4>받은 의견</h4>
        <div className="who">이 기기에 <b>{fbCount}개</b> · {FEEDBACK_URL ? '구글 시트로도 보내요' : '구글 시트는 아직 연결 안 됨'}</div>
        <div className="btns">
          <button disabled={!fbCount} onClick={downloadFeedback}>⬇ 표 파일(CSV)로 받기</button>
        </div>
      </section>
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
      <summary className="tiny" style={{ color: '#8A4B00', cursor: 'pointer' }}>번역 없는 문구 {list.length}개</summary>
      <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, color: '#4E5968' }}>{list.join('\n')}</pre>
    </details>
  );
}

