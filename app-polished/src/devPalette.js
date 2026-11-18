// 개발 패널 전용: 색 시안을 실행 중인 앱에 입혀 본다. 출시 화면 · 기본 색(청록)은 그대로.
// 컬러보드 화면을 찍을 때와 같은 방식이다. 앱이 쓰는 색 값(#0B7F70 등)을 시안 값으로 바꿔 끼운다:
//  1) <style> · <link> CSS 글자 2) 요소의 style · fill · stroke 속성(React가 rgb()로 바꿔 쓴 것 포함) 3) 시안 덧씌우기 CSS
// 데이터(devPalettes.json)는 컬러보드 스크립트(palettes.cjs · startvar.cjs)에서 뽑은 것이다.
// ponytail: 색 값을 글자로 바꿔 끼우는 방식이라 개발용으로만 쓴다. 시안을 고르면 앱 토큰을 직접 바꾸는 게 정식 방법.
import DATA from './devPalettes.json';

export const PALETTES = DATA;
export const START_VARS = [['v0', '파스텔 한 색'], ['v1', '② 밝은 바탕'], ['b1', '② + 점 격자'], ['b2', '② + 큰 원'], ['b3', '② + 아래 띠']];

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
let cur = null; // { swap, css }
const origText = new WeakMap(); // <style> → 원래 글자
const setText = new WeakMap(); // <style> → 내가 넣은 글자
const origAttr = new WeakMap(); // 요소 → { 속성: 원래 값 }
const setAttr = new WeakMap(); // 요소 → { 속성: 내가 넣은 값 }
const ATTRS = ['style', 'fill', 'stroke', 'stop-color'];
let obs = null;
let linkCopies = [];

function makeSwap(map) {
  const keys = Object.keys(map);
  const hex = new RegExp(`#(${keys.map((k) => k.slice(1)).join('|')})(?![0-9a-fA-F])`, 'gi');
  const to = Object.fromEntries(keys.map((k) => [k.slice(1).toUpperCase(), map[k]]));
  // React · 브라우저는 인라인 색을 rgb(11, 127, 112)로 바꿔 쓴다. 글자 CSS에는 rgba(11,127,112,.35)처럼 띄어쓰기 없이도 있다
  const rgbTo = Object.fromEntries(keys.map((k) => [rgb(k).join(','), rgb(map[k]).join(', ')]));
  const rgbRe = /rgba?\((\d+),\s*(\d+),\s*(\d+)/g;
  return (s) => s.replace(hex, (m, g) => to[g.toUpperCase()])
    .replace(rgbRe, (m, r, g, b) => { const v = rgbTo[`${r},${g},${b}`]; return v ? m.replace(/\(.*/, `(${v}`) : m; });
}

const skip = (el) => el.closest?.('.dev, .devfab');

function doStyle(el) {
  if (el.id === 'dev-palette') return;
  if (setText.get(el) !== el.textContent) origText.set(el, el.textContent); // HMR로 바뀐 글자는 새 원본
  const want = cur ? cur.swap(origText.get(el)) : origText.get(el);
  if (el.textContent !== want) { el.textContent = want; setText.set(el, want); }
}

function doEl(el) {
  if (el.nodeType !== 1 || skip(el)) return;
  const o = origAttr.get(el) || {}, s = setAttr.get(el) || {};
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v == null) continue;
    if (s[a] !== v) o[a] = v; // React가 새로 쓴 값이면 원본으로
    const want = cur ? cur.swap(o[a]) : o[a];
    if (v !== want) { el.setAttribute(a, want); s[a] = want; }
  }
  origAttr.set(el, o); setAttr.set(el, s);
}

function walk(root) {
  if (root.nodeType !== 1) return;
  if (root.tagName === 'STYLE') return doStyle(root);
  doEl(root);
  root.querySelectorAll('[style],[fill],[stroke],[stop-color]').forEach(doEl);
}

// 출시 빌드(?demo)는 CSS가 <link> 파일이라 글자를 받아 바꾼 사본을 넣는다
async function doLinks() {
  linkCopies.forEach((x) => x.remove()); linkCopies = [];
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')];
  links.forEach((l) => { l.disabled = false; });
  if (!cur) return;
  for (const l of links) {
    try {
      const txt = await (await fetch(l.href)).text();
      const st = document.createElement('style'); st.dataset.devCopy = '1';
      st.textContent = cur.swap(txt); setText.set(st, st.textContent); origText.set(st, st.textContent);
      l.after(st); linkCopies.push(st); l.disabled = true;
    } catch { /* 못 받으면 원래 CSS 그대로 */ }
  }
}

export function applyPalette(id, startVar) {
  const p = PALETTES.find((x) => x.id === id);
  cur = p ? { swap: makeSwap(p.map), css: p.css + (p.start[startVar || p.startVar] || '') } : null;
  document.querySelectorAll('style:not([data-dev-copy])').forEach(doStyle);
  walk(document.body);
  doLinks();
  let tag = document.getElementById('dev-palette');
  if (!tag) { tag = document.createElement('style'); tag.id = 'dev-palette'; document.head.appendChild(tag); }
  tag.textContent = cur ? cur.css : '';
  if (cur && !obs) {
    obs = new MutationObserver((ms) => {
      if (!cur) return;
      for (const m of ms) {
        if (m.type === 'attributes') doEl(m.target);
        else if (m.type === 'characterData') { const st = m.target.parentElement; if (st?.tagName === 'STYLE') doStyle(st); }
        else m.addedNodes.forEach(walk);
      }
      const t = document.getElementById('dev-palette'); if (t && document.head.lastElementChild !== t) document.head.appendChild(t); // 새 CSS보다 늘 뒤에 (이미 맨 뒤면 옮기지 않음: 무한 반복 방지)
    });
    obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
}
