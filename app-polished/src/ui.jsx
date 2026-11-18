// 공통 부품. 화면 파일은 이 부품을 조합해서 만든다.
import { useEffect, useRef } from 'react';
import { back, current, getState, go, reset, toast, useStore } from './store.js';
import { fmtWeekday, joinTime, splitTime, t } from './i18n.js';
import { profile } from './profiles.js';
import { BASE_MOODS, MOODS, dayKey, isToday, medOn, moodById, moodOn, lastDays, weekDays } from './logic.js';

export const img = (name) => `/assets/${name}.svg`;

// 리포트 '공유 · 저장': 공유 창이 있으면 공유, 없으면(데스크톱 · 일부 웹뷰) 내용을 복사하고 토스트에서 PDF 저장(인쇄)을 고를 수 있게
export async function shareText(title, text) {
  if (navigator.share) { try { await navigator.share({ title, text }); } catch { /* 취소 */ } return; }
  try {
    await navigator.clipboard.writeText(`${title}\n${text}`);
    toast(t('리포트 내용을 복사했어요'), { label: t('PDF로 저장'), run: () => window.print() }, 5000);
  } catch {
    toast(t('인쇄 창에서 PDF로 저장할 수 있어요'));
    window.print();
  }
}

// ---------- 아이콘 (Phosphor, 256 기준) ----------
const P = {
  house: 'M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z',
  houseFill: 'M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z',
  file: 'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z',
  fileFill: 'M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,176H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm-8-56V44l44,44Z',
  mic: 'M128,176a48.05,48.05,0,0,0,48-48V64a48,48,0,0,0-96,0v64A48.05,48.05,0,0,0,128,176ZM96,64a32,32,0,0,1,64,0v64a32,32,0,0,1-64,0Zm40,143.6V240a8,8,0,0,1-16,0V207.6A80.11,80.11,0,0,1,48,128a8,8,0,0,1,16,0,64,64,0,0,0,128,0,8,8,0,0,1,16,0A80.11,80.11,0,0,1,136,207.6Z',
  chat: 'M116,128a12,12,0,1,1,12,12A12,12,0,0,1,116,128ZM84,140a12,12,0,1,0-12-12A12,12,0,0,0,84,140Zm88,0a12,12,0,1,0-12-12A12,12,0,0,0,172,140Zm60-76V192a16,16,0,0,1-16,16H83l-32.6,28.16-.09.07A15.89,15.89,0,0,1,40,240a16.13,16.13,0,0,1-6.8-1.52A15.85,15.85,0,0,1,24,224V64A16,16,0,0,1,40,48H216A16,16,0,0,1,232,64ZM40,224h0ZM216,64H40V224l34.77-30A8,8,0,0,1,80,192H216Z',
  user: 'M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z',
  back: 'M165.66,202.34a8,8,0,0,1-11.32,11.32l-80-80a8,8,0,0,1,0-11.32l80-80a8,8,0,0,1,11.32,11.32L91.31,128Z',
  caret: 'M181.66,133.66l-80,80a8,8,0,0,1-11.32-11.32L164.69,128,90.34,53.66a8,8,0,0,1,11.32-11.32l80,80A8,8,0,0,1,181.66,133.66Z',
  down: 'M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z',
  calendar: 'M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Z',
  check: 'M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z',
  pill: 'M216.42,39.6a53.26,53.26,0,0,0-75.32,0L39.6,141.09a53.26,53.26,0,0,0,75.32,75.31h0L216.43,114.91A53.31,53.31,0,0,0,216.42,39.6ZM103.61,205.09h0a37.26,37.26,0,0,1-52.7-52.69L96,107.31,148.7,160ZM205.11,103.6,160,148.69,107.32,96l45.1-45.09a37.26,37.26,0,0,1,52.69,52.69ZM189.68,82.34a8,8,0,0,1,0,11.32l-24,24a8,8,0,1,1-11.31-11.32l24-24A8,8,0,0,1,189.68,82.34Z',
  pillFill: 'M216.42,39.6a53.26,53.26,0,0,0-75.32,0L39.6,141.09a53.26,53.26,0,0,0,75.32,75.32L216.42,114.91A53.31,53.31,0,0,0,216.42,39.6Z',
  plus: 'M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z',
  heart: 'M178,40c-20.65,0-38.73,8.88-50,23.89C116.73,48.88,98.65,40,78,40a62.07,62.07,0,0,0-62,62c0,70,103.79,126.66,108.21,129a8,8,0,0,0,7.58,0C136.21,228.66,240,172,240,102A62.07,62.07,0,0,0,178,40ZM128,214.8C109.74,204.16,32,155.69,32,102A46.06,46.06,0,0,1,78,56c19.45,0,35.78,10.36,42.6,27a8,8,0,0,0,14.8,0c6.82-16.67,23.15-27,42.6-27a46.06,46.06,0,0,1,46,46C224,155.61,146.24,204.15,128,214.8Z',
  checkBox: 'M205.66,85.66l-96,96a8,8,0,0,1-11.32,0l-40-40a8,8,0,0,1,11.32-11.32L104,164.69l90.34-90.35a8,8,0,0,1,11.32,11.32Z',
  bell: 'M221.8,175.94C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.81a40,40,0,0,0,78.38,0H208a16,16,0,0,0,13.8-24.06ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216ZM48,184c7.7-13.24,16-43.92,16-80a64,64,0,1,1,128,0c0,36.05,8.28,66.73,16,80Z',
  pencil: 'M227.31,73.37,182.63,28.68a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H92.69A15.86,15.86,0,0,0,104,219.31L227.31,96a16,16,0,0,0,0-22.63ZM92.69,208H48V163.31l88-88L180.69,120ZM192,108.68,147.31,64l24-24L216,84.68Z',
  clock: 'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z',
  chart: 'M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V48a8,8,0,0,1,16,0v94.37L90.73,98a8,8,0,0,1,10.07-.38l58.81,44.11L218.73,90a8,8,0,1,1,10.54,12l-64,56a8,8,0,0,1-10.07.38L96.39,114.29,40,163.63V200H224A8,8,0,0,1,232,208Z',
  warn: 'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm-8-80V80a8,8,0,0,1,16,0v56a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,172Z',
  x: 'M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z',
  up: 'M205.66,117.66a8,8,0,0,1-11.32,0L136,59.31V216a8,8,0,0,1-16,0V59.31L61.66,117.66a8,8,0,0,1-11.32-11.32l72-72a8,8,0,0,1,11.32,0l72,72A8,8,0,0,1,205.66,117.66Z',
  repeat: 'M24,128A72.08,72.08,0,0,1,96,56H204.69L194.34,45.66a8,8,0,0,1,11.32-11.32l24,24a8,8,0,0,1,0,11.32l-24,24a8,8,0,0,1-11.32-11.32L204.69,72H96a56.06,56.06,0,0,0-56,56,8,8,0,0,1-16,0Zm200-8a8,8,0,0,0-8,8,56.06,56.06,0,0,1-56,56H51.31l10.35-10.34a8,8,0,0,0-11.32-11.32l-24,24a8,8,0,0,0,0,11.32l24,24a8,8,0,0,0,11.32-11.32L51.31,200H160a72.08,72.08,0,0,0,72-72A8,8,0,0,0,224,120Z',
  dots: 'M140,128a12,12,0,1,1-12-12A12,12,0,0,1,140,128ZM128,72a12,12,0,1,0-12-12A12,12,0,0,0,128,72Zm0,112a12,12,0,1,0,12,12A12,12,0,0,0,128,184Z',
  tag: 'M243.31,136,144,36.69A15.86,15.86,0,0,0,132.69,32H40a8,8,0,0,0-8,8v92.69A15.86,15.86,0,0,0,36.69,144L136,243.31a16,16,0,0,0,22.63,0l84.68-84.68a16,16,0,0,0,0-22.63Zm-96,96L48,132.69V48h84.69L232,147.31ZM96,84A12,12,0,1,1,84,72,12,12,0,0,1,96,84Z',
  kit: 'M216,56H176V48a24,24,0,0,0-24-24H104A24,24,0,0,0,80,48v8H40A16,16,0,0,0,24,72V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V72A16,16,0,0,0,216,56ZM96,48a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96ZM216,200H40V72H216V200Zm-56-64a8,8,0,0,1-8,8H136v16a8,8,0,0,1-16,0V144H104a8,8,0,0,1,0-16h16V112a8,8,0,0,1,16,0v16h16A8,8,0,0,1,160,136Z',
  pin: 'M128,64a40,40,0,1,0,40,40A40,40,0,0,0,128,64Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,128,128Zm0-112a88.1,88.1,0,0,0-88,88c0,31.4,14.51,64.68,42,96.25a254.19,254.19,0,0,0,41.45,38.3,8,8,0,0,0,9.18,0A254.19,254.19,0,0,0,174,200.25c27.45-31.57,42-64.85,42-96.25A88.1,88.1,0,0,0,128,16Zm0,206c-16.53-13-72-60.75-72-118a72,72,0,0,1,144,0C200,161.23,144.53,209,128,222Z',
  clipboard: 'M168,152a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,152Zm-8-40H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm56-64V216a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V48A16,16,0,0,1,56,32H92.26a47.92,47.92,0,0,1,71.48,0H200A16,16,0,0,1,216,48ZM96,64h64a32,32,0,0,0-64,0ZM200,48H173.25A47.93,47.93,0,0,1,176,64v8a8,8,0,0,1-8,8H88a8,8,0,0,1-8-8V64a47.93,47.93,0,0,1,2.75-16H56V216H200Z',
  lock: 'M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208V208Zm-68-56a12,12,0,1,1-12-12A12,12,0,0,1,140,152Z',
  share: 'M237.66,106.35l-80-80A8,8,0,0,0,144,32V72.35c-25.94,2.22-54.59,14.92-78.16,34.91-28.38,24.08-46.05,55.11-49.76,87.37a12,12,0,0,0,20.68,9.58h0c11-11.71,50.14-48.74,107.24-52V192a8,8,0,0,0,13.66,5.65l80-80A8,8,0,0,0,237.66,106.35ZM160,172.69V144a8,8,0,0,0-8-8c-28.08,0-55.43,7.33-81.29,21.8a196.17,196.17,0,0,0-36.57,26.52c5.8-23.84,20.42-46.51,42.05-64.86C99.41,99.77,127.75,88,152,88a8,8,0,0,0,8-8V51.32L220.69,112Z',
  grid: 'M104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48v48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48v48Z',
  help: 'M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z',
  bulb: 'M176,232a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,232Zm40-128a87.55,87.55,0,0,1-33.64,69.21A16.24,16.24,0,0,0,176,186v6a16,16,0,0,1-16,16H96a16,16,0,0,1-16-16v-6a16,16,0,0,0-6.23-12.66A87.59,87.59,0,0,1,40,104.49C39.74,56.83,78.26,17.14,125.88,16A88,88,0,0,1,216,104Zm-16,0a72,72,0,0,0-73.74-72c-39,.92-70.47,33.39-70.26,72.39a71.65,71.65,0,0,0,27.64,56.3A32,32,0,0,1,96,186v6h64v-6a32.15,32.15,0,0,1,12.47-25.35A71.65,71.65,0,0,0,200,104Z',
};
export function Icon({ name, size = 24, color = 'currentColor', style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill={color} aria-hidden="true" style={{ flex: 'none', ...style }}>
      <path d={P[name] || P.dots} />
    </svg>
  );
}

// ---------- 화면 뼈대 ----------
// header: 위 고정, children: 스크롤 영역, footer: 아래 고정 버튼, tab: 하단 탭 표시
export function Screen({ header, children, footer, tab, fab, overlay, soft, pad = 24, mainRef, mainStyle }) {
  return (
    <div className={`scr${soft ? ' bg-soft' : ''}`}>
      {header && <div className="scr-head">{header}</div>}
      <div className="scr-main" ref={mainRef} style={{ paddingLeft: pad, paddingRight: pad, ...mainStyle }}>{children}</div>
      {footer && <div className="scr-foot">{footer}</div>}
      {fab}
      {tab && <TabBar active={tab} />}
      {overlay}
    </div>
  );
}

// ---------- 시스템 뒤로 (Android 뒤로 버튼) ----------
// 열린 시트·다이얼로그, 화면이 따로 정한 뒤로 동작(나가기 확인 등)을 먼저 처리하고, 없으면 화면을 하나 뒤로.
const backHandlers = [];
export function useBackHandler(fn, active = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return undefined;
    const h = () => ref.current?.();
    backHandlers.push(h);
    return () => { const i = backHandlers.lastIndexOf(h); if (i >= 0) backHandlers.splice(i, 1); };
  }, [active]);
}
export function systemBack() {
  const h = backHandlers.at(-1);
  if (h) return h();
  const top = current();
  const st = getState();
  if (st.nav.length === 1 && st.account && top.name !== 'home' && TABS.some((x) => x.name === top.name)) return reset('home');
  back();
}

export function TopBar({ title, onBack = back, right, progress, step, noBack }) {
  useBackHandler(onBack, !noBack && onBack !== back);
  return (
    <div className="topbar">
      <span className="side">{!noBack && <button className="iconbtn" aria-label={t('뒤로')} onClick={onBack}><Icon name="back" /></button>}</span>
      {progress != null ? <span className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.max(4, progress * 100)}%` }} /></span> : <span className="title">{title}</span>}
      {step ? <span className="step">{step}</span> : <span className="side">{right}</span>}
    </div>
  );
}

// 탭 화면 위쪽: 로고 + 오른쪽 아이콘
export function AppHeader({ title, right }) {
  return (
    <div className="apphead">
      {title ? <span className="h3" style={{ fontSize: 18, lineHeight: '26px', letterSpacing: '-0.02em' }}>{title}</span> : <span className="logo">CURATIO</span>}
      <span className="rowx">
        {right}
        <button className="iconbtn" aria-label={t('알림')} onClick={() => go('alarms')}><Icon name="bell" /></button>
      </span>
    </div>
  );
}

export const TABS = [
  { name: 'home', ko: '홈', icon: 'house', on: 'houseFill' },
  { name: 'records', ko: '기록', icon: 'file', on: 'fileFill' },
  { name: 'ai', ko: 'AI', icon: 'chat', on: 'chat' },
  { name: 'membership', ko: '멤버십', pro: true },
  { name: 'my', ko: 'MY', icon: 'user', on: 'user' },
];
export function TabBar({ active }) {
  return (
    <nav className="tabbar" aria-label={t('하단 탭')}>
      {TABS.map((x) => (
        <button key={x.name} aria-current={active === x.name ? 'page' : undefined} onClick={() => active !== x.name && reset(x.name, undefined, 'fade')}>
          {x.pro ? <span className="pro">PRO</span> : <Icon name={active === x.name ? x.on : x.icon} size={24} />}
          {t(x.ko)}
        </button>
      ))}
    </nav>
  );
}

// ---------- 입력 · 선택 ----------
export function Btn({ kind = 'primary', size, children, ...rest }) {
  return <button type="button" className={`btn btn-${kind}${size ? ` btn-${size}` : ''}`} {...rest}>{children}</button>;
}

export function Opt({ on, icon, children, multi, ...rest }) {
  return (
    <button type="button" className="opt" aria-pressed={!!on} {...rest}>
      {icon && <img src={img(icon)} alt="" />}
      <span className="grow">{children}</span>
      {multi && on && <span className="check"><Icon name="check" size={20} /></span>}
    </button>
  );
}

export function Chip({ on, children, count, ...rest }) {
  return <button type="button" className="chip" aria-pressed={!!on} {...rest}>{children}{count && <span className="cnt">{count}</span>}</button>;
}
// 여러 개 고르기용: toggle(list, item)
export const toggle = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function MoodPicker({ value, onPick, moods = BASE_MOODS, dim = true, label = 'short' }) {
  return (
    <div className={`moods${dim && value ? ' dim' : ''}`} role="group" aria-label={t('기분')}>
      {moods.map((m) => (
        <button type="button" key={m.id} className="mood" aria-pressed={value === m.id} onClick={() => onPick(m.id)}>
          <span className="face"><img src={img(m.img)} alt="" /></span>
          {t(m[label])}
        </button>
      ))}
    </div>
  );
}
export function MoodGrid({ value, onPick }) {
  return (
    <div className="moodgrid" role="group" aria-label={t('기분')}>
      {MOODS.map((m) => (
        <button type="button" key={m.id} className="mood" aria-pressed={value === m.id} onClick={() => onPick(m.id)}>
          <span className="face"><img src={img(m.img)} alt="" /></span>
          {t(m.short)}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return <input type="checkbox" role="switch" className="switch" checked={!!checked} disabled={disabled} aria-label={label} onChange={(e) => onChange(e.target.checked)} />;
}
export function SwitchRow({ title, desc, checked, onChange, disabled }) {
  return (
    <label className="lrow" style={{ minHeight: desc ? 68 : 56, cursor: disabled ? 'default' : 'pointer' }}>
      {/* 꺼진 채로 못 바꾸는 줄은 글자도 흐리게 (켜진 채로 고정된 '필수'는 그대로) */}
      <span className="grow col g4" style={disabled && !checked ? { opacity: 0.45 } : undefined}>
        <span style={{ fontSize: 16, fontWeight: 500, lineHeight: '24px', letterSpacing: '-0.02em' }}>{title}</span>
        {desc && <span className="small">{desc}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </label>
  );
}
export function Row({ icon, label, sub, value, onClick, danger }) {
  return (
    <button type="button" className="lrow" onClick={onClick}>
      {icon && <Icon name={icon} size={22} color="var(--ink3)" />}
      <span className="grow" style={danger ? { color: 'var(--red)' } : undefined}>{label}{sub && <span className="tiny muted" style={{ display: 'block' }}>{sub}</span>}</span>
      {value != null && <span className="val">{value}</span>}
      <span className="caret"><Icon name="caret" size={16} /></span>
    </button>
  );
}

export function Field({ label, required, count, hint, error, children }) {
  return (
    <div className="field">
      {label && <span className="flabel">{label}{required && <span className="req">*</span>}{count && <span className="cnt">{count}</span>}</span>}
      {children}
      {error ? <span className="error" role="alert"><Icon name="warn" size={16} />{error}</span> : hint && <span className="hint">{hint}</span>}
    </div>
  );
}

// 스크롤 휠. items: [{ v, label }]
export function Wheel({ items, value, onChange, width = 80, label }) {
  const ref = useRef(null);
  const timer = useRef(null);
  const idx = Math.max(0, items.findIndex((x) => x.v === value));
  const first = useRef(true);
  // 처음엔 바로 그 자리에, 이후(눌러서 고름)엔 굴러가듯 부드럽게
  useEffect(() => {
    const el = ref.current;
    if (el && Math.abs(el.scrollTop - idx * 44) > 2) el.scrollTo({ top: idx * 44, behavior: first.current ? 'instant' : 'smooth' });
    first.current = false;
  }, [idx]);
  const onScroll = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const i = Math.min(items.length - 1, Math.max(0, Math.round(ref.current.scrollTop / 44)));
      if (items[i].v !== value) onChange(items[i].v);
    }, 90);
  };
  return (
    <div className="wheel" ref={ref} onScroll={onScroll} style={{ width }} role="listbox" aria-label={label}>
      <div className="spacer" />
      {items.map((x) => <button type="button" key={x.v} role="option" aria-selected={x.v === value} onClick={() => onChange(x.v)}>{x.label}</button>)}
      <div className="spacer" />
    </div>
  );
}
// 'HH:MM' 시간 휠 (5분 단위)
export function TimeWheel({ value, onChange }) {
  const v = splitTime(value);
  const set = (patch) => onChange(joinTime({ ...v, ...patch }));
  // 미국식은 '8 : 00 AM' (시 앞자리 0 없이, 오전/오후는 뒤에), 한국 · 일본은 '오전 08 00'
  const en = getState().locale === 'en';
  const ap = <Wheel label={t('오전')} items={[{ v: 'am', label: t('오전') }, { v: 'pm', label: t('오후') }]} value={v.ap} onChange={(x) => set({ ap: x })} />;
  return (
    <div className="wheels">
      {!en && ap}
      <Wheel label="hour" items={Array.from({ length: 12 }, (_, i) => ({ v: i + 1, label: en ? String(i + 1) : String(i + 1).padStart(2, '0') }))} value={v.h} onChange={(h) => set({ h })} />
      {en && <span aria-hidden="true" style={{ position: 'relative', zIndex: 1, alignSelf: 'center', fontSize: 20, fontWeight: 600 }}>:</span>}
      <Wheel label="minute" items={Array.from({ length: 12 }, (_, i) => ({ v: i * 5, label: String(i * 5).padStart(2, '0') }))} value={v.m - (v.m % 5)} onChange={(m) => set({ m })} />
      {en && ap}
    </div>
  );
}

// ---------- 겹쳐 뜨는 것 ----------
// 연타 보호: 창이 뜬 직후 두 번째 탭이 배경에 떨어져 창이 말없이 닫히거나,
// 창이 닫힌 직후 두 번째 탭이 그 아래(탭 바 등)를 누르지 않게 한다
let swallowUntil = 0;
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { if (Date.now() < swallowUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
}
function useTapGuard() {
  const born = useRef(Date.now());
  // 뜰 때(두 번째 탭이 창 안 버튼 · 배경에 떨어지지 않게)와 닫힐 때(그 아래를 누르지 않게) 잠깐 탭을 받지 않는다
  useEffect(() => { swallowUntil = Date.now() + 350; return () => { swallowUntil = Date.now() + 350; }; }, []);
  return (fn) => () => { if (Date.now() - born.current > 400) fn?.(); };
}

export function Sheet({ onClose, children, label }) {
  useBackHandler(onClose);
  const guard = useTapGuard();
  return (
    <div className="backdrop" onClick={guard(onClose)} role="dialog" aria-modal="true" aria-label={label}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="handle" />
        {children}
      </div>
    </div>
  );
}
// actions: [{ label, kind, run }]
export function Dialog({ title, desc, actions, onClose, children }) {
  useBackHandler(onClose);
  const guard = useTapGuard();
  return (
    <div className="backdrop" onClick={guard(onClose)} role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <span className="t">{title}</span>
        {desc && <span className="d">{desc}</span>}
        {children}
        <span className="acts">
          {actions.map((a) => <Btn key={a.label} kind={a.kind || 'primary'} size="md" onClick={a.run}>{a.label}</Btn>)}
        </span>
      </div>
    </div>
  );
}
export function Banner({ tone, icon = 'warn', children, action, onAction, onClose }) {
  return (
    <div className={`banner${tone ? ` ${tone}` : ''}`} role="status">
      <Icon name={icon} size={20} />
      <span className="grow">{children}</span>
      {action && <button type="button" className="link" style={{ color: 'inherit' }} onClick={onAction}>{action}</button>}
      {onClose && <button type="button" className="iconbtn" aria-label={t('닫기')} onClick={onClose} style={{ width: 32, height: 32, margin: '-4px -8px -4px -4px', color: 'inherit' }}><Icon name="x" size={16} /></button>}
    </div>
  );
}
// 위기 글(isCrisis)을 적었을 때: 질문을 멈추고 나라별 24시간 상담 번호를 바로 걸 수 있게 보여 준다
export function CrisisCard() {
  const p = profile(useStore().locale);
  return (
    <div className="card col g12 crisis" role="alert">
      <span className="h3">{t('혼자 견디지 않아도 돼요')}</span>
      <span className="small" style={{ color: 'var(--ink2)' }}>{t('방금 적은 말이 마음에 걸려요. 지금 이야기를 들어 줄 사람과 바로 연결할 수 있어요.')}</span>
      {p.crisis.map((c) => (
        <a key={c.tel} className="btn btn-primary btn-md" href={`tel:${c.tel.replace(/-/g, '')}`}>{c.name} {c.tel}</a>
      ))}
      <span className="tiny">{t('지금 위험하다면 {n}에 바로 전화해 주세요. 24시간 연결돼요.', { n: p.emergency })}</span>
    </div>
  );
}
export const Spinner = () => <span className="spinner" role="status" aria-label={t('불러오는 중')} />;

// ---------- 주간 날짜 줄 ----------
// 하루마다 그날 기분 얼굴과 복약 여부를 기록에서 계산해 보여준다
export function WeekStrip({ offset = 0, selected, onSelect, showMeds = true, recent = false }) {
  const s = useStore();
  const today = dayKey();
  return (
    <div className="week">
      {(recent ? lastDays(offset) : weekDays(offset)).map((d) => {
        const k = dayKey(d);
        const mood = moodById(moodOn(s, k));
        const took = !!medOn(s, k);
        const future = k > today;
        const cls = `d${isToday(d) ? ' today' : ''}${selected === k && !isToday(d) ? ' sel' : ''}${future ? ' future' : ''}`;
        return (
          <button type="button" key={k} className={cls} onClick={() => !future && onSelect?.(k)} disabled={future} aria-label={k}>
            <span className="w">{isToday(d) ? t('오늘') : fmtWeekday(d)}</span>
            <span className="n">{d.getDate()}</span>
            {mood ? <img className="face" src={img(mood.img)} alt={t(mood.short)} /> : <span className="face empty" />}
            {showMeds && <span className={`pillmark${took ? ' on' : ''}`} title={t('복약')}><Icon name={took ? 'check' : 'pillFill'} size={10} /></span>}
          </button>
        );
      })}
    </div>
  );
}

// 현재 화면 이름 (탭 표시 판단 등에 사용)
export const useRoute = () => { useStore(); return current(); };
