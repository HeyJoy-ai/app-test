// 복약: 약 등록 · 수정 (medEdit), 약효 흐름과 반응 기록 (medFlow), 잠금 화면 알림 (lock)
import { useEffect, useMemo, useState } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { addRecord, back, getState, go, replace, set, setMeds, toast, useStore } from '../store.js';
import { clockHM, fmtDuration, fmtMDWLong, fmtTime, fmtWeekday, nb, sep, sinceDose, t } from '../i18n.js';
import { atTime, withUnit, BASE_MOODS, DOSES, awayDays, MAX_MEDS, SIDE_EFFECTS, addDays, dayKey, medsOf, DRUGS, doseCurve, drugKind, fadeWindow, effectLabel, fromKey, hoursBetween, isMedDay, lastOf, moodById, nextDose, phaseNow, recordsOn } from '../logic.js';
import { profile } from '../profiles.js';
import { Btn, Chip, Dialog, Field, Icon, MoodPicker, Screen, Sheet, TimeWheel, TopBar, img, toggle } from '../ui.jsx';
import { takeMedOn, useTakeMed } from './home.jsx';

const medShort = (m) => `${(m?.name || '').split('(')[0].trim()} ${m?.dose || ''}`.trim();

// ---------- 약 등록 · 수정 ----------
function MedEdit({ params }) {
  const s = useStore();
  const meds = profile(s.locale).meds;
  const list = medsOf(s);
  const i = Math.min(params?.i ?? 0, list.length);
  const editing = i < list.length;
  const adding = !editing && list.length > 0; // 함께 먹는 약 추가
  // 새 약은 매일 먹는 걸로 시작한다 (주말에 쉬는 처방이면 요일을 끄면 된다)
  // params.name: 홈 '어떤 약을 드세요?'에서 고른 약 (용량만 고르면 끝나게)
  const [init] = useState(list[i] || { name: params?.name || '', dose: '', time: adding ? '20:00' : s.survey.medTime || '08:00', days: [0, 1, 2, 3, 4, 5, 6] });
  const [f, setF] = useState(init);
  const [leave, setLeave] = useState(null); // 저장 안 한 채 다른 약으로 넘어가거나({ i }) 뒤로 가려 할 때({ back: true })
  const dirty = JSON.stringify(f) !== JSON.stringify(init);
  const moveTo = (k) => (dirty ? setLeave({ i: k }) : replace('medEdit', { i: k }));
  const leaveTo = () => (leave?.back ? back() : replace('medEdit', { i: leave.i }));
  const known = meds.find((m) => m.name === f.name);
  // 목록에 없는 약(직접 입력)으로 저장돼 있으면 처음부터 직접 입력 칸을 연다
  const [custom, setCustom] = useState(!!f.name && !known);
  const [q, setQ] = useState(null); // 약이 많은 나라: 약 고르기 시트 (null = 닫힘, 문자열 = 검색어)
  const hit = (m) => m.name.toLowerCase().includes((q || '').trim().toLowerCase());
  const groups = [
    [t('메틸페니데이트 계열'), (m) => /phenidate/i.test(m.name)],
    [t('암페타민 계열'), (m) => /amphetamine|amfetamine/i.test(m.name)],
    [t('비자극제'), (m) => !/phenidate|amphetamine|amfetamine/i.test(m.name)],
  ].map(([title, of]) => [title, meds.filter((m) => of(m) && hit(m))]).filter(([, l]) => l.length);
  const [timeSheet, setTimeSheet] = useState(null); // 'time' | 'time2'
  const [confirmDel, setConfirmDel] = useState(false);
  const [tried, setTried] = useState(false);
  const up = (p) => setF({ ...f, ...p });
  const doses = [...new Set([...(known ? known.doses : DOSES), ...(f.dose ? [f.dose] : [])])];
  const pick = (v) => {
    if (v === 'custom') { setCustom(true); return up({ name: '', dose: '' }); } // 직접 입력한 약은 용량도 직접 (다른 약 용량이 몰래 저장되지 않게)
    const m = meds.find((x) => x.name === v);
    setCustom(false);
    up({ name: m.name, dose: m.doses.includes(f.dose) ? f.dose : '' }); // 처방과 다른 용량이 몰래 저장되지 않게 직접 고르게 한다
  };
  const nameErr = tried && !f.name.trim() ? (custom ? t('약 이름을 입력해 주세요') : t('약을 골라 주세요')) : null;
  const doseErr = tried && f.name.trim() && !f.dose.trim() ? (custom ? t('약 상자나 처방전에 적힌 숫자를 입력해 주세요') : t('약 상자나 처방전에 적힌 숫자를 골라 주세요')) : null;
  const dayErr = tried && !f.days.length ? t('먹는 요일을 하나 이상 골라 주세요') : null;
  const timeErr = f.time2 && f.time2 <= f.time ? t('2회차 시간은 1회차보다 늦게 골라 주세요') : null;
  const setTwice = (two) => up({ time2: two ? f.time2 || (f.time < '13:00' ? '13:00' : '20:00') : undefined });

  // then: 저장한 뒤 할 일 (기본은 뒤로). 저장 못 하면 false
  const save = (then = back) => {
    setTried(true);
    if (!f.name.trim() || !f.dose.trim() || !f.days.length || timeErr) return false;
    const next = [...list];
    const { time2, ...rest } = f;
    next[i] = { ...rest, name: f.name.trim(), dose: withUnit(f.dose), ...(time2 ? { time2 } : {}) };
    setMeds(next);
    const when = f.time2 ? t('{a}, {b}', { a: fmtTime(f.time), b: fmtTime(f.time2) }) : fmtTime(f.time);
    toast(editing ? t('약 정보를 바꿨어요') : t('약을 등록했어요. {time}에 알려 드릴게요', { time: when }));
    then();
    return true;
  };

  return (
    <Screen
      header={<TopBar title={adding ? t('함께 먹는 약 추가') : editing ? t('내 약 관리') : t('복약 등록')} onBack={() => (dirty ? setLeave({ back: true }) : back())} />}
      footer={<Btn onClick={() => save()}>{t('저장')}</Btn>}
      overlay={
        <>
          {leave && (
            <Dialog title={t('바꾼 내용을 저장할까요?')} desc={t('저장하지 않으면 바꾼 내용이 사라져요.')} onClose={() => setLeave(null)}
              actions={[
                { label: t('취소'), kind: 'secondary', run: () => setLeave(null) },
                { label: t('저장 안 함'), kind: 'secondary', run: leaveTo },
                { label: t('저장'), run: () => { if (!save(leaveTo)) setLeave(null); } },
              ]} />
          )}
          {q !== null && (
            <Sheet onClose={() => setQ(null)} label={t('약 고르기')}>
              <span className="h3">{t('약 고르기')}</span>
              <input className="input mt16" type="search" value={q} aria-label={t('약 이름으로 찾기')} placeholder={t('약 이름으로 찾기')} onChange={(e) => setQ(e.target.value)} />
              <div className="list mt8">
                {groups.map(([title, l]) => (
                  <div key={title} className="list">
                    <span className="lgroup" style={{ paddingLeft: 0 }}>{title}</span>
                    {l.map((m) => (
                      <button key={m.name} type="button" className="lrow" style={{ padding: '6px 0' }} aria-pressed={!custom && f.name === m.name} onClick={() => { pick(m.name); setQ(null); }}>
                        <span className="col grow"><span>{m.name.split('(')[0].trim()}</span><span className="small muted">{m.name.match(/\((.+)\)/)?.[1]}</span></span>
                        {!custom && f.name === m.name && <Icon name="check" />}
                      </button>
                    ))}
                  </div>
                ))}
                {!groups.length && <span className="small muted pt8">{t('찾는 약이 없어요')}</span>}
                <button type="button" className="lrow" style={{ padding: '6px 0', marginTop: 12 }} onClick={() => { pick('custom'); setQ(null); }}>
                  <span className="grow">{t('목록에 없어요 · 직접 입력')}</span><Icon name="caret" />
                </button>
              </div>
            </Sheet>
          )}
          {timeSheet && (
            <Sheet onClose={() => setTimeSheet(null)} label={t('복용 시간')}>
              <span className="h3">{f.time2 ? t('{n}회차 복용 시간', { n: timeSheet === 'time2' ? 2 : 1 }) : t('복용 시간')}</span>
              <div className="mt16"><TimeWheel value={f[timeSheet]} onChange={(v) => up({ [timeSheet]: v })} /></div>
              <div className="mt16"><Btn onClick={() => setTimeSheet(null)}>{t('확인')}</Btn></div>
            </Sheet>
          )}
          {confirmDel && (
            <Dialog title={t('약을 지울까요?')} desc={t('복약 알림도 함께 꺼져요.\n지난 복약 기록은 그대로 남아 있어요.')} onClose={() => setConfirmDel(false)}
              actions={[{ label: t('취소'), kind: 'secondary', run: () => setConfirmDel(false) }, { label: t('지우기'), kind: 'danger', run: () => { setMeds(list.filter((_, k) => k !== i)); toast(t('약을 지웠어요')); back(); } }]} />
          )}
        </>
      }
    >
      <div className="col g24 pt16 pb24">
        {list.length > 1 && (
          <div className="rowx wrap g8" role="group" aria-label={t('약 고르기')}>
            {list.map((m, k) => <Chip key={m.name} on={k === i} onClick={() => k !== i && moveTo(k)}>{medShort(m)}</Chip>)}
            {list.length < MAX_MEDS && <Chip on={adding} onClick={() => !adding && moveTo(list.length)}>+ {t('추가')}</Chip>}
          </div>
        )}
        {/* 영어 약 이름(예: Concerta ER (Methylphenidate))이 20자를 넘어서 40자까지 */}
        <Field label={t('약 이름')} required count={custom ? `${f.name.length}/40` : undefined} error={nameErr}>
          {meds.length > 8 ? (
            // 약이 많은 나라(미국 26개): 드롭다운 대신 누르면 성분별 목록 시트(위에 검색)
            <button type="button" className={`input rowx between${nameErr && !custom ? ' err' : ''}`} aria-haspopup="dialog" onClick={() => setQ('')}>
              <span className={known || custom ? '' : 'muted'}>{custom ? t('목록에 없어요 · 직접 입력') : known ? known.name.split('(')[0].trim() : t('약을 골라 주세요')}</span>
              <Icon name="caret" />
            </button>
          ) : (
          <select className={`input${nameErr && !custom ? ' err' : ''}`} aria-label={t('약 이름')} value={custom ? 'custom' : known ? known.name : ''} onChange={(e) => pick(e.target.value)}>
            <option value="" disabled>{t('약을 골라 주세요')}</option>
            {meds.map((m) => <option key={m.name} value={m.name}>{s.locale === 'ja' ? m.name.replace(' (', '（').replace(')', '）') : m.name}</option>)}
            <option value="custom">{t('목록에 없어요 · 직접 입력')}</option>
          </select>
          )}
          {custom && <input className={`input rise${nameErr ? ' err' : ''}`} autoFocus value={f.name} maxLength={40} aria-label={t('약 이름 직접 입력')} placeholder={t('처방전에 적힌 약 이름')} onChange={(e) => up({ name: e.target.value })} />}
        </Field>
        {/* 처방 첫 주엔 mg를 못 외우는 경우가 많아서 어디서 찾는지 알려 준다 */}
        <Field label={t('용량')} required error={doseErr} hint={t('약 상자나 처방전에 적힌 숫자예요')}>
          {custom
            ? <input className={`input${doseErr ? ' err' : ''}`} value={f.dose} maxLength={20} aria-label={t('용량')} placeholder={t('예: 10mg')} onChange={(e) => up({ dose: e.target.value })} onBlur={() => f.dose && up({ dose: withUnit(f.dose) })} />
            : <div className="rowx wrap g8">{doses.map((d) => <Chip key={d} on={f.dose === d} onClick={() => up({ dose: d })}>{d}</Chip>)}</div>}
        </Field>
        <Field label={t('하루에 먹는 횟수')}>
          <div className="rowx g8">
            <Chip on={!f.time2} onClick={() => setTwice(false)}>{t('하루 1번')}</Chip>
            <Chip on={!!f.time2} onClick={() => setTwice(true)}>{t('하루 2번')}</Chip>
          </div>
        </Field>
        <Field label={t('복용 시간')} required error={timeErr}>
          {['time', ...(f.time2 ? ['time2'] : [])].map((k, n) => (
            <button key={k} className={`input rowx between${n ? ' mt8' : ''}${timeErr && n ? ' err' : ''}`} onClick={() => setTimeSheet(k)}>
              <span>{f.time2 ? `${t('{n}회차', { n: n + 1 })}${sep()}` : ''}{fmtTime(f[k])}</span><Icon name="clock" size={20} color="var(--muted)" />
            </button>
          ))}
        </Field>
        <Field label={t('반복')} error={dayErr}>
          <div className="rowx between">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} type="button" className="chip" aria-pressed={f.days.includes(d)} onClick={() => up({ days: toggle(f.days, d) })} style={{ width: 42, padding: 0, justifyContent: 'center' }}>{fmtWeekday(addDays(fromKey('2026-11-01'), d), 'narrow')}</button>
            ))}
          </div>
        </Field>
        <div className="note"><Icon name="warn" size={18} />{t('복용량과 시간은 처방대로 입력해 주세요. 변경은 의사와 상의해 주세요.')}</div>
        {editing && list.length === 1 && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => go('medEdit', { i: list.length })}>+ {t('함께 먹는 약 추가')}</button>}
        {editing && <button className="small" style={{ alignSelf: 'center', color: 'var(--red)', padding: 8 }} onClick={() => setConfirmDel(true)}>{t('이 약 지우기')}</button>}
      </div>
    </Screen>
  );
}
MedEdit.label = '복약 등록 · 내 약 관리';

// ---------- 약효 흐름 ----------
// params: { day?: 'YYYY-MM-DD', sheet?: true }
function MedFlow({ params }) {
  const s = useStore();
  const day = params.day || dayKey();
  const recs = recordsOn(s, day);
  const med = lastOf(recs, 'med');
  const doses = useMemo(() => recordsOn(s, day).filter((r) => r.type === 'med'), [s.records, day]); // 이 날 먹은 약 전부 (여러 약 · 하루 두 번). 같은 배열을 넘겨 곡선이 매분 다시 그려지지 않게
  const isToday = day === dayKey();
  const [sheet, setSheet] = useState(!!params.sheet && !!med);
  const [take, takeOverlay] = useTakeMed();
  const reactions = recs.filter((r) => r.type === 'reaction');
  const moods = recs.filter((r) => r.type === 'mood');
  const [, tick] = useState(0);
  useEffect(() => {
    if (!isToday) return undefined;
    const id = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, [isToday]);
  const h = med ? (isToday ? hoursBetween(med.at, new Date()) : 14) : 0;
  // 오늘 아직 안 먹은 약 (병용 · 저녁 약): 그래프에는 없지만 읽기 · 범례에 '오늘 복용 예정'으로 한 줄
  const planned = isToday ? medsOf(s).filter((m) => isMedDay(m) && !doses.some((d) => d.name === m.name)) : [];
  // 지난날: 예정이었는데 안 먹은 약은 범례에 '이날 안 먹음'으로 (곡선이 없어서 빠진 걸 모르지 않게)
  const skipped = isToday ? [] : medsOf(s).filter((m) => isMedDay(m, fromKey(day)) && !doses.some((d) => d.name === m.name));

  return (
    <Screen
      header={<TopBar title={isToday ? t('오늘 복약 · 약효 흐름') : fmtMDWLong(fromKey(day))} />}
      overlay={sheet ? <ReactionSheet med={med} onClose={() => setSheet(false)} /> : takeOverlay}
    >
      {!med ? (
        <div className="col g16 pt24 center" style={{ alignItems: 'center' }}>
          <Icon name="pill" size={40} color="var(--faint)" />
          <span className="h3">{!s.med ? t('등록된 약이 없어요') : isToday ? t('오늘은 아직 복약 기록이 없어요') : t('이 날은 복약 기록이 없어요')}</span>
          <span className="sub">{t('먹은 시각을 남기면 약효 흐름 위에 내 기분과 반응이 함께 보여요.')}</span>
          {!isToday && medsOf(s).map((m) => <Btn key={m.name} kind={m === medsOf(s)[0] ? 'primary' : 'secondary'} onClick={() => takeMedOn(day, m)}>{medsOf(s).length > 1 ? t('{med} 이 날 먹었어요', { med: medShort(m) }) : t('이 날 먹었어요')}</Btn>)}
          {isToday && medsOf(s).map((m) => <Btn key={m.name} kind={m === medsOf(s)[0] ? 'primary' : 'secondary'} onClick={() => take(m)}>{medsOf(s).length > 1 ? t('{med} 지금 먹었어요', { med: medShort(m) }) : t('지금 먹었어요')}</Btn>)}
          {!s.med && <Btn onClick={() => go('medEdit')}>{t('약 등록하기')}</Btn>}
        </div>
      ) : (
        <div className="col g16 pt16 pb24">
          <div className="rowx between">
            <span className="col g4">
              {/* 이 날 먹은 약 전부 (여러 약 · 하루 두 번) */}
              <span className="h3">{[...new Set(doses.map(medShort))].join(sep())}</span>
              <span className="small">{t('{time}에 먹었어요', { time: doses.map((d) => `${new Set(doses.map((x) => x.name)).size > 1 ? `${d.name.split('(')[0].trim()} ` : ''}${fmtTime(d.at)}`).join(sep()) })}{isToday && doses.length === 1 ? `${sep()}${sinceDose(h)}` : ''}</span>
            </span>
            {/* 그래프 읽기와 같은 말 ('가장 높은 때' 포함) */}
            {isToday && <span className="badge teal">{t(phaseNow(doses.filter((d) => d.name === med.name)))}</span>}
          </div>
          <Curve doses={doses} live={isToday} reactions={reactions} moods={moods} planned={planned} />
          {/* 목업 F03-flow 의 범례 */}
          <div className="rowx wrap g12 tiny" aria-hidden="true">
            <span className="rowx g4"><span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--teal-mid)' }} />{t('별일 없어요')}</span>
            <span className="rowx g4"><span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--pink)' }} />{t('불편한 반응')}</span>
            <span className="rowx g4"><img src={img('mood-meh')} alt="" width="14" height="14" />{t('기분')}</span>
          </div>
          <DrugNotes doses={doses} planned={planned} skipped={skipped} />
          {/* 처음 약을 먹는 사람 · 지친 저녁에도 읽히게 쉬운 한 줄을 먼저, 전문 설명은 접어 둔다 */}
          <span className="tiny">{t('실제 수치가 아니라, 보통 이렇게 올라갔다 내려간다는 참고 그림이에요. 점은 내가 남긴 반응과 기분이에요.')}</span>
          <details className="tiny"><summary style={{ cursor: 'pointer', color: 'var(--muted)' }}>{t('어떻게 그린 그림인가요?')}</summary>{t('선은 약마다 알려진 흡수 · 반감기로 그린 모식도예요(약마다 최고점 = 1). 실제 농도가 아니고 용량 · 식사 · 개인차로 달라져요. 점은 내가 기록한 반응과 기분이에요.')}</details>
          <span className="label mt8">{t('내 기록')}</span>
          <div className="card col" style={{ padding: 0 }}>
            <button className="lrow" onClick={() => setSheet(true)}>
              <Icon name="checkBox" size={22} color="var(--teal)" />
              <span className="grow">{t('반응 체크')}</span>
              <span className="val">{reactions.length ? reactionSummary(reactions) : t(isToday ? '아직 없음' : '없음')}</span>
              <span className="caret"><Icon name="caret" size={16} /></span>
            </button>
            <div className="hr" style={{ margin: '0 20px' }} />
            <button className="lrow" onClick={() => go('moodFlow')}>
              <Icon name="heart" size={22} color="var(--teal)" />
              <span className="grow">{t('기분 추가 기록')}</span>
              <span className="val">{moods.length ? t('{n}번', { n: moods.length }) : t('곡선 위에 표시')}</span>
              <span className="caret"><Icon name="caret" size={16} /></span>
            </button>
          </div>
        </div>
      )}
    </Screen>
  );
}
MedFlow.label = '약효 흐름';

function reactionSummary(rs) {
  const effects = rs.flatMap((r) => r.effects || []);
  if (!effects.length) return t('불편한 점 없음');
  return `${t(effects[0])}${effects.length > 1 ? ` ${t('외 {n}개', { n: effects.length - 1 })}` : ''}`;
}

// 약별 혈중 농도 곡선 + 기록 점 (Recharts). 가로는 첫 복용부터 14시간(늦게 먹은 약이 있으면 최대 24시간).
// 같은 약을 두 번 먹으면 곡선을 더한다(선형 약동학). 약마다 자기 최고점 = 1.
// 시간 따라 움직임: 오늘은 지나온 시간은 실선, 앞으로는 점선. 아래 막대를 끌거나 재생하면 그 시각의 약 상태를 읽어 준다.
// 색: dataviz 검증 통과(명도 · 채도 · 색각이상 구분 · 대비) — 고정 순서, 약 순서대로
const SERIES_COLORS = ['#00897A', '#C47500', '#2E66C0'];
const STEP = 0.25; // 15분
const PLAY_MS = 7000; // 하루 흐름 재생 길이
// start: 가로축 0 시각 (첫 복용 시각의 정각)
function doseSeries(doses, start = new Date(doses[0].at)) {
  const names = [...new Set(doses.map((d) => d.name))];
  return names.map((name, i) => {
    const mine = doses.filter((d) => d.name === name);
    const kind = drugKind(name);
    const off = mine.map((d) => hoursBetween(start, d.at));
    // ponytail: 목록에 없는 약은 곡선을 지어내지 않고 바닥에 붙여 둔다(읽기 글이 '모양은 아직 없어요'). 따로 빈 상태 화면은 약 목록이 늘면 필요 없음
    return { key: `s${i}`, name, kind, color: SERIES_COLORS[i % 3], doses: mine, rec: mine[0], off, v: DRUGS[kind].unknown ? () => 0 : doseCurve(off, kind) };
  });
}
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// live: 오늘이면 '지금' 선을 긋고, 처음 고른 시각도 지금
export function Curve({ doses, live, reactions, moods, planned = [] }) {
  // 가로축은 첫 복용 시각의 정각부터: 눈금은 시계 정각, 커서 · 막대는 시계 15분 칸에 맞는다
  // 약보다 먼저 남긴 기분 · 반응이 있으면 그 시각부터 (늦게 먹은 날에도 낮에 남긴 '지침'이 보이게)
  const t0 = Math.min(...[...doses, ...moods, ...reactions].map((r) => new Date(r.at).getTime()));
  const start = useMemo(() => { const d = new Date(t0); d.setMinutes(0, 0, 0); return d; }, [t0]);
  const first = hoursBetween(start, doses[0].at);
  const last = hoursBetween(start, doses.at(-1).at);
  const nowRaw = live ? hoursBetween(start, new Date()) : null;
  const span = Math.min(24, Math.max(14, Math.ceil(last + 10), Math.ceil(nowRaw ?? 0)));
  const series = useMemo(() => doseSeries(doses, start), [doses, start]);
  const nowH = nowRaw == null ? null : Math.min(span, Math.max(0, nowRaw));
  const data = useMemo(() => {
    const hs = Array.from({ length: span / STEP + 1 }, (_, i) => i * STEP);
    if (nowH != null && !hs.includes(nowH)) hs.push(nowH); // 지금 자리에서 실선과 점선이 이어지게
    return hs.sort((a, b) => a - b).map((h) => {
      const row = { h };
      series.forEach((sr) => {
        const v = sr.v(h);
        row[sr.key] = nowH == null || h <= nowH ? v : null; // 지나온 시간
        row[`${sr.key}f`] = nowH != null && h >= nowH ? v : null; // 앞으로 (예상)
      });
      row.fill = series[0].v(h);
      return row;
    });
  }, [series, span, nowH]);
  const peak = data.reduce((b, r) => (r.fill > b.fill ? r : b), data[0]).h;
  const [pick, setPick] = useState(null); // 끌거나 재생해서 고른 시각. null = 지금(오늘) · 최고점(지난날)
  const cursor = pick ?? nowH ?? peak;
  const showCursor = nowH == null || (pick != null && pick !== nowH);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => setPick((c) => {
      if ((c ?? 0) + STEP <= span) return (c ?? 0) + STEP;
      setPlaying(false);
      return nowH != null ? null : span; // 오늘이면 '지금'으로 돌아온다
    }), PLAY_MS / (span / STEP));
    return () => clearInterval(id);
  }, [playing, span, nowH]);
  const play = () => {
    if (playing) { setPlaying(false); return; }
    setPick(Math.floor(first / STEP) * STEP); // 늘 첫 복용부터
    setPlaying(true);
  };

  const top = (hh) => Math.max(...series.map((sr) => sr.v(hh)));
  // 첫 약(주 약)의 효과가 끝나는 시각. 누적형 · 목록에 없는 약은 끝이 없으니 띠를 그리지 않는다
  const k0 = DRUGS[series[0].kind];
  const endH = k0.end && !k0.unknown && !k0.cumulative ? series[0].off.at(-1) + k0.end : null;
  const hOf = (r) => hoursBetween(start, r.at);
  const clock0 = (hh) => fmtTime(new Date(start.getTime() + hh * 3600000));
  // 고른 시각 읽기: 자정을 넘으면 '(다음 날)'을 붙인다 (재생이 '오전 7:00'에 끝나도 다음 날 아침인 걸 알게)
  const clock = (hh) => `${clock0(hh)}${dayKey(new Date(start.getTime() + hh * 3600000)) !== dayKey(start) ? ` ${t('(다음 날)')}` : ''}`;
  // 가로축 시각: 일본어는 24시간제 '8時 12時 16時' ('午後0' 같은 표기를 피한다)
  const axis = (hh) => (getState().locale === 'ja' ? `${new Date(start.getTime() + hh * 3600000).getHours()}時` : clock0(hh).replace(':00', ''));
  const step = span > 16 ? 6 : 4; // 시각 글자가 겹치지 않게
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step);
  const anim = !reducedMotion();
  const inRange = (r) => hOf(r) >= 0 && hOf(r) <= span;
  const pill = (text, dark) => ({ viewBox }) => {
    const w = text.length * 7.5 + 16;
    const x = Math.max(2, Math.min(viewBox.x - w / 2, 342 - w - 2));
    return (
      <g>
        <rect x={x} y={4} width={w} height={20} rx={10} fill={dark ? '#191F28' : '#fff'} stroke={dark ? 'none' : '#D1D6DB'} />
        <text x={x + w / 2} y={18} fontSize={12} fontWeight={600} fill={dark ? '#fff' : '#333D4B'} textAnchor="middle">{text}</text>
      </g>
    );
  };
  const scrub = (e) => { if (e?.activeLabel != null) { setPlaying(false); setPick(e.activeLabel); } };

  return (
    <div className="col g12">
      <div style={{ background: 'var(--soft)', borderRadius: 12, touchAction: 'pan-y' }} role="img" aria-label={t('약효 흐름')}>
        <ResponsiveContainer width="100%" height={244}>
          {/* 위 여백: 시각 표 (y 4~24) · 기분 얼굴 줄 (y 28~48). 얼굴이 선을 가리지 않게 따로 줄을 둔다 */}
          <ComposedChart data={data} margin={{ top: 54, right: 10, bottom: 4, left: 10 }} onMouseMove={scrub} onClick={scrub}>
            <defs>
              <linearGradient id="curveFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={series[0].color} stopOpacity=".18" /><stop offset="1" stopColor={series[0].color} stopOpacity="0" /></linearGradient>
            </defs>
            <CartesianGrid vertical horizontal={false} stroke="#E5E8EB" />
            <XAxis dataKey="h" type="number" domain={[0, span]} ticks={ticks} interval={0} tick={({ x, y, payload }) => <text x={x} y={y + 12} fontSize={12} fill="#6B7684" textAnchor={payload.value === 0 ? 'start' : payload.value + step > span ? 'end' : 'middle'}>{axis(payload.value)}</text>} axisLine={{ stroke: '#D1D6DB' }} tickLine={false} />
            <YAxis hide domain={[0, 1.08]} />
            <Tooltip content={() => null} cursor={{ stroke: '#8B95A1', strokeDasharray: '3 3' }} />
            {/* 효과가 끝난 뒤 구간은 회색 띠로: 꼬리 곡선이 '아직 꽤 남았다'로 보이지 않게 (배지 '효과 끝남'과 같은 기준 DRUGS.end) */}
            {endH != null && endH < span && <ReferenceArea x1={endH} x2={span} fill="#8B95A1" fillOpacity={0.1} stroke="none" label={nowH != null && nowH >= endH ? undefined : { value: t('효과 끝남'), position: 'insideTopLeft', fontSize: 11, fill: '#6B7684' }} />}
            <Area dataKey="fill" type="monotone" stroke="none" fill="url(#curveFill)" isAnimationActive={anim} animationDuration={700} />
            {series.map((sr) => <Line key={sr.key} dataKey={sr.key} type="monotone" stroke={sr.color} strokeWidth={2.5} dot={false} activeDot={false} connectNulls={false} isAnimationActive={anim} animationDuration={900} />)}
            {series.map((sr) => <Line key={`${sr.key}f`} dataKey={`${sr.key}f`} type="monotone" stroke={sr.color} strokeWidth={2} strokeDasharray="4 4" strokeOpacity={0.7} dot={false} activeDot={false} isAnimationActive={anim} animationDuration={900} />)}
            {/* 먹은 시각 */}
            {series.flatMap((sr) => sr.off.map((o, k) => <ReferenceDot key={`d${sr.key}${k}`} x={o} y={0} r={4} fill="#fff" stroke={sr.color} strokeWidth={2} />))}
            {/* 고른 시각 (끌거나 재생) */}
            {showCursor && <ReferenceLine x={cursor} stroke="#4E5968" strokeWidth={1.5} label={pill(clock(cursor), false)} />}
            {showCursor && series.map((sr) => <ReferenceDot key={`c${sr.key}`} x={cursor} y={sr.v(cursor)} r={5} fill={sr.color} stroke="#fff" strokeWidth={2} />)}
            {/* 지금 */}
            {nowH != null && nowH < span && <ReferenceLine x={nowH} stroke="#191F28" strokeWidth={2} label={showCursor ? undefined : pill(`${t('지금')} ${clock(nowH)}`, true)} />}
            {nowH != null && nowH < span && <ReferenceDot x={nowH} y={top(nowH)} r={7} fill={series[0].color} stroke="#fff" strokeWidth={3} />}
            {/* 기분: 위쪽 얼굴 줄에 두고, 그 시각의 선까지 점선으로 잇는다 */}
            {moods.filter(inRange).map((r) => {
              const m = moodById(r.mood);
              return <ReferenceDot key={r.id} x={hOf(r)} y={top(hOf(r))} r={11} shape={(p) => (
                <g>
                  <line x1={p.cx} x2={p.cx} y1={49} y2={p.cy - 4} stroke="#B0B8C1" strokeDasharray="2 3" />
                  <image href={img(m.img)} x={p.cx - 10} y={28} width="20" height="20"><title>{t(m.short)}</title></image>
                </g>
              )} />;
            })}
            {reactions.filter(inRange).map((r) => {
              const bad = r.effects?.length;
              return <ReferenceDot key={r.id} x={hOf(r)} y={top(hOf(r))} r={6} fill={bad ? '#E98C8C' : '#5DB8A6'} stroke="#fff" strokeWidth={2} />;
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {/* 시각 읽기: 끌거나 재생하면 그 시각의 약 상태 */}
      <div className="card col g8" style={{ padding: '12px 16px' }}>
        <div className="rowx between">
          <span className="b">{clock(cursor)}{nowH != null && !showCursor ? `${sep()}${t('지금')}` : ''}</span>
          <button type="button" className="link rowx g4" onClick={play} aria-label={playing ? t('멈춤') : t('하루 흐름 재생')}>{playing ? t('멈춤') : `▶ ${t('하루 흐름 재생')}`}</button>
        </div>
        {series.map((sr) => {
          const taken = sr.off.filter((o) => o <= cursor);
          const since = taken.length ? cursor - taken.at(-1) : null;
          return (
            <span key={sr.key} className="rowx between small">
              <span className="rowx g8"><span style={{ width: 14, height: 3, borderRadius: 2, background: sr.color }} />{medShort(sr.rec)}</span>
              <span style={{ color: 'var(--ink2)' }}>{t(effectLabel(since, sr.kind, sr.v(cursor)))}</span>
            </span>
          );
        })}
        {planned.map((m) => (
          <span key={m.name} className="rowx between small">
            <span className="rowx g8" style={{ whiteSpace: 'nowrap' }}><span style={{ width: 14, height: 3, borderRadius: 2, background: '#D1D6DB' }} />{medShort(m)}</span>
            <span style={{ color: 'var(--ink2)', textAlign: 'right', whiteSpace: 'nowrap' }}>{t('{time} 복용 예정', { time: fmtTime(m.time) })}</span>
          </span>
        ))}
        <input type="range" min={0} max={span} step={STEP} value={cursor} onChange={(e) => { setPlaying(false); setPick(Number(e.target.value)); }} aria-label={t('시각 고르기')} style={{ width: '100%', accentColor: 'var(--teal)' }} />
      </div>
    </div>
  );
}

// 약마다 효과가 나타나는 때 · 지속 시간 (문헌 기준 참고값)
function DrugNotes({ doses, planned = [], skipped = [] }) {
  return (
    <div className="col g8">
      {doseSeries(doses).map((sr) => {
        const d = DRUGS[sr.kind];
        return (
          <span key={sr.name} className="rowx g8 small" style={{ alignItems: 'flex-start' }}>
            <span style={{ width: 14, height: 3, borderRadius: 2, background: sr.color, marginTop: 10, flex: 'none' }} />
            <span><b style={{ color: 'var(--ink2)' }}>{medShort(sr.rec)}</b>{sr.doses.length > 1 ? `${sep()}${t('{n}번', { n: sr.doses.length })}` : ''}<br />
              {d.cumulative
                ? t('매일 먹으면 {w}에 걸쳐 효과가 쌓여요. 선은 하루 안의 혈중 농도예요.', { w: t(d.cumulative) })
                : t('효과 시작 {a} · 지속 {b}', { a: nb(t(d.onset)), b: nb(t(d.last)) })}
            </span>
          </span>
        );
      })}
      {planned.map((m) => (
        <span key={m.name} className="rowx g8 small" style={{ alignItems: 'flex-start' }}>
          <span style={{ width: 14, height: 3, borderRadius: 2, background: '#D1D6DB', marginTop: 10, flex: 'none' }} />
          <span><b style={{ color: 'var(--ink2)' }}>{medShort(m)}</b>{sep()}{t('오늘 {time} 예정', { time: fmtTime(m.time) })}{DRUGS[drugKind(m.name)].cumulative ? `${sep()}${t('꾸준히 쌓이는 약')}` : ''}</span>
        </span>
      ))}
      {skipped.map((m) => (
        <span key={m.name} className="rowx g8 small" style={{ alignItems: 'flex-start' }}>
          <span style={{ width: 14, height: 3, borderRadius: 2, background: '#D1D6DB', marginTop: 10, flex: 'none' }} />
          <span><b style={{ color: 'var(--ink2)' }}>{medShort(m)}</b>{sep()}{t('이날 안 먹음')}</span>
        </span>
      ))}
    </div>
  );
}

function ReactionSheet({ med, onClose }) {
  const [picked, setPicked] = useState([]);
  const [custom, setCustom] = useState('');
  const [writing, setWriting] = useState(false);
  const h = hoursBetween(med.at, new Date());
  const all = [...picked, ...(custom.trim() ? [custom.trim()] : [])];
  const save = (none) => {
    addRecord({ type: 'reaction', effects: none ? [] : all, none: !!none });
    toast(none ? t('별일 없다고 남겼어요') : t('반응을 남겼어요'));
    onClose();
  };
  return (
    <Sheet onClose={onClose} label={t('어떤 걸 느꼈어요?')}>
      <div className="col g8">
        <span className="small">{fmtTime(new Date())}{sep()}{sinceDose(h)}</span>
        <span className="h2">{t('어떤 걸 느꼈어요?')}</span>
        <span className="small">{t('여러 개 골라도 돼요. 위 그림의 지금 자리에 표시돼요.')}</span>
        <div className="rowx wrap g8 mt12">
          {SIDE_EFFECTS.map((e) => <Chip key={e} on={picked.includes(e)} onClick={() => setPicked(toggle(picked, e))}>{t(e)}</Chip>)}
          {!writing && <Chip onClick={() => setWriting(true)}>+ {t('직접 쓰기')}</Chip>}
        </div>
        {writing && <input className="input mt8" autoFocus maxLength={30} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('느낀 점을 짧게 적어 주세요')} />}
        <div className="col g8 mt16">
          <Btn disabled={!all.length} onClick={() => save(false)}>{all.length ? t('{x} 남기기', { x: all.length > 1 ? t('{n}개', { n: all.length }) : t(all[0]) }) : t('골라 주세요')}</Btn>
          <Btn kind="ghost" onClick={() => save(true)}>{t('별일 없어요')}</Btn>
        </div>
        <span className="tiny center">{t('많이 불편하면 기록보다 먼저 의사와 상의해 주세요.')}</span>
      </div>
    </Sheet>
  );
}

// ---------- 잠금 화면 알림 미리보기 ----------
// params.kind: 'med' 복약 시간 | 'reaction' 약 먹은 뒤 반응 | 'checkin' 기분 체크
function Lock({ params }) {
  const s = useStore();
  const kind = params.kind || 'med';
  const m = s.med || { name: profile(s.locale).meds[0].name, dose: profile(s.locale).meds[0].doses[0], time: '08:00' };
  const todayMed = lastOf(recordsOn(s, dayKey()), 'med');
  const [done, setDone] = useState(null);
  const now = new Date();
  const since = todayMed ? fmtDuration(hoursBetween(todayMed.at, now)) : null;
  const fw = fadeWindow(s);
  const fading = !!fw && now >= fw.from && now <= new Date(fw.to.getTime() + 3600000);
  const openApp = (stack) => set({ nav: stack, dir: 'fade' });

  let body;
  if (kind === 'med') {
    // 오늘 아직 안 먹은 다음 복용 (1회차를 먹었으면 2회차, 병용이면 다음 약). 다 먹었으면 마지막 기록을 보여 준다
    const nd = (s.med && nextDose(s)) || (!todayMed && { m, time: m.time, slot: 1 });
    const x = done?.x || nd;
    // 잠금화면에는 기본으로 약 이름을 숨긴다 (직장 · 가족에게 복용이 드러나지 않게). 알림 설정에서 켤 수 있다
    const hide = s.alarms.hideName !== false;
    const label = (y) => `${hide ? t('오늘 약') : medShort(y.m)}${y.m.time2 ? `${sep()}${t('{n}회차', { n: y.slot })}` : ''}`;
    if (done?.snooze) body = <Note title={t('약 먹을 시간이에요')} time={fmtTime(x.time)} text={label(x)} sub={t('30분 뒤에 다시 알려 드릴게요')} />;
    else if (done || !x) body = <Note title={t('약 먹을 시간이에요')} time={fmtTime(done ? x.time : todayMed.scheduled || todayMed.at)} text={done ? label(x) : hide ? t('오늘 약') : medShort(todayMed)} sub={t('먹었어요 · {time}에 기록됐어요', { time: fmtTime((done?.r || todayMed).at) })} />;
    else {
      const took = (at) => setDone({ x, r: addRecord({ type: 'med', name: x.m.name, dose: x.m.dose, scheduled: x.time, ...(at ? { at: at.toISOString() } : {}) }) });
      // 알림을 늦게 본 경우(예정 1시간 넘게 지남): 앱 안처럼 예정 시각에 먹었는지 지금 먹었는지 고르게
      const late = hoursBetween(atTime(x.time), now) > 1;
      body = (
        <Note title={t('약 먹을 시간이에요')} time={fmtTime(x.time)} text={label(x)}>
          {late ? (
            <>
              <LockBtn onClick={() => took(atTime(x.time))}>{t('{time}에 먹었어요', { time: fmtTime(x.time) })}</LockBtn>
              <LockBtn onClick={() => took()}>{t('지금 먹었어요')}</LockBtn>
            </>
          ) : (
            <>
              <LockBtn onClick={() => took()}>{t('먹었어요')}</LockBtn>
              <LockBtn onClick={() => setDone({ x, snooze: true })}>{t('30분 뒤')}</LockBtn>
            </>
          )}
        </Note>
      );
    }
  } else if (kind === 'reaction') {
    body = done ? (
      <Note title={t('약 먹고 나서 몸은 어때요?')} time={t('지금')} sub={t('\'별일 없어요\'를 남겼어요. 앱을 열지 않아도 돼요.')} />
    ) : (
      <Note title={t('약 먹고 나서 몸은 어때요?')} time={t('지금')} text={since ? (s.alarms.hideName !== false ? t('약 먹은 지 {d} 지났어요.', { d: since }) : t('{med}을(를) 먹은 지 {d} 지났어요.', { med: medShort(m).split(' ')[0], d: since })) : t('오늘 먹은 약에 대해 알려 주세요.')}>
        <LockBtn onClick={() => setDone(addRecord({ type: 'reaction', effects: [], none: true }))}>{t('별일 없어요')}</LockBtn>
        <LockBtn onClick={() => openApp([{ name: 'home' }, { name: 'medFlow', params: { sheet: true } }])}>{t('느낀 게 있어요')}</LockBtn>
      </Note>
    );
  } else if (kind === 'miss') {
    const n = Math.max(2, awayDays(s));
    body = done ? (
      <Note title={t('다시 와 줘서 반가워요')} time={t('지금')} sub={t('\'{m}\'을 남겼어요', { m: t(moodById(done.mood).short) })} />
    ) : (
      <Note title={`${t('{n}일 동안 소식이 없어서 기다렸어요', { n })} 🥺`} time={t('지금')} text={t('오늘 기분 하나만 눌러 줄래요? 지난 기록은 그대로 있어요.')}>
        <div className="lockmoods" style={{ width: '100%' }}>
          <MoodPicker dim={false} value={null} moods={BASE_MOODS} onPick={(mood) => setDone(addRecord({ type: 'mood', mood, states: [], events: [], memo: '' }))} />
        </div>
      </Note>
    );
  } else {
    body = done ? (
      <Note title={t('잠깐, 지금 어때요?')} time={t('지금')} sub={t('\'{m}\'을 남겼어요', { m: t(moodById(done.mood).short) })}>
        <LockBtn onClick={() => openApp([{ name: 'home' }, { name: 'moodFlow', params: { step: 2, recordId: done.id } }])}>{t('앱에서 더 남기기')}</LockBtn>
      </Note>
    ) : (
      // 약효가 줄어드는 때(약 설명서 기준)에 오는 알림이면 그렇게 말한다: 홈 복약 카드의 '약효가 줄어드는 시간이에요'와 같은 때 · 같은 말
      <Note title={t('잠깐, 지금 어때요?')} time={t('지금')} text={fading ? t('약효가 줄어드는 시간이에요. 한 번만 눌러 주세요.') : since ? t('약 먹은 지 {d} 지났어요. 한 번만 눌러 주세요.', { d: since }) : t('한 번만 눌러 주세요.')}>
        <div className="lockmoods" style={{ width: '100%' }}>
          <MoodPicker dim={false} value={null} moods={BASE_MOODS} onPick={(mood) => setDone(addRecord({ type: 'mood', mood, states: [], events: [], memo: '' }))} />
        </div>
      </Note>
    );
  }

  return (
    <div className="scr" style={{ background: '#1F2933', color: '#fff' }}>
      <div className="col center" style={{ paddingTop: 24, alignItems: 'center' }}>
        <span style={{ fontSize: 18, fontWeight: 500, opacity: 0.9, lineHeight: '26px', letterSpacing: '-0.02em' }}>{fmtMDWLong(now)}</span>
        <span style={{ fontSize: 84, fontWeight: 300, letterSpacing: '-0.04em', lineHeight: 1 }}>{clockHM(now)}</span>
      </div>
      <div className="col g8" style={{ padding: '32px 12px 0' }}>{body}</div>
      <span className="tiny center" style={{ marginTop: 'auto', color: 'rgba(255,255,255,.6)', padding: 12 }}>{t('알림을 펼치면 앱을 열지 않고 고를 수 있어요')}</span>
      <div className="col g8" style={{ padding: '0 24px 16px' }}>
        <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,.15)', color: '#fff', alignSelf: 'center' }} onClick={() => (getState().nav.length > 1 ? back() : openApp([{ name: getState().account ? 'home' : 'start' }]))}>{t('잠금 해제')}</button>
      </div>
    </div>
  );
}
Lock.label = '잠금 화면 알림';
Lock.statusBar = { bg: '#0F3D37', fg: '#fff' };

function Note({ title, time, text, sub, children }) {
  return (
    <div style={{ background: 'rgba(255,255,255,.88)', color: 'var(--ink)', borderRadius: 18, padding: '12px 14px', backdropFilter: 'blur(20px)' }} className="col g8">
      <span className="rowx g8 tiny" style={{ color: 'var(--ink3)' }}>
        <span style={{ width: 20, height: 20, borderRadius: 5, background: 'var(--teal)', display: 'grid', placeItems: 'center' }}><Icon name="pillFill" size={12} color="#fff" /></span>
        <span className="grow b">CURATIO</span><span>{time}</span>
      </span>
      <span className="b" style={{ fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }}>{title}</span>
      {text && <span className="small" style={{ color: 'var(--ink3)' }}>{text}</span>}
      {sub && <span className="small em b">{sub}</span>}
      {children && <div className="rowx g8 mt8">{children}</div>}
    </div>
  );
}
const LockBtn = ({ children, onClick }) => <button className="btn btn-md" style={{ background: 'rgba(0,0,0,.06)', color: 'var(--ink)', minHeight: 44, fontSize: 15, lineHeight: '23px', letterSpacing: '-0.02em' }} onClick={onClick}>{children}</button>;

// ---------- 홈 화면 위젯 미리보기 ----------
// 앱을 열지 않고 하루에 필요한 한 가지만: 먹기 전 '먹었어요' → 먹은 뒤 약효가 줄어드는 시각 → 그때 얼굴 다섯 개 → 남긴 뒤 한 줄.
// 홈 복약 카드 · 잠금화면 알림과 같은 때 · 같은 말 (fadeWindow). 약 이름은 잠금화면처럼 기본으로 숨긴다
function Widget() {
  const s = useStore();
  const now = new Date();
  const hide = s.alarms.hideName !== false;
  const recs = recordsOn(s, dayKey());
  const nd = s.med ? nextDose(s) : null;
  const taken = lastOf(recs, 'med');
  const fw = fadeWindow(s);
  const said = fw && recs.find((r) => r.type === 'mood' && new Date(r.at) >= fw.from);
  const fading = fw && now >= fw.from && now <= new Date(fw.to.getTime() + 3600000);
  const mood = (m) => addRecord({ type: 'mood', mood: m, states: [], events: [], memo: '' });
  const label = (m) => (hide ? t('오늘 약') : medShort(m));
  let title, line, body = null;
  if (nd && (!taken || !fading)) {
    // 아직 먹을 약이 있으면 그게 먼저 (하루 두 번 · 여러 약이면 다음 것)
    title = `${label(nd.m)}${sep()}${fmtTime(nd.time)}`;
    line = taken ? t('{time}에 먹었어요', { time: fmtTime(taken.at) }) : t('아직 안 먹었어요');
    body = <Btn size="md" onClick={() => addRecord({ type: 'med', name: nd.m.name, dose: nd.m.dose, scheduled: nd.time })}>{t('먹었어요')}</Btn>;
  } else if (fading && !said) {
    title = t('약효가 줄어드는 시간이에요. 지금 어때요?');
    line = t('{time}에 먹었어요', { time: fmtTime(taken.at) });
    body = <MoodPicker value={null} onPick={mood} />;
  } else if (said) {
    title = t("{time}에 '{m}'을 남겼어요", { time: fmtTime(said.at), m: t(moodById(said.mood).short) });
    line = t("나의 변화의 '처지는 시간'에 모여요");
  } else if (taken) {
    title = t('{time}에 먹었어요', { time: fmtTime(taken.at) });
    line = fw ? t('약 설명서 기준 {time}쯤부터 약효가 줄어요', { time: fmtTime(fw.from) }) : t(phaseNow(recs.filter((r) => r.type === 'med' && r.name === taken.name)));
  } else {
    // 약을 등록하지 않았거나 오늘 먹을 약이 없는 날: 기분 한 번
    title = t('지금 기분 한 번 남기기');
    body = <MoodPicker value={lastOf(recs, 'mood')?.mood || null} onPick={mood} />;
  }
  const open = () => set({ nav: [{ name: getState().account ? 'home' : 'start' }], dir: 'fade' });
  return (
    <div className="scr" style={{ background: '#1F2933', color: '#fff' }}>
      <div className="col g16" style={{ padding: '24px 16px 0' }}>
        <div className="col g12" style={{ background: '#fff', color: 'var(--ink)', borderRadius: 22, padding: 16 }}>
          <span className="rowx g8 tiny" style={{ color: 'var(--ink3)' }}>
            <span style={{ width: 20, height: 20, borderRadius: 5, background: 'var(--teal)', display: 'grid', placeItems: 'center' }}><Icon name="pillFill" size={12} color="#fff" /></span>
            <span className="grow b">CURATIO</span>
          </span>
          <span className="col g4">
            <span className="b" style={{ fontSize: 16, lineHeight: '24px', letterSpacing: '-0.02em' }}>{title}</span>
            {line && <span className="small">{line}</span>}
          </span>
          {body}
        </div>
        {/* 다른 앱 아이콘 자리 (모양만) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, padding: '8px 12px' }} aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => <span key={i} style={{ aspectRatio: '1', borderRadius: 14, background: 'rgba(255,255,255,.12)' }} />)}
        </div>
      </div>
      <span className="tiny center" style={{ marginTop: 'auto', color: 'rgba(255,255,255,.6)', padding: 12 }}>{t('위젯에서 바로 누르면 앱을 열지 않아도 기록돼요')}</span>
      <div className="col g8" style={{ padding: '0 24px 16px' }}>
        <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,.15)', color: '#fff', alignSelf: 'center' }} onClick={() => (getState().nav.length > 1 ? back() : open())}>{t('앱 열기')}</button>
      </div>
    </div>
  );
}
Widget.label = '홈 화면 위젯';
Widget.statusBar = { bg: '#1F2933', fg: '#fff' };

export default { medEdit: MedEdit, medFlow: MedFlow, lock: Lock, widget: Widget };
