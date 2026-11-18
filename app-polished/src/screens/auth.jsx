// 로그인 · 가입: login, idLogin, signupConsent (Google 가입), signupInfo (아이디 가입)
// Google 계정 고르기(GoogleFlow)와 탈퇴 계정 안내(WithdrawnDialog)는 설문 결과 화면에서도 쓴다.
import { useEffect, useRef, useState } from 'react';
import { back, createUser, findUser, getState, go, login, merge, restoreAccount, set, toast, useStore } from '../store.js';
import { fmtMD, t } from '../i18n.js';
import { addDays, GENDERS, JOBS, NICK_RE } from '../logic.js';
import { profile } from '../profiles.js';
import { Banner, Btn, Dialog, Field, Icon, Screen, Sheet, Spinner, TopBar } from '../ui.jsx';
import './onboarding.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UID = /^[A-Za-z0-9]{4,16}$/;
const PW = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const GoogleG = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

// 카카오 로그인 심볼(말풍선). 카카오 가이드: 심볼·글자 검정, 버튼 #FEE500
const KakaoMark = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="#000" d="M12 3.2C6.6 3.2 2.3 6.6 2.3 10.8c0 2.7 1.8 5.1 4.5 6.4-.2.7-.7 2.6-.8 3-.1.5.2.5.4.4.2-.1 2.8-1.9 3.9-2.7.5.1 1.1.1 1.7.1 5.4 0 9.7-3.4 9.7-7.6S17.4 3.2 12 3.2z" /></svg>
);
// Apple · LINE 심볼: Simple Icons (CC0) 경로
const AppleMark = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>
);
const LineMark = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" /></svg>
);
// 로그인 수단. 색은 각 회사 버튼 가이드 그대로. 시연판에선 모두 같은 '계정 고르기' 흐름을 쓴다.
// ponytail: 실제 출시 땐 수단마다 SDK 로그인으로 바꾼다 (서버 필요).
export const PROVIDERS = {
  kakao: { name: '카카오', label: '카카오로 계속하기', Mark: KakaoMark, cls: 'sso-kakao' },
  apple: { name: 'Apple', label: 'Apple로 계속하기', Mark: AppleMark, cls: 'sso-apple' },
  google: { name: 'Google', label: 'Google로 계속하기', Mark: GoogleG, cls: 'sso-google' },
  line: { name: 'LINE', label: 'LINE으로 계속하기', Mark: LineMark, cls: 'sso-line' },
};

// 탈퇴 신청 30일 안이면 되살릴 수 있다
// ponytail: 30일이 지난 계정의 실제 삭제는 서버 몫. 여기선 안내만 끈다.
const withdrawnFor = (email) => {
  const w = getState().withdrawn;
  return w && w.email === email && new Date() < addDays(new Date(w.at), 30) ? w : null;
};

export function WithdrawnDialog({ onOther }) {
  const w = getState().withdrawn;
  return (
    <Dialog title={t('탈퇴를 신청한 계정이에요')} desc={t('{date}까지 다시 로그인하면 기록과 검사 결과를 그대로 되살릴 수 있어요. 이 날이 지나면 모두 삭제돼요.', { date: fmtMD(addDays(new Date(w.at), 30)) })} onClose={onOther} actions={[]}>
      <div className="col g8 mt16">
        <Btn size="md" onClick={() => { restoreAccount(); toast(t('계정을 되살렸어요')); }}>{t('계정 되살리기')}</Btn>
        <Btn kind="secondary" size="md" onClick={onOther}>{t('다른 계정으로 로그인')}</Btn>
      </div>
    </Dialog>
  );
}

// Google 로그인 · 가입 흐름: 계정 고르기 → 확인 중 → (탈퇴 계정 안내 | 로그인 | 가입 이어서)
export function GoogleFlow({ onClose, onError, provider = 'google' }) {
  const s = useStore();
  const [phase, setPhase] = useState(s.sim.googleFail ? 'checking' : 'pick');
  useEffect(() => {
    if (!s.sim.googleFail) return;
    const id = setTimeout(() => { onClose(); onError?.(); }, 1000);
    return () => clearTimeout(id);
  }, []);

  const resolve = (acc) => {
    if (withdrawnFor(acc.email)) return setPhase('withdrawn');
    onClose();
    const u = findUser(acc.email);
    if (u) return login(u);
    const nickname = acc.nick || acc.name.split(' ')[0]; // 일본어 이름은 성이 앞이라 nick(이름)을 따로 둠
    if (acc.registered) {
      // 다른 기기에서 이미 가입한 계정: 가입 때 필수 약관(건강 정보 포함)에 동의했으므로 켠 상태로 시작
      merge('consents', { terms: true, privacy: true, health: true, age14: true });
      return createUser({ provider, email: acc.email, uid: acc.email.split('@')[0], nickname });
    }
    set({ signup: { provider, email: acc.email, name: nickname } });
    go('signupConsent');
  };
  const picked = useRef(false);
  // 계정 줄을 여러 번 눌러도 한 번만 처리
  const pick = (acc) => { if (picked.current) return; picked.current = true; setPhase('checking'); setTimeout(() => { picked.current = false; resolve(acc); }, 900); };

  if (phase === 'checking') {
    return (
      <div className="backdrop" style={{ alignItems: 'center', justifyContent: 'center' }} role="status">
        <div className="dialog" style={{ alignItems: 'center', gap: 14, padding: 28 }}>
          <Spinner />
          <span className="b">{t('{p} 계정 확인 중', { p: t(PROVIDERS[provider].name) })}</span>
        </div>
      </div>
    );
  }
  if (phase === 'withdrawn') return <WithdrawnDialog onOther={() => setPhase('pick')} />;
  return <GoogleSheet provider={provider} onClose={onClose} onPick={pick} />;
}

function GoogleSheet({ provider, onClose, onPick }) {
  const P = PROVIDERS[provider];
  const s = useStore();
  const [other, setOther] = useState(false);
  const [f, setF] = useState({ name: '', email: '' });
  const [tried, setTried] = useState(false);
  const known = profile(s.locale).googleAccounts;
  const mine = s.users.filter((u) => u.provider === provider && !known.some((k) => k.email === u.email)).map((u) => ({ name: u.nickname, email: u.email, registered: true }));
  const accounts = [...known, ...mine];
  const nameErr = tried && !f.name.trim() ? t('이름을 입력해 주세요') : null;
  const mailErr = tried && !EMAIL.test(f.email) ? t('이메일 형식을 확인해 주세요') : null;
  const submit = () => { setTried(true); if (f.name.trim() && EMAIL.test(f.email)) onPick({ name: f.name.trim(), email: f.email.trim(), registered: false }); };

  return (
    <Sheet onClose={onClose} label={t('{p} 계정 선택', { p: t(P.name) })}>
      <div className="col g8" style={{ alignItems: 'center' }}>
        <P.Mark size={28} />
        <span className="h3">{t('계정 선택')}</span>
        <span className="small">{t('CURATIO로 이동')}</span>
      </div>
      <div className="col mt16">
        {accounts.map((a) => (
          <button key={a.email} className="lrow" style={{ padding: '0 4px', minHeight: 64 }} onClick={() => onPick(a)}>
            <span className="gavatar" style={provider === 'line' ? { background: '#06C755' } : undefined}>{a.name.charAt(0)}</span>
            <span className="grow col" style={{ textAlign: 'left' }}>
              <span className="b">{a.name}</span>
              {/* LINE은 메일 주소 대신 LINE ID처럼 보여 준다 (계정 구분은 안에서 이메일 그대로) */}
              <span className="small">{provider === 'line' ? `ID: ${a.email.split('@')[0]}` : a.email}</span>
            </span>
          </button>
        ))}
        {!other ? (
          <button className="lrow" style={{ padding: '0 4px' }} onClick={() => setOther(true)}>
            <span className="gavatar" style={{ background: 'var(--fill)', color: 'var(--muted)' }}><Icon name="user" size={18} /></span>
            <span className="grow">{t('다른 계정 사용')}</span>
          </button>
        ) : (
          <div className="col g12 mt8">
            <Field label={t('이름')} error={nameErr}>
              <input className={`input${nameErr ? ' err' : ''}`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('예: 지민')} />
            </Field>
            <Field label={t('이메일')} error={mailErr}>
              <input className={`input${mailErr ? ' err' : ''}`} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder={provider === 'google' ? 'example@gmail.com' : 'name@example.com'} />
            </Field>
            <Btn size="md" onClick={submit}>{t('계속')}</Btn>
          </div>
        )}
      </div>
    </Sheet>
  );
}

// ---------- 로그인 첫 화면 ----------
function Login() {
  const s = useStore();
  const [flow, setFlow] = useState(null); // 누른 로그인 수단
  const [failed, setFailed] = useState(null);
  // Apple 로그인은 iOS 에서만
  const logins = profile(s.locale).logins.filter((id) => id !== 'apple' || s.os === 'ios');
  return (
    <div className="scr login">
      {/* 시작 화면의 '이미 계정이 있어요'로 들어왔으면 돌아갈 수 있게. 로그아웃 뒤처럼 첫 화면이면 숨긴다 */}
      {s.nav.length > 1 && <TopBar title="" />}
      <div className="login-intro">
        <span className="login-name">CURATIO</span>
        <h1 className="login-title">{['나를 이해하고,', '기록하고,', '변화를 확인해요'].map((x) => <span key={x}>{t(x)}</span>)}</h1>
      </div>
      <div className="login-actions">
        {failed && <Banner tone="red">{t('{p} 로그인에 실패했어요. 다시 시도해 주세요.', { p: t(PROVIDERS[failed].name) })}</Banner>}
        {logins.map((id) => {
          const P = PROVIDERS[id];
          return <button key={id} type="button" className={`sso ${P.cls}`} onClick={() => { setFailed(null); setFlow(id); }}><P.Mark size={20} />{t(P.label)}</button>;
        })}
        <div className="login-links">
          <button className="authlink" onClick={() => go('idLogin')}>{t('아이디로 로그인')}</button>
          <span className="vsep" aria-hidden="true" />
          <button className="authlink" onClick={() => go('signupInfo')}>{t('회원가입')}</button>
        </div>
      </div>
      {flow && <GoogleFlow provider={flow} onClose={() => setFlow(null)} onError={() => setFailed(flow)} />}
    </div>
  );
}
Login.label = '로그인';

// ---------- 아이디 로그인 ----------
function IdLogin() {
  const [f, setF] = useState({ uid: '', pw: '' });
  const [err, setErr] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const submit = () => {
    const u = getState().users.find((x) => x.provider === 'id' && x.uid === f.uid.trim() && x.password === f.pw);
    if (!u) return setErr(true);
    if (withdrawnFor(u.email)) return setWithdrawn(true);
    login(u);
  };
  return (
    <Screen
      header={<TopBar title={t('로그인')} />}
      footer={<Btn disabled={!f.uid || !f.pw} onClick={submit}>{t('로그인')}</Btn>}
      overlay={withdrawn && <WithdrawnDialog onOther={() => setWithdrawn(false)} />}
    >
      <div className="col g16 pt16">
        <span className="h2">{t('아이디로 로그인해요')}</span>
        <Field label={t('아이디 · 비밀번호')} error={err ? t('아이디 또는 비밀번호가 맞지 않아요') : null}>
          <input className={`input${err ? ' err' : ''}`} autoComplete="username" value={f.uid} placeholder={t('아이디를 입력해 주세요')} onChange={(e) => { setErr(false); setF({ ...f, uid: e.target.value }); }} />
          <input className={`input${err ? ' err' : ''}`} type="password" autoComplete="current-password" value={f.pw} placeholder={t('비밀번호를 입력해 주세요')} onChange={(e) => { setErr(false); setF({ ...f, pw: e.target.value }); }} onKeyDown={(e) => e.key === 'Enter' && submit()} />
        </Field>
        <div className="rowx between">
          <button className="small" onClick={() => toast(t('아이디 · 비밀번호 찾기는 아직 준비 중이에요. 소셜 계정으로 가입했다면 그 버튼으로 들어올 수 있어요.'), undefined, 4000)}>{t('아이디 · 비밀번호 찾기')}</button>
          <button className="link" onClick={() => go('signupInfo')}>{t('회원가입')}</button>
        </div>
      </div>
    </Screen>
  );
}
IdLogin.label = '아이디 로그인';

// ---------- 약관 ----------
// 가입 때 필수는 앱을 쓰는 데 꼭 필요한 것만. 유전 정보는 키트를 등록할 때 따로 묻는다(가입 때는 선택).
// '필수 모두 동의'는 필수 항목만 켠다 — 마케팅 · 유전 정보 같은 선택 항목은 각자 직접 고른다.
export const TERMS = [
  { k: 'terms', ko: '서비스 이용약관', req: true },
  { k: 'privacy', ko: '개인정보 수집 · 이용', req: true },
  { k: 'health', ko: '건강 정보(기분 · 복약 · 메모) 처리', req: true },
  { k: 'age14', ko: '만 14세 이상이에요', req: true },
  { k: 'sensitive', ko: '유전 정보 처리 (키트 결과를 볼 때만)', req: false },
  { k: 'marketing', ko: '마케팅 정보 수신', req: false },
];
// 약관마다 꼭 알아야 할 것만 짧게 (전문은 정식 출시 때 링크로)
export const TERM_BODY = {
  terms: '기록 · 분석 · 멤버십 서비스를 이용하는 규칙이에요. CURATIO는 진단이나 치료를 대신하지 않아요. 언제든 탈퇴할 수 있어요.',
  privacy: '아이디 · 이메일 · 설문 답을 서비스를 제공하는 데만 써요. 탈퇴하면 30일 뒤 모두 지워요.',
  health: '기분 · 복약 · 메모 같은 건강 정보를 기록하고 패턴을 보여 주는 데 써요. 앱의 핵심 기능이라 꼭 필요해요. 다른 곳에 팔거나 넘기지 않아요.',
  age14: '만 14세 미만은 법정대리인 동의가 필요해서 가입할 수 없어요.',
  sensitive: '유전자 검사 키트를 등록했을 때만, 결과를 보여 주고 내 기록과 나란히 보는 데 써요. 동의하지 않아도 앱을 모두 쓸 수 있고, 키트를 등록할 때 동의해도 돼요.',
  marketing: '새 기능 · 이벤트 소식을 알림이나 이메일로 받아요. 언제든 MY › 개인 데이터 · 동의에서 끌 수 있어요.',
  refund: '모든 플랜은 한 번 결제예요. 자동으로 갱신되지 않아요. 환불은 App Store · Google Play가 처리하고, 구매 내역에서 요청할 수 있어요.',
};
const reqOk = (c) => TERMS.every((x) => !x.req || c[x.k]);

// 약관 내용 보기 (화면의 overlay 에 띄운다)
export function TermSheet({ k, onClose }) {
  const x = TERMS.find((y) => y.k === k);
  return (
    <Sheet onClose={onClose} label={t(x?.ko || '이용약관')}>
      <span className="h3">{t(x?.ko || (k === 'refund' ? '결제 · 환불' : '이용약관'))}</span>
      <p className="sub mt12" style={{ whiteSpace: 'pre-line' }}>{t(TERM_BODY[k])}</p>
      <div className="mt16"><Btn onClick={onClose}>{t('확인')}</Btn></div>
    </Sheet>
  );
}

// 약관 한 줄: 글자를 눌러도 체크된다. '보기'는 label 밖에 둬서 글자 탭이 '보기'로 넘어가지 않게 (가입 · 키트 등록이 같이 쓴다)
export function TermRow({ id, label, req, checked, onChange, onView }) {
  return (
    <div className="termrow">
      <label htmlFor={id} className="grow" style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', cursor: 'pointer' }}>{label}</label>
      <button type="button" className="small link" style={{ padding: '4px 6px' }} onClick={onView}>{t('보기')}</button>
      <label htmlFor={id} className={req ? 'em small' : 'small'} style={{ cursor: 'pointer' }}>{t(req ? '필수' : '선택')}</label>
      <input id={id} type="checkbox" className="checkbox sq" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </div>
  );
}

function Terms({ value, onChange, error, onView }) {
  const all = TERMS.every((x) => !x.req || value[x.k]);
  const setAll = (v) => onChange({ ...value, ...Object.fromEntries(TERMS.filter((x) => x.req).map((x) => [x.k, v])) });
  return (
    <div className="col">
      <span className="flabel" style={{ fontSize: 18, fontWeight: 600, paddingBottom: 12, lineHeight: '26px', letterSpacing: '-0.02em' }}>{t('약관 동의')}<span className="em">*</span></span>
      <label className="termall">
        <span className="grow">{t('필수 항목 모두 동의')}</span>
        <input type="checkbox" className="checkbox sq" checked={all} onChange={(e) => setAll(e.target.checked)} />
      </label>
      {TERMS.map((x) => (
        <TermRow key={x.k} id={`term-${x.k}`} label={t(x.ko)} req={x.req} checked={!!value[x.k]} onChange={(v) => onChange({ ...value, [x.k]: v })} onView={() => onView?.(x.k)} />
      ))}
      {error && <span className="error" role="alert"><Icon name="warn" size={16} />{t('필수 약관에 동의해 주세요')}</span>}
    </div>
  );
}

// 입력한 게 있으면 나가기 전에 묻는다
function LeaveDialog({ onStay }) {
  return (
    <Dialog title={t('작성 중인 내용이 사라져요')} desc={t('지금 나가면 입력한 내용과\n약관 동의 내역이 저장되지 않아요')} onClose={onStay}
      actions={[{ label: t('나가기'), kind: 'secondary', run: () => { set({ signup: null }); back(); } }, { label: t('계속 작성'), run: onStay }]} />
  );
}

// ---------- 소셜 가입: 닉네임 · 약관 ----------
function SignupConsent() {
  const s = useStore();
  const start = s.signup?.name || '';
  const [nick, setNick] = useState(start);
  const [c, setC] = useState({});
  const [tried, setTried] = useState(false);
  const [leave, setLeave] = useState(false);
  const [failed, setFailed] = useState(false);
  const [term, setTerm] = useState(null);
  const dup = s.users.some((u) => u.nickname === nick.trim());
  // 받아 온 이름(예: '蓮' 한 글자)은 고치거나 시작하기를 누르기 전엔 빨갛게 보이지 않게
  const nickErr = !nick ? (tried ? t('닉네임을 입력해 주세요') : null)
    : !NICK_RE.test(nick.trim()) ? (tried || nick !== start ? t('한글, 영문, 숫자 2~10자로 입력해 주세요') : null)
    : dup ? t('이미 사용 중인 닉네임이에요') : null;
  const dirty = nick !== start || Object.values(c).some(Boolean);

  const submit = () => {
    setTried(true);
    setFailed(false);
    if (!NICK_RE.test(nick.trim()) || dup || !reqOk(c)) return;
    if (s.sim.signupFail) return setFailed(true);
    set({ consents: { ...s.consents, ...c } });
    const email = s.signup?.email || `${nick}@example.com`;
    createUser({ provider: s.signup?.provider || 'google', email, uid: email.split('@')[0], nickname: nick.trim() });
    toast(t('{name}님, 반가워요', { name: nick.trim() }));
  };

  return (
    <Screen
      header={<TopBar title={t('가입하기')} onBack={() => (dirty ? setLeave(true) : back())} />}
      footer={<>
        {failed && <Banner tone="red">{t('가입하지 못했어요. 잠시 후 다시 시도해 주세요.')}</Banner>}
        <Btn onClick={submit}>{t('동의하고 시작하기')}</Btn>
      </>}
      overlay={<>{leave && <LeaveDialog onStay={() => setLeave(false)} />}{term && <TermSheet k={term} onClose={() => setTerm(null)} />}</>}
    >
      <div className="col pt16 pb24" style={{ gap: 32 }}>
        {s.signup?.email && <span className="rowx g8 small">{(() => { const M = PROVIDERS[s.signup.provider]?.Mark || GoogleG; return <M size={16} />; })()}{s.signup.email}</span>}
        <Field label={t('닉네임')} required count={`${nick.length}/10`} error={nickErr} hint={t('한글, 영문, 숫자 2~10자 · 나중에 MY에서 바꿀 수 있어요')}>
          <input className={`input${nickErr ? ' err' : ''}`} value={nick} maxLength={10} placeholder={t('예: 커피한잔')} onChange={(e) => setNick(e.target.value)} />
        </Field>
        <Terms value={c} onChange={setC} error={tried && !reqOk(c)} onView={setTerm} />
      </div>
    </Screen>
  );
}
SignupConsent.label = '가입 · 닉네임 · 약관';

// ---------- 아이디 가입: 약관 + 정보 입력 ----------
function SignupInfo() {
  const s = useStore();
  const [c, setC] = useState({});
  const [f, setF] = useState({ uid: '', nick: null, pw: '', pw2: '', email: '', year: String(s.survey.birth?.y || ''), gender: GENDERS.includes(s.survey.gender) ? s.survey.gender : '', job: !s.survey.job ? '' : JOBS.includes(s.survey.job) ? s.survey.job : '기타' });
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const [leave, setLeave] = useState(false);
  const [failed, setFailed] = useState(false);
  const [term, setTerm] = useState(null);
  const maxYear = new Date().getFullYear() - 14;

  // 닉네임은 직접 고치기 전까지 아이디를 그대로 따라간다
  const nick = (f.nick ?? f.uid).trim();
  const errs = {
    uid: !f.uid ? t('아이디를 입력해 주세요') : !UID.test(f.uid) ? t('영문, 숫자 4~16자로 입력해 주세요') : s.users.some((u) => u.uid === f.uid) ? t('이미 사용 중인 아이디예요') : null,
    nick: !nick ? (f.nick == null ? null /* 아이디를 따라가는 중이면 아이디 오류만 */ : t('닉네임을 입력해 주세요')) : !NICK_RE.test(nick) ? t('한글, 영문, 숫자 2~10자로 입력해 주세요') : s.users.some((u) => u.nickname === nick) ? t('이미 사용 중인 닉네임이에요') : null,
    pw: !f.pw ? t('비밀번호를 입력해 주세요') : !PW.test(f.pw) ? t('영문, 숫자, 특수문자를 포함해 8자 이상 입력해 주세요') : null,
    pw2: !f.pw2 ? t('비밀번호를 한 번 더 입력해 주세요') : f.pw2 !== f.pw ? t('비밀번호가 서로 달라요') : null,
    email: !f.email.trim() ? t('이메일을 입력해 주세요') : !EMAIL.test(f.email) ? t('이메일 형식을 확인해 주세요') : s.users.some((u) => u.email === f.email) ? t('이미 가입된 이메일이에요') : null,
    year: !f.year ? t('출생연도를 입력해 주세요') : +f.year > maxYear && +f.year <= maxYear + 14 ? t('만 14세 이상만 가입할 수 있어요') : !(+f.year >= 1900 && +f.year <= maxYear) ? t('출생연도를 확인해 주세요') : null,
    job: !f.job ? t('직업을 선택해 주세요') : null,
  };
  // 시작하기를 눌렀을 땐 빨간 줄을 한꺼번에 띄우지 않고 위에서부터 첫 오류 하나만 (고치면 다음 것). 직접 건드린 칸은 바로 보여 준다
  const firstErr = !reqOk(c) ? 'terms' : ['uid', 'nick', 'pw', 'pw2', 'email', 'year', 'job'].find((k) => errs[k]);
  // 시작하기를 누른 순간의 첫 오류(shownErr)만 보여 준다. 그 칸을 고쳐도 다음 칸이 저절로 빨개지지 않고, 다시 누르면 다음 것
  const [shownErr, setShownErr] = useState(null);
  const show = (k) => (touched[k] || shownErr === k ? errs[k] : null);
  const bind = (k) => ({
    value: f[k],
    onChange: (e) => setF({ ...f, [k]: e.target.value }),
    onBlur: () => setTouched({ ...touched, [k]: true }),
    className: `input${show(k) ? ' err' : ''}`,
  });
  const dirty = !!(f.uid || f.pw || f.email || Object.values(c).some(Boolean));

  const submit = () => {
    setTried(true);
    setFailed(false);
    setShownErr(firstErr);
    if (Object.values(errs).some(Boolean) || !reqOk(c)) {
      // 오류 표시가 그려진 다음 첫 오류 칸으로 스크롤하고 커서를 둔다. 약관이면 '모두 동의' 줄이 보이게 약관 묶음 위로
      requestAnimationFrame(() => {
        const el = firstErr === 'terms' ? document.querySelector('.viewport .termall') : document.querySelector('.viewport .input.err, .viewport .error');
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (el?.classList.contains('input')) el.focus({ preventScroll: true });
      });
      return;
    }
    if (s.sim.signupFail) return setFailed(true);
    set({ consents: { ...s.consents, ...c } });
    merge('survey', { gender: f.gender || '답하지 않을래요', job: f.job === '기타' && s.survey.job && !JOBS.includes(s.survey.job) ? s.survey.job : f.job, birth: { ...s.survey.birth, y: +f.year } });
    createUser({ provider: 'id', uid: f.uid, password: f.pw, email: f.email, nickname: nick });
    toast(t('{name}님, 반가워요', { name: nick }));
  };

  return (
    <Screen
      header={<TopBar title={t('회원가입')} onBack={() => (dirty ? setLeave(true) : back())} />}
      footer={<>
        {failed && <Banner tone="red">{t('가입하지 못했어요. 잠시 후 다시 시도해 주세요.')}</Banner>}
        <Btn onClick={submit}>{t('시작하기')}</Btn>
      </>}
      overlay={<>{leave && <LeaveDialog onStay={() => setLeave(false)} />}{term && <TermSheet k={term} onClose={() => setTerm(null)} />}</>}
    >
      <div className="col pt16 pb24" style={{ gap: 28 }}>
        <div className="col g8">
          <span className="h2">{t('가입 정보를 알려 주세요')}</span>
          <span className="sub">{t('로그인에 사용할 정보와 기본 정보를 입력해 주세요')}</span>
        </div>
        <Terms value={c} onChange={setC} error={shownErr === 'terms' && !reqOk(c)} onView={setTerm} />
        <Field label={t('아이디')} required hint={t('영문, 숫자 4~16자')} error={show('uid')}>
          <input {...bind('uid')} autoComplete="username" maxLength={16} placeholder={t('예: curatio01')} />
        </Field>
        <Field label={t('닉네임')} required count={`${nick.length}/10`} hint={t('앱에서 나를 부르는 이름이에요 · 처음엔 아이디와 같아요')} error={show('nick')}>
          <input className={`input${show('nick') ? ' err' : ''}`} value={f.nick ?? f.uid} maxLength={10} placeholder={t('예: 커피한잔')} onChange={(e) => setF({ ...f, nick: e.target.value })} onBlur={() => setTouched({ ...touched, nick: true })} />
        </Field>
        <Field label={t('비밀번호')} required hint={t('영문, 숫자, 특수문자 포함 8자 이상')} error={(f.pw2 && f.pw2 !== f.pw ? show('pw2') : null) || show('pw') || show('pw2')}>
          <input {...bind('pw')} type="password" autoComplete="new-password" placeholder={t('비밀번호를 입력해 주세요')} />
          <input {...bind('pw2')} className={`input${show('pw2') ? ' err' : ''}`} type="password" autoComplete="new-password" placeholder={t('비밀번호를 한 번 더 입력해 주세요')} />
        </Field>
        <Field label={t('이메일')} required error={show('email')}>
          <input {...bind('email')} type="email" autoComplete="email" placeholder="example@email.com" />
        </Field>
        <Field label={t('출생연도')} required error={show('year')}>
          <input {...bind('year')} inputMode="numeric" maxLength={4} placeholder={t('예: 1995')} />
        </Field>
        <Field label={t('성별 (선택)')} hint={t('결과를 해석할 때만 참고해요')}>
          <div className="rowx g8">
            {GENDERS.map((g) => <Btn key={g} kind={f.gender === g ? 'soft' : 'secondary'} size="md" aria-pressed={f.gender === g} onClick={() => setF({ ...f, gender: g })} style={{ width: 'auto', flex: '1 1 auto', padding: '0 14px', whiteSpace: 'nowrap', ...(f.gender === g ? { boxShadow: 'inset 0 0 0 2px var(--teal)' } : {}) }}>{t(g)}</Btn>)}
          </div>
        </Field>
        <Field label={t('직업')} required error={show('job')}>
          <select {...bind('job')} onBlur={() => setTouched({ ...touched, job: true })}>
            <option value="">{t('직업을 선택해 주세요')}</option>
            {JOBS.map((j) => <option key={j} value={j}>{t(j)}</option>)}
          </select>
        </Field>
      </div>
    </Screen>
  );
}
SignupInfo.label = '아이디 가입 · 정보 입력';

export default { login: Login, idLogin: IdLogin, signupConsent: SignupConsent, signupInfo: SignupInfo };
