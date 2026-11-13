import { useEffect, useLayoutEffect, useRef, useState } from 'react';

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
    pick: '바꾸고 싶은 곳을 눌러 주세요', whole: '화면 전체에 대한 의견', stop: '취소', part: '고른 곳', repick: '다시 고르기', wholeLabel: '화면 전체',
    k: { button: '버튼', link: '링크', input: '입력칸', image: '이미지', title: '제목', item: '항목', text: '문구', area: '영역' },
  },
  en: {
    open: 'Give feedback', short: 'Feedback', title: 'Feedback on this mockup', sub: 'Tell us what felt off or what you would change. We use it to improve the app.',
    bug: 'Something is wrong', idea: 'I would change this', etc: 'Other',
    ph: 'Describe it in as much detail as you can', name: 'Name (optional)', screen: 'Current screen',
    send: 'Send', sending: 'Sending…', cancel: 'Close',
    sent: 'Sent. Thank you!', local: 'Saved on this device. It has not been sent to the sheet yet.',
    fail: 'Could not send, so it was saved on this device only.', more: 'Write another',
    pick: 'Tap the part you want changed', whole: 'About the whole screen', stop: 'Cancel', part: 'Selected', repick: 'Pick again', wholeLabel: 'Whole screen',
    k: { button: 'button', link: 'link', input: 'input', image: 'image', title: 'title', item: 'item', text: 'text', area: 'area' },
  },
  ja: {
    open: 'ご意見を送る', short: 'ご意見', title: 'このモックへのご意見', sub: '使いにくい点や、変えたほうがよい点を書いてください。アプリの改善に使います。',
    bug: '問題があります', idea: 'こう変えてほしい', etc: 'その他',
    ph: 'できるだけ詳しく書いてください', name: 'お名前（任意）', screen: '今の画面',
    send: '送信', sending: '送信中…', cancel: '閉じる',
    sent: '送信しました。ありがとうございます！', local: 'この端末に保存しました。シートにはまだ送信されていません。',
    fail: '送信できなかったため、この端末にのみ保存しました。', more: 'もう一件書く',
    pick: '変えてほしい場所をタップしてください', whole: '画面全体について', stop: 'キャンセル', part: '選んだ場所', repick: '選び直す', wholeLabel: '画面全体',
    k: { button: 'ボタン', link: 'リンク', input: '入力欄', image: '画像', title: 'タイトル', item: '項目', text: '文言', area: 'エリア' },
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
const COLS = [['at', '시각'], ['type', '종류'], ['text', '내용'], ['name', '이름'], ['screenLabel', '화면'], ['part', '고른 곳'], ['pos', '위치'], ['screen', '화면 코드'], ['locale', '언어'], ['os', '기기'], ['user', '데모 사용자'], ['sent', '시트 전송'], ['url', '주소'], ['ua', '브라우저']];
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

// 누른 곳을 사람이 읽을 이름으로: 「글로 쓰기」 버튼
const KIND = [['button, [role="button"], [role="tab"], [role="radio"], [role="switch"]', 'button'], ['a', 'link'], ['input, textarea, select', 'input'], ['img, svg', 'image'], ['h1, h2, h3, h4, .h1, .h2, .h3', 'title'], ['label, li', 'item'], ['p, span, b, strong', 'text']];
function describe(el, vp, L) {
  let node = el, kind = 'area';
  for (const [sel, k] of KIND) { const n = el.closest(sel); if (n && vp.contains(n)) { node = n; kind = k; break; } }
  if (kind === 'image') { const b = node.closest('button, a, [role="button"]'); if (b && vp.contains(b)) { node = b; kind = b.tagName === 'A' ? 'link' : 'button'; } }
  const raw = (node.getAttribute('aria-label') || node.getAttribute('alt') || node.getAttribute('placeholder') || node.innerText || '').replace(/\s+/g, ' ').trim();
  const txt = raw.length > 30 ? raw.slice(0, 30) + '…' : raw;
  return { node, label: txt ? `「${txt}」 ${L.k[kind]}` : L.k[kind] };
}
const rectOf = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
const viewport = () => document.querySelector('.phone .viewport') || document.querySelector('.phone');

// ctx(): 지금 화면 · 언어 · 기기 · 데모 사용자. 보낼 때의 값을 쓰려고 함수로 받는다
// 순서: 버튼 → 말풍선 커서로 바꾸고 싶은 곳 누르기(pick) → 그 곳을 표시한 채 의견 쓰기(form)
export default function Feedback({ locale, ctx }) {
  const L = TEXT[locale] || TEXT.ko;
  const [mode, setMode] = useState(null); // null | 'pick' | 'form'
  const [hover, setHover] = useState(null); // 고르는 중 마우스 아래 칸
  const [part, setPart] = useState(null); // { label, pos, rect, x, y } · 화면 전체면 rect 없음
  const [type, setType] = useState('idea');
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // 'sent' | 'local' | 'fail'
  const [at, setAt] = useState(null); // 고르기 시작한 순간의 화면 (쓰는 동안 바뀌지 않게)
  const box = useRef(null);
  const formRef = useRef(null);
  const [place, setPlace] = useState(null); // 넓은 화면에서 입력창 위치: 피그마 댓글처럼 고른 곳 바로 옆
  const Lref = useRef(L); Lref.current = L;

  const close = () => { setMode(null); setHover(null); setPart(null); };
  const start = () => { setAt(ctx()); setDone(null); setPart(null); setHover(null); setMode('pick'); };
  const whole = () => { setPart({ label: L.wholeLabel, pos: '' }); setHover(null); setMode('form'); };

  // 테스트 패널 맨 위의 버튼으로도 시작한다
  useEffect(() => {
    window.addEventListener('curatio-feedback-open', start);
    return () => window.removeEventListener('curatio-feedback-open', start);
  });

  useEffect(() => {
    if (!mode) return undefined;
    const esc = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', esc);
    if (mode === 'form') box.current?.focus();
    return () => window.removeEventListener('keydown', esc);
  }, [mode, done]);

  // 고르는 동안: 폰 화면 안의 누르기는 앱으로 가지 않게 막고, 누른 칸을 기억한다
  useEffect(() => {
    if (mode !== 'pick') return undefined;
    document.body.classList.add('fb-picking');
    const inside = (e) => { const vp = viewport(); return vp && e.target instanceof Element && vp.contains(e.target); };
    const block = (e) => { if (inside(e)) { e.preventDefault(); e.stopPropagation(); } };
    const move = (e) => { if (!inside(e)) { setHover(null); return; } setHover(rectOf(describe(e.target, viewport(), Lref.current).node)); };
    const choose = (e) => {
      if (!inside(e)) return;
      block(e);
      // 고르기가 끝나면 아래 막기가 풀리는데, 같은 누르기의 mouseup · click 은 그 뒤에 온다. 그 한 번은 앱으로 가지 않게 삼킨다
      const swallow = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      ['mouseup', 'click'].forEach((t) => window.addEventListener(t, swallow, { capture: true, once: true }));
      setTimeout(() => ['mouseup', 'click'].forEach((t) => window.removeEventListener(t, swallow, { capture: true })), 500);
      const vp = viewport(), v = vp.getBoundingClientRect();
      const d = describe(e.target, vp, Lref.current);
      const x = Math.round(((e.clientX - v.left) / v.width) * 100), y = Math.round(((e.clientY - v.top) / v.height) * 100);
      setPart({ label: d.label, pos: `가로 ${x}% · 세로 ${y}%`, rect: rectOf(d.node), x: e.clientX, y: e.clientY });
      setHover(null);
      setMode('form');
    };
    const opts = { capture: true, passive: false };
    const blocked = ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'dblclick', 'contextmenu'];
    blocked.forEach((t) => window.addEventListener(t, block, opts));
    window.addEventListener('pointerup', choose, opts);
    window.addEventListener('pointermove', move, true);
    return () => {
      document.body.classList.remove('fb-picking');
      blocked.forEach((t) => window.removeEventListener(t, block, opts));
      window.removeEventListener('pointerup', choose, opts);
      window.removeEventListener('pointermove', move, true);
    };
  }, [mode]);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    // 시트의 열은 그대로 두고 '화면' · '화면 코드' 칸에 고른 곳과 위치를 함께 적는다 (스크립트를 다시 배포하지 않아도 되게)
    const where = part?.label || L.wholeLabel, pos = part?.pos || '';
    const item = {
      at: new Date().toISOString(), type: L[type], text: text.trim(), name: name.trim(), ...at,
      part: where, pos,
      screenLabel: `${at?.screenLabel || at?.screen} › ${where}`,
      screen: pos ? `${at?.screen} @ ${pos}` : at?.screen,
      url: location.href, ua: navigator.userAgent, sent: false,
    };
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

  useLayoutEffect(() => {
    const f = formRef.current;
    if (mode !== 'form' || !f || part?.x == null) { setPlace(null); return; }
    // 좁은 화면: 아래에서 올라오는 입력창이 고른 곳을 덮으면 위에서 내려오게
    if (window.innerWidth <= 1000) { setPlace(part.y > window.innerHeight * 0.45 ? 'top' : null); return; }
    const w = f.offsetWidth, h = f.offsetHeight, gap = 18, W = window.innerWidth, H = window.innerHeight;
    const right = part.rect.left + part.rect.width;
    const left = right + gap + w <= W - 16 ? right + gap : part.rect.left - gap - w >= 16 ? part.rect.left - gap - w : Math.min(W - w - 16, part.x + gap);
    const top = Math.min(Math.max(16, part.y - 40), Math.max(16, H - h - 16));
    setPlace({ left, top });
  }, [mode, part, done]);

  const r = mode === 'pick' ? hover : mode === 'form' && !done ? part?.rect : null;
  return (
    <>
      <button type="button" className="fbfab" onClick={() => (mode === 'pick' ? close() : start())} aria-pressed={mode === 'pick'}><span aria-hidden="true">💬</span><span className="lbl">{L.open}</span><span className="short">{L.short}</span></button>
      {r && <div className="fbhl" style={{ left: r.left - 3, top: r.top - 3, width: r.width + 6, height: r.height + 6 }} aria-hidden="true" />}
      {mode === 'form' && !done && part?.x != null && <div className="fbpin" style={{ left: part.x, top: part.y }} aria-hidden="true" />}
      {mode === 'pick' && (
        <div className="fbbar" role="status">
          <span className="msg"><span aria-hidden="true">💬</span> {L.pick}</span>
          <button type="button" onClick={whole}>{L.whole}</button>
          <button type="button" className="x" onClick={close}>{L.stop}</button>
        </div>
      )}
      {mode === 'form' && (
        <div className={`fbdim${place === 'top' ? ' top' : place ? ' pinned' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
          <form ref={formRef} className="fb" style={place?.left != null ? { position: 'fixed', left: place.left, top: place.top } : undefined} role="dialog" aria-modal="true" aria-label={L.title} onSubmit={submit}>
            <h3>{L.title}</h3>
            {done ? (
              <>
                <p className={`fbmsg ${done}`} role="status">{L[done]}</p>
                <div className="fbrow">
                  <button type="button" className="ghost" onClick={close}>{L.cancel}</button>
                  <button type="button" className="main" ref={box} onClick={start}>{L.more}</button>
                </div>
              </>
            ) : (
              <>
                <div className="fbpart">
                  <div><span>{L.screen} · {L.part}</span><b>{at?.screenLabel || at?.screen} › {part?.label}</b></div>
                  <button type="button" onClick={() => { setPart(null); setMode('pick'); }}>{L.repick}</button>
                </div>
                <div className="fbtypes" role="radiogroup">
                  {TYPES.map((k) => <button type="button" key={k} role="radio" aria-checked={type === k} onClick={() => setType(k)}>{L[k]}</button>)}
                </div>
                <textarea ref={box} value={text} onChange={(e) => setText(e.target.value)} placeholder={L.ph} rows={5} maxLength={2000} />
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L.name} maxLength={40} />
                <div className="fbrow">
                  <button type="button" className="ghost" onClick={close}>{L.cancel}</button>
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
