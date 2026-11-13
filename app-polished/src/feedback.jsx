import { useEffect, useRef, useState } from 'react';

// 목업 의견 받기. 앱 기능이 아니라 테스트용 도구다 (폰 틀 밖에 뜬다).
// 받은 의견은 ① 이 기기(localStorage)에 늘 저장하고 ② 주소가 있으면 구글 시트로도 보낸다.
// 주소: tools/feedback-sheet.gs 를 구글 시트에 붙여 배포하면 나오는 웹 앱 주소.
// Vercel 환경 변수 VITE_FEEDBACK_URL 로 넣거나, 아래 상수에 직접 적는다.
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbwrR2STG60BSImSVxxt-yN0d2MgRnwYjnFlYixsso2aCpP0I4xODqsu16zjuiRiemBF/exec';
export const FEEDBACK_URL = import.meta.env.VITE_FEEDBACK_URL || SHEET_URL;

const KEY = 'curatio.feedback';
const TYPES = ['bug', 'idea', 'etc'];
const TEXT = {
  ko: {
    open: '의견 남기기', short: '의견', title: '이 목업에 대한 의견', sub: '불편한 점이나 바꾸면 좋을 점을 적어 주세요. 앱을 고치는 데 써요.',
    bug: '문제가 있어요', idea: '이렇게 바꾸면 좋겠어요', etc: '기타',
    ph: '어떤 점이 그런지 자세히 적어 주세요', name: '이름 (선택)', screen: '지금 화면',
    send: '보내기', sending: '보내는 중…', cancel: '닫기',
    sent: '의견을 보냈어요. 고맙습니다!', local: '이 기기에 저장했어요. 아직 시트로 보내지지는 않아요.',
    fail: '보내지 못해서 이 기기에만 저장했어요.', more: '하나 더 쓰기',
  },
  en: {
    open: 'Give feedback', short: 'Feedback', title: 'Feedback on this mockup', sub: 'Tell us what felt off or what you would change. We use it to improve the app.',
    bug: 'Something is wrong', idea: 'I would change this', etc: 'Other',
    ph: 'Describe it in as much detail as you can', name: 'Name (optional)', screen: 'Current screen',
    send: 'Send', sending: 'Sending…', cancel: 'Close',
    sent: 'Sent. Thank you!', local: 'Saved on this device. It has not been sent to the sheet yet.',
    fail: 'Could not send, so it was saved on this device only.', more: 'Write another',
  },
  ja: {
    open: 'ご意見を送る', short: 'ご意見', title: 'このモックへのご意見', sub: '使いにくい点や、変えたほうがよい点を書いてください。アプリの改善に使います。',
    bug: '問題があります', idea: 'こう変えてほしい', etc: 'その他',
    ph: 'できるだけ詳しく書いてください', name: 'お名前（任意）', screen: '今の画面',
    send: '送信', sending: '送信中…', cancel: '閉じる',
    sent: '送信しました。ありがとうございます！', local: 'この端末に保存しました。シートにはまだ送信されていません。',
    fail: '送信できなかったため、この端末にのみ保存しました。', more: 'もう一件書く',
  },
};

export function savedFeedback() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function keep(item) {
  try { localStorage.setItem(KEY, JSON.stringify([...savedFeedback(), item])); } catch { /* 저장이 막힌 브라우저 */ }
  window.dispatchEvent(new Event('curatio-feedback')); // 테스트 패널의 개수 갱신
}

// 받은 의견을 표 파일로. 엑셀이 한글을 읽도록 BOM을 붙인다
const COLS = [['at', '시각'], ['type', '종류'], ['text', '내용'], ['name', '이름'], ['screenLabel', '화면'], ['screen', '화면 코드'], ['locale', '언어'], ['os', '기기'], ['user', '데모 사용자'], ['sent', '시트 전송'], ['url', '주소'], ['ua', '브라우저']];
export function downloadFeedback() {
  // = + - @ 로 시작하는 글이 엑셀에서 수식으로 실행되지 않게 앞에 ' 를 붙인다
  const cell = (v) => { const t = String(v ?? ''); return `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
  const rows = [COLS.map(([, h]) => cell(h)), ...savedFeedback().map((r) => COLS.map(([k]) => cell(r[k])))];
  const blob = new Blob(['﻿' + rows.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `curatio-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ctx(): 지금 화면 · 언어 · 기기 · 데모 사용자. 보낼 때의 값을 쓰려고 함수로 받는다
export default function Feedback({ locale, ctx }) {
  const L = TEXT[locale] || TEXT.ko;
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('bug');
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // 'sent' | 'local' | 'fail'
  const [at, setAt] = useState(null); // 창을 연 순간의 화면 (쓰는 동안 바뀌지 않게)
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    box.current?.focus();
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, done]);

  const show = () => { setAt(ctx()); setDone(null); setOpen(true); };
  // 테스트 패널 맨 위의 버튼으로도 연다
  useEffect(() => {
    window.addEventListener('curatio-feedback-open', show);
    return () => window.removeEventListener('curatio-feedback-open', show);
  });
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    const item = { at: new Date().toISOString(), type: L[type], text: text.trim(), name: name.trim(), ...at, url: location.href, ua: navigator.userAgent, sent: false };
    let result = 'local';
    if (FEEDBACK_URL) {
      try {
        // 구글 Apps Script 는 CORS 응답을 주지 않아서 no-cors 로 보낸다. 응답 내용은 읽을 수 없고 연결 실패만 알 수 있다
        await fetch(FEEDBACK_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(item) });
        item.sent = true;
        result = 'sent';
      } catch { result = 'fail'; }
    }
    keep(item);
    setBusy(false);
    setText('');
    setDone(result);
  };

  return (
    <>
      <button type="button" className="fbfab" onClick={show}><span aria-hidden="true">💬</span><span className="lbl">{L.open}</span><span className="short">{L.short}</span></button>
      {open && (
        <div className="fbdim" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <form className="fb" role="dialog" aria-modal="true" aria-label={L.title} onSubmit={submit}>
            <h3>{L.title}</h3>
            {done ? (
              <>
                <p className={`fbmsg ${done}`} role="status">{L[done]}</p>
                <div className="fbrow">
                  <button type="button" className="ghost" onClick={() => setOpen(false)}>{L.cancel}</button>
                  <button type="button" className="main" ref={box} onClick={() => { setAt(ctx()); setDone(null); }}>{L.more}</button>
                </div>
              </>
            ) : (
              <>
                <p className="fbsub">{L.sub}</p>
                <div className="fbtypes" role="radiogroup">
                  {TYPES.map((k) => <button type="button" key={k} role="radio" aria-checked={type === k} onClick={() => setType(k)}>{L[k]}</button>)}
                </div>
                <textarea ref={box} value={text} onChange={(e) => setText(e.target.value)} placeholder={L.ph} rows={5} maxLength={2000} />
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L.name} maxLength={40} />
                <p className="fbctx">{L.screen}: <b>{at?.screenLabel || at?.screen}</b></p>
                <div className="fbrow">
                  <button type="button" className="ghost" onClick={() => setOpen(false)}>{L.cancel}</button>
                  <button type="submit" className="main" disabled={!text.trim() || busy}>{busy ? L.sending : L.send}</button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
}
