// 화면 연결 흐름도 데이터 만들기: 앱 코드(src/screens/*.jsx, src/ui.jsx)를 읽어
// 어느 화면에서 어떤 행위(버튼)를 하면 어느 화면으로 가는지 뽑아 public/flowmap/data.json 에 쓴다.
// 손으로 그린 그림이 아니라 코드에서 뽑으므로, 화면을 고친 뒤 `npm run flowmap` 을 다시 돌리면 흐름도도 맞춰진다.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import traverseMod from '@babel/traverse';

const traverse = traverseMod.default || traverseMod;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const files = [...readdirSync(join(SRC, 'screens')).filter((f) => f.endsWith('.jsx')).map((f) => `screens/${f}`), 'ui.jsx', 'store.js'];

// 화면 묶음 (지도에서 세로줄 하나). 파일 단위로 나누고, 몇 개는 옮긴다
const AREA_OF_FILE = { 'onboarding.jsx': 'start', 'auth.jsx': 'start', 'home.jsx': 'home', 'record.jsx': 'record', 'med.jsx': 'record', 'ai.jsx': 'ai', 'insights.jsx': 'insights', 'membership.jsx': 'membership', 'my.jsx': 'my' };
const AREA_FIX = { lock: 'outside', widget: 'outside', visitReport: 'insights', visit: 'my' };
const AREAS = [
  ['start', '시작 · 설문 · 가입'], ['home', '홈'], ['record', '기록 · 복약'], ['ai', 'AI 상담'],
  ['insights', '나의 변화'], ['membership', '멤버십 · 검사'], ['my', 'MY · 설정'], ['outside', '앱 밖 (알림 · 위젯)'],
];
const NAV = { go: 'go', reset: 'reset', replace: 'replace' };

const src = {}, asts = {};
for (const f of files) {
  src[f] = readFileSync(join(SRC, f), 'utf8');
  asts[f] = parse(src[f], { sourceType: 'module', plugins: ['jsx'] });
}

// 1) 화면 등록(export default { 이름: 컴포넌트 }) · 화면 이름표(Comp.label = '...') · 맨 위 함수들
const screens = {}; // name -> { comp, file, label }
const funcs = {}; // `${file}#${name}` -> { file, name, node }
const byName = {}; // name -> [keys]
for (const f of files) {
  const labels = {};
  for (const st of asts[f].program.body) {
    const d = st.type === 'ExportNamedDeclaration' || st.type === 'ExportDefaultDeclaration' ? st.declaration : st;
    if (!d) continue;
    const add = (name, node) => { const k = `${f}#${name}`; funcs[k] = { file: f, name, node }; (byName[name] ||= []).push(k); };
    if (d.type === 'FunctionDeclaration' && d.id) add(d.id.name, d);
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id.type === 'Identifier' && v.init && /Function|Arrow|Call/.test(v.init.type)) add(v.id.name, v.init);
    if (st.type === 'ExpressionStatement' && st.expression.type === 'AssignmentExpression' && st.expression.left.type === 'MemberExpression' && st.expression.left.property.name === 'label' && st.expression.right.type === 'StringLiteral') labels[st.expression.left.object.name] = st.expression.right.value;
    if (st.type === 'ExportDefaultDeclaration' && d.type === 'ObjectExpression') for (const p of d.properties) screens[p.key.name] = { comp: p.value.name, file: f };
  }
  for (const s of Object.values(screens)) if (s.file === f) s.label = labels[s.comp];
}
const screenOfComp = Object.fromEntries(Object.entries(screens).map(([n, s]) => [`${s.file}#${s.comp}`, n]));

// 이름 → 맨 위 함수 (같은 파일 먼저)
const resolve = (file, name) => (byName[name] || []).find((k) => k.startsWith(file + '#')) || (byName[name] || [])[0];

// t('문구') · '문구' · `문구` → 글자
const text = (n) => {
  if (!n) return '';
  if (n.type === 'StringLiteral') return n.value;
  if (n.type === 'TemplateLiteral') return n.quasis.map((q) => q.value.cooked).join('…');
  if (n.type === 'CallExpression' && n.callee.name === 't') return text(n.arguments[0]);
  if (n.type === 'JSXExpressionContainer') return text(n.expression);
  if (n.type === 'ConditionalExpression') return [text(n.consequent), text(n.alternate)].filter(Boolean).join(' / ');
  if (n.type === 'LogicalExpression') return text(n.right);
  return '';
};
// 글자 없이 목록으로 그리는 버튼: 무엇을 누르는지 말로
// 화면 안에 띄우는 도우미 창: 안쪽 이동에 붙일 행위 이름
const COMP_KO = { GoogleFlow: '간편 로그인 계정 고르기' };
const TAG_KO = { Chip: '목록에서 하나 누르기', WeekStrip: '주간 줄에서 날짜 누르기', button: '목록에서 하나 누르기', Row: '목록 줄 누르기' };
const jsxName = (n) => n.type === 'JSXIdentifier' ? n.name : n.type === 'JSXMemberExpression' ? `${jsxName(n.object)}.${n.property.name}` : '';
const attr = (el, name) => el.openingElement.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name);
// 버튼 안의 글자: 텍스트 · t('...') 를 모은다 (아이콘 등은 건너뜀)
function childText(el) {
  const out = [];
  const walk = (n) => {
    if (!n || out.join(' ').length > 60) return;
    if (n.type === 'JSXText') { const v = n.value.replace(/\s+/g, ' ').trim(); if (v) out.push(v); return; }
    if (n.type === 'JSXExpressionContainer') { const v = text(n.expression); if (v) out.push(v); else walk(n.expression); return; }
    if (n.type === 'JSXElement' || n.type === 'JSXFragment') (n.children || []).forEach(walk);
    if (n.type === 'LogicalExpression') walk(n.right);
    if (n.type === 'ConditionalExpression') { walk(n.consequent); }
  };
  (el.children || []).forEach(walk);
  const s = out.join(' ').replace(/\s+/g, ' ').trim();
  return s.length > 45 ? '' : s; // 긴 글은 버튼이 아니라 큰 묶음(카드 · 창)이다
}
const short = (s, n = 70) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const code = (f, n) => short(src[f].slice(n.start, n.end).replace(/\s+/g, ' '), 90);

// 이동 호출 하나의 행위 이름 · 조건 찾기
function describe(path, f, depth = 0) {
  let label = '', how = '', cond = [];
  // 안쪽 함수(const submit = () => …)라면 그 함수를 쓰는 버튼(onClick={submit})의 이름을 찾는다
  const fromRefs = (p, name) => {
    if (depth > 2) return '';
    const b = p.parentPath?.scope.getBinding(name) || p.scope.getBinding(name);
    const got = [];
    for (const r of b?.referencePaths || []) { const d = describe(r, f, depth + 1); if (d.label && !d.label.startsWith('(') && !got.includes(d.label)) got.push(d.label); }
    return got.slice(0, 3).join(' / ');
  };
  for (let p = path.parentPath; p; p = p.parentPath) {
    const n = p.node;
    if (!label && n.type === 'JSXAttribute') how = n.name.name; // onClick · onDone ...
    if (!label && n.type === 'JSXElement') {
      const tag = jsxName(n.openingElement.name);
      const a = attr(n, 'label') || attr(n, 'aria-label') || attr(n, 'title');
      label = how === 'onBack' ? '뒤로 가기' : (a && text(a.value)) || childText(n);
      if (!label && how) label = TAG_KO[tag] || `(${tag})`;
    }
    if (!label && n.type === 'CallExpression' && n !== path.node && n.arguments.some((x) => x === path.node || path.findParent((q) => q.node === x)) && !['useEffect', 'setTimeout'].includes(n.callee.name)) {
      const ts = n.arguments.filter((x) => (x.type === 'CallExpression' && x.callee.name === 't') || x.type === 'ConditionalExpression').map(text).filter(Boolean);
      if (ts.length) label = ts.length > 1 ? `${ts[0]} 「${ts.at(-1)}」` : ts[0];
    }
    if (!label && n.type === 'ObjectExpression') {
      const pr = n.properties.find((x) => x.key && ['label', 'ko', 'title', 't', 'text'].includes(x.key.name));
      if (pr) label = text(pr.value);
    }
    if (n.type === 'IfStatement' && !p.get('test').isAncestor?.(path)) cond.push(code(f, n.test));
    if (n.type === 'ConditionalExpression' && p.get('test').node !== path.node) {
      const inCons = path.findParent((q) => q.node === n.consequent) || path.node === n.consequent;
      cond.push((inCons ? '' : '아님: ') + code(f, n.test));
    }
    if (n.type === 'LogicalExpression' && n.operator === '&&' && path.findParent((q) => q.node === n.right)) cond.push(code(f, n.left));
    if (!label && n.type === 'CallExpression' && n.callee.name === 'useEffect') label = '(자동 이동)';
    if (!label && n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && p.parentPath?.parentPath?.node?.type !== 'Program') { label = fromRefs(p, n.id.name); how = how || n.id.name; }
    if (!label && n.type === 'FunctionDeclaration' && n.id && p.parentPath?.node?.type !== 'Program') { label = fromRefs(p, n.id.name); how = how || n.id.name; }
    if (n.type === 'Program') break;
  }
  return { label: label || (how ? `(코드: ${how})` : ''), cond: cond.slice(0, 2).reverse() };
}

// 2) 함수마다: 이동 호출 · 부르는 다른 함수/컴포넌트
const info = {}; // key -> { navs: [], uses: Set }
for (const [k, fn] of Object.entries(funcs)) {
  const f = fn.file, navs = [], uses = new Map(); // 부르는 함수 → 부르는 곳의 행위 이름
  const prog = asts[f];
  traverse(prog, {
    enter(path) {
      if (path.node !== fn.node) return;
      path.traverse({
        CallExpression(p) {
          const c = p.node.callee;
          if (c.type !== 'Identifier') return;
          if (NAV[c.name] && p.node.arguments[0]) {
            const targets = new Set();
            const collect = (a) => { if (!a) return; if (a.type === 'StringLiteral') targets.add(a.value); if (a.type === 'ConditionalExpression') { collect(a.consequent); collect(a.alternate); } if (a.type === 'LogicalExpression') { collect(a.left); collect(a.right); } };
            collect(p.node.arguments[0]);
            const d = describe(p, f);
            const dyn = !targets.size ? code(f, p.node.arguments[0]) : '';
            for (const to of targets) navs.push({ to, kind: c.name, ...d, file: f, line: p.node.loc.start.line });
            if (dyn) navs.push({ to: null, dyn, kind: c.name, ...d, file: f, line: p.node.loc.start.line });
          } else { const r = resolve(f, c.name); if (r && !uses.has(r)) uses.set(r, describe(p, f).label); }
        },
        // 화면 목록을 통째로 정하는 곳: set({ nav: [{ name: 'home' }, { name: 'medFlow' }] }) · openApp([...]) → 맨 끝 화면이 열린다
        ArrayExpression(p) {
          const el = p.node.elements;
          const isRoute = (o) => o?.type === 'ObjectExpression' && o.properties.length && o.properties.every((x) => ['name', 'params'].includes(x.key?.name)) && o.properties.some((x) => x.key?.name === 'name');
          if (!el.length || !el.every(isRoute)) return;
          const targets = new Set();
          const collect = (a) => { if (!a) return; if (a.type === 'StringLiteral') targets.add(a.value); if (a.type === 'ConditionalExpression') { collect(a.consequent); collect(a.alternate); } };
          collect(el.at(-1).properties.find((x) => x.key.name === 'name').value);
          const d = describe(p, f);
          const under = el.length > 1 ? el.slice(0, -1).map((o) => o.properties.find((x) => x.key.name === 'name').value.value).filter(Boolean) : [];
          for (const to of targets) navs.push({ to, kind: 'stack', ...d, file: f, line: p.node.loc.start.line, note: under.length ? `앱을 열고 ${under.join(' › ')} 위에 띄운다 (뒤로 가면 ${under.at(-1)})` : '앱을 이 화면으로 연다' });
        },
        JSXOpeningElement(p) {
          const nm = jsxName(p.node.name); const r = nm && resolve(f, nm); if (r && !uses.has(r)) uses.set(r, COMP_KO[nm] || '');
          // 하단 탭이 있는 화면
          if (nm === 'Screen') { const a = p.node.attributes.find((x) => x.name?.name === 'tab'); if (a) navs.push({ tabbar: true, file: f, line: p.node.loc.start.line }); }
        },
      });
      path.stop();
    },
  });
  info[k] = { navs, uses };
}

// 3) 화면마다: 자기 코드 + 부르는 도우미(다른 화면은 빼고)를 따라가며 이동을 모은다
// 따라가지 않는 함수: 하단 탭(따로 그림) · 앱 첫 상태 만들기(이동이 아님)
const SKIP = ['ui.jsx#TabBar', 'store.js#initialState', 'store.js#resetAll'];
// 이동할 화면을 변수로 정하는 곳 중 값이 정해져 있는 것
const KNOWN_DYN = { 'store.js:next': [['mmtiResult', '설문 결과에서 「가입하고 전체 결과 보기」로 가입했을 때만, 홈 위에 전체 결과를 연다']] };
const TABS = [['home', '홈'], ['records', '기록'], ['ai', 'AI'], ['membership', '멤버십'], ['my', 'MY']];
const edges = [], dynamic = [], tabScreens = new Set();
for (const [name, s] of Object.entries(screens)) {
  const start = `${s.file}#${s.comp}`;
  const seen = new Set([start]), queue = [[start, null, '']];
  while (queue.length) {
    const [k, via, ctx] = queue.shift();
    for (const n of info[k]?.navs || []) {
      if (n.tabbar) { tabScreens.add(name); continue; }
      // 도우미 함수 안의 이동은 그 함수를 부른 버튼 이름을 쓴다 (예: createUser → '동의하고 시작하기')
      const label = n.label && !n.label.startsWith('(') ? n.label : ctx || n.label;
      const known = n.to === null && KNOWN_DYN[`${n.file}:${n.dyn}`];
      if (known) { for (const [to, note] of known) edges.push({ from: name, to, kind: n.kind, label, cond: n.cond, via, file: n.file, line: n.line, note }); continue; }
      if (n.to === null) { dynamic.push({ from: name, ...n, label, via }); continue; }
      edges.push({ from: name, to: n.to, kind: n.kind, label, cond: n.cond, via, file: n.file, line: n.line, note: n.note });
    }
    for (const [u, at] of info[k]?.uses || []) {
      if (seen.has(u) || screenOfComp[u] || SKIP.includes(u)) continue; // 다른 화면 컴포넌트 안으로는 들어가지 않는다
      seen.add(u); queue.push([u, via || funcs[u].name, (at && !at.startsWith('(') ? at : '') || ctx]);
    }
  }
}
for (const name of tabScreens) for (const [to, ko] of TABS) if (to !== name) edges.push({ from: name, to, kind: 'tab', label: `하단 탭 · ${ko}`, cond: [], via: 'TabBar', file: 'ui.jsx', line: 0 });

// 같은 출발 · 도착 · 행위 · 방식은 하나로
const uniq = new Map();
for (const e of edges) { const k = [e.from, e.to, e.kind, e.label, e.via].join('|'); if (!uniq.has(k)) uniq.set(k, { ...e, lines: [e.line] }); else uniq.get(k).lines.push(e.line); }
const E = [...uniq.values()].map(({ line, ...e }) => ({ ...e, lines: [...new Set(e.lines)].sort((a, b) => a - b) }));

// 4) 점검
const names = Object.keys(screens);
const ENTRIES = ['start', 'lock', 'widget']; // 앱 아이콘 · 잠금화면 알림 · 홈 화면 위젯
const broken = E.filter((e) => !screens[e.to]);
const reach = new Set(ENTRIES);
for (let changed = true; changed;) { changed = false; for (const e of E) if (reach.has(e.from) && screens[e.to] && !reach.has(e.to)) { reach.add(e.to); changed = true; } }
const unreachable = names.filter((n) => !reach.has(n));
const incoming = Object.fromEntries(names.map((n) => [n, E.filter((e) => e.to === n && e.from !== n).length]));
const noIn = names.filter((n) => !incoming[n] && !ENTRIES.includes(n));
const outOnlyBack = names.filter((n) => !E.some((e) => e.from === n && e.to !== n) && !tabScreens.has(n));

// 깊이(시작에서 몇 번 눌러 오는지): 지도에서 위→아래 순서
const depth = { start: 0 };
for (const q = ['start']; q.length;) { const n = q.shift(); for (const e of E) if (e.from === n && screens[e.to] && depth[e.to] == null && e.kind !== 'tab') { depth[e.to] = depth[n] + 1; q.push(e.to); } }

let commit = '';
try { commit = execSync('git log -1 --format=%h', { cwd: ROOT }).toString().trim(); } catch { /* git 없음 */ }
const out = {
  generatedAt: new Date().toISOString(), commit,
  areas: AREAS,
  entries: ENTRIES,
  screens: Object.fromEntries(names.map((n) => [n, { label: screens[n].label || n, file: screens[n].file, area: AREA_FIX[n] || AREA_OF_FILE[basename(screens[n].file)] || 'outside', tab: tabScreens.has(n), depth: depth[n] ?? 99 }])),
  edges: E,
  checks: { broken, unreachable, noIn, outOnlyBack, dynamic },
};
mkdirSync(join(ROOT, 'public/flowmap'), { recursive: true });
writeFileSync(join(ROOT, 'public/flowmap/data.json'), JSON.stringify(out, null, 1));
console.log(`화면 ${names.length}개 · 이동 ${E.length}개 (하단 탭 제외 ${E.filter((e) => e.kind !== 'tab').length}개)`);
console.log(`점검: 없는 화면으로 가는 이동 ${broken.length} · 시작에서 못 가는 화면 ${unreachable.length} · 들어오는 길 없는 화면 ${noIn.length} · 이동 대상을 코드로 정하는 곳 ${dynamic.length}`);
