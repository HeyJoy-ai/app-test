// 앱 전체 상태 하나 + 그걸 바꾸는 함수들. 화면은 useStore()로 읽고, 아래 함수로만 바꾼다.
import { createContext, useContext, useSyncExternalStore } from 'react';
import { newId } from './logic.js';

// 새로고침하면 늘 처음 설치한 상태로 시작한다 (시연용). 지난번 상태와 일기 임시저장까지 지운다.
// ponytail: 실제 출시 때는 서버 계정 저장으로 바꾼다.
// 단, 목업 의견(curatio.feedback) · 색 시안 투표(curatio.vote)는 남긴다 — 새로고침에 사라지지 않게
const KEEP = ['curatio.feedback', 'curatio.vote'];
try { Object.keys(localStorage).filter((k) => !KEEP.includes(k)).forEach((k) => localStorage.removeItem(k)); } catch { /* 막혀 있어도 그냥 시작 */ }

export const initialState = (locale = 'ko', os = 'ios') => ({
  v: 3,
  locale, // 'ko' | 'en' | 'ja'
  os, // 'ios' | 'android'

  // 계정. users는 이 기기에 가입된 계정 목록(로컬 DB 역할)
  account: null, // { provider: 'google'|'id', email, uid, nickname, joinedAt }
  users: [], // [{ provider, email, uid, password?, nickname, joinedAt }]
  signup: null, // 가입 진행 중 임시 값 { provider, email, name }
  withdrawn: null, // { email, at } 탈퇴 신청 (30일 안에 되살릴 수 있음)
  vault: {}, // { [email]: 계정별 데이터 } 로그아웃·탈퇴한 계정의 기록을 다른 사람이 보지 않도록 따로 보관

  // 온보딩 설문
  survey: {
    concern: [], // CONCERNS id 여러 개
    goals: [],
    diagnosed: null, // 'yes' | 'no' | 'unsure'
    takingMed: null, // true | false
    medTime: '08:00',
    gender: null,
    birth: null, // 설문에서는 묻지 않는다. 아이디 가입 때 출생연도만 { y } 로 들어온다
    background: null,
    job: '',
    asrs: [null, null, null, null, null, null], // 0~4
    done: false,
    doneAt: null, // 설문을 끝낸 시각
  },

  consents: { terms: false, privacy: false, health: false, sensitive: false, age14: false, marketing: false, research: false },
  links: { testAndLogs: true, medAndMood: true },
  alarms: { med: true, hideName: true, snooze: true, fade: true, miss: true, dnaResult: true, clinicReport: true, weeklySummary: true, marketing: false },

  med: null, // 주 약 = meds[0]. { name, dose, time: 'HH:MM', time2?: 'HH:MM'(하루 두 번일 때), days: [0..6] }  0=일
  meds: [], // 함께 먹는 약까지 (최대 3개). 바꿀 때는 setMeds 로 med 와 같이 맞춘다
  records: [], // logic.js 맨 위 설명 참고
  suggestions: {}, // { [dayKey]: { id, status: 'accepted'|'later'|'off', feedback } }
  suggestionsOff: false,

  visit: null, // { date: 'YYYY-MM-DD', time: 'HH:MM'|null, remind: true }
  plan: null, // { id: '1w'|'2w'|'4w'|'3m'|'1y', startedAt }
  trialUsed: false, // 1주 무료 체험은 계정당 한 번
  kit: null, // { barcode, registeredAt }
  kitFor: 'me', // 키트 받는 방법에서 고른 검사 대상 'me'|'child' (앱은 성인 본인용, 키트만 자녀용도 받는다)
  kitGuide: null, // 키트 받는 방법 안내를 받음 { method: 'clinic'|'overseas'|'direct', email?, at }
  geneSeen: false, // 유전자 결과 처음 안내(geneIntro)를 봄
  geneUploaded: false, // PDF 업로드나 기관 조회로 결과를 직접 등록함

  // 테스트용 상황 스위치 (개발 패널에서 켜고 끔)
  sim: { offline: false, notifOff: false, loadError: false, signupFail: false, googleFail: false, sessionExpired: false, slow: false },

  // 메모리 전용
  nav: [{ name: 'start' }],
  dir: 'none', // 'push' | 'pop' | 'fade' | 'none'
  toast: null, // { msg, action?: { label, run } , id }
});

let state = initialState();
const subs = new Set();

export const getState = () => state;
// 미리보기용: <PreviewState.Provider value={가짜 상태}> 안의 화면은 그 상태를 그린다 (시작 화면의 앱 미리보기)
export const PreviewState = createContext(null);
export const useStore = () => {
  const live = useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), getState);
  return useContext(PreviewState) || live;
};

// set({ a: 1 }) 또는 set(s => ({ a: s.a + 1 }))
export function set(patch) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  if (!p) return;
  state = { ...state, ...p };
  subs.forEach((f) => f());
}
// 한 단계 안쪽 객체 일부만 바꾸기: merge('survey', { concern: ['focus'] })
export const merge = (key, patch) => set((s) => ({ [key]: { ...s[key], ...(typeof patch === 'function' ? patch(s[key]) : patch) } }));

// ---------- 화면 이동 ----------
export const current = () => state.nav.at(-1);
// 연타 방지: 화면 이동 직후 300ms 안의 go/back 은 무시한다. 같은 화면을 또 쌓지도 않는다.
// ponytail: 시간 기준 단순 잠금. 일부러 빠르게 두 번 이동해야 하는 흐름이 생기면 그 호출만 reset/replace 를 쓴다.
let lastNav = 0;
const navOk = () => { const n = Date.now(); if (n - lastNav < 300) return false; lastNav = n; return true; };
const sameRoute = (a, b) => a && a.name === b.name && JSON.stringify(a.params || null) === JSON.stringify(b.params || null);
// 화면이 바뀌면 그 화면에 붙은 '되돌리기·더 남기기' 같은 토스트 버튼은 거둔다 (글만 있는 성공 토스트는 남김)
// 되돌리기 토스트는 화면이 바뀌면 지운다. 단 지우기 되돌리기(keep)는 남은 시간 동안 따라간다: 지우고 바로 탭을 옮겨도 되살릴 수 있게
const keepToast = (s) => (s.toast?.action && !s.toast.action.keep ? null : s.toast);
export const go = (name, params) => {
  if (sameRoute(current(), { name, params }) || !navOk()) return;
  set((s) => ({ nav: [...s.nav, { name, params }], dir: 'push', toast: keepToast(s) }));
};
export const replace = (name, params) => set((s) => ({ nav: [...s.nav.slice(0, -1), { name, params }], dir: 'none', toast: keepToast(s) }));
export const back = () => {
  if (state.nav.length < 2 || !navOk()) return;
  set((s) => ({ nav: s.nav.slice(0, -1), dir: 'pop', toast: keepToast(s) }));
};
export const reset = (name, params, dir = 'fade') => set((s) => ({ nav: [{ name, params }], dir, toast: keepToast(s) }));

// ---------- 기록 ----------
// 약 목록 바꾸기: med(주 약)를 meds[0] 과 늘 같게
export const setMeds = (list) => set({ meds: list, med: list[0] || null });

export function addRecord(r) {
  const rec = { id: newId(), at: new Date().toISOString(), ...r };
  set((s) => ({ records: [...s.records, rec] }));
  return rec;
}
export const updateRecord = (id, patch) => set((s) => ({ records: s.records.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
export const removeRecord = (id) => set((s) => ({ records: s.records.filter((r) => r.id !== id) }));

// ---------- 알림 토스트 ----------
let toastTimer = null;
// 지우기 되돌리기(keep) 위에 다른 토스트가 덮이면 잃지 않게 기억해 두었다가, 덮은 토스트가 끝나면 다시 4초 보여 준다
let keptUndo = null;
export const pendingDeleted = () => getState().toast?.action?.deleted || keptUndo?.action?.deleted || [];
export function toast(msg, action, ms = 2800) {
  clearTimeout(toastTimer);
  const cur = getState().toast;
  if (action?.keep) keptUndo = null;
  else if (cur?.action?.keep) keptUndo = cur;
  set({ toast: { msg, action, id: newId() } });
  toastTimer = setTimeout(() => {
    if (!keptUndo) return set({ toast: null });
    const k = keptUndo;
    keptUndo = null;
    set({ toast: { ...k, id: newId() } });
    toastTimer = setTimeout(() => set({ toast: null }), 4000);
  }, ms);
}

// ---------- 계정 ----------
export const findUser = (email) => state.users.find((u) => u.email === email);
// 계정마다 따로 가지는 데이터. 로그아웃·탈퇴하면 vault 에 넣고 화면에서는 비운다.
// 로그인하면 그 계정 몫을 꺼낸다. 보관된 몫이 없으면(새 가입) 가입 전에 한 설문 등 지금 값을 그대로 이어 쓴다.
const USER_KEYS = ['survey', 'consents', 'links', 'alarms', 'med', 'records', 'suggestions', 'suggestionsOff', 'meds', 'visit', 'plan', 'trialUsed', 'kit', 'kitFor', 'kitGuide', 'geneSeen', 'geneUploaded'];
const pickUser = (s) => Object.fromEntries(USER_KEYS.map((k) => [k, s[k]]));
function stash(s) {
  return { vault: { ...s.vault, [s.account.email]: pickUser(s) }, ...pickUser(initialState(s.locale, s.os)), account: null };
}
export function login(user) {
  set((s) => {
    const mine = s.vault?.[user.email];
    const vault = { ...s.vault };
    delete vault[user.email];
    return { ...(mine || {}), vault, account: { provider: user.provider, email: user.email, uid: user.uid, nickname: user.nickname, joinedAt: user.joinedAt, reportEmail: user.reportEmail }, signup: null };
  });
  // 설문 결과에서 '가입하고 전체 결과 보기'로 가입했으면 홈 위에 전체 결과를 바로 연다 (뒤로 가면 홈)
  const next = state.joinNext;
  set({ joinNext: null });
  reset('home');
  if (next) go(next);
}
export function createUser(u) {
  const user = { joinedAt: new Date().toISOString(), ...u };
  set((s) => ({ users: [...s.users.filter((x) => x.email !== user.email), user] }));
  login(user);
}
export function updateAccount(patch) {
  set((s) => ({
    account: { ...s.account, ...patch },
    users: s.users.map((u) => (u.email === s.account?.email ? { ...u, ...patch } : u)),
  }));
}
export function logout() {
  if (!state.account) return;
  set(stash);
  reset('login');
}
export function withdraw() {
  if (!state.account) return; // 확인 버튼 연타로 두 번 불려도 한 번만
  set((s) => ({ ...stash(s), withdrawn: { email: s.account.email, at: new Date().toISOString() } }));
  reset('login');
}
export function restoreAccount() {
  const u = findUser(state.withdrawn?.email);
  set({ withdrawn: null });
  if (u) login(u);
}

export function resetAll(locale = state.locale, os = state.os) {
  state = initialState(locale, os);
  subs.forEach((f) => f());
}
export function loadState(s) {
  state = { ...initialState(s.locale, s.os), ...s, nav: [{ name: s.account ? 'home' : 'start' }], dir: 'fade', toast: null };
  subs.forEach((f) => f());
}
