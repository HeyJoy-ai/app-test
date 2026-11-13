// 유전자 검사 결과 (ADHD BANK 보고서 구조: 종합 위험도 + 증상 5개 + 신경전달물질 4개, 각 5단계).
// ponytail: 검사 기관 연동 전까지 예시 보고서(E:\Curatio\ADHD_유전자검사_보고서_한국어번역.pdf) 한 부를 결과가 있는 모든 사용자에게 보여 준다.
//           연동되면 GENE_REPORT 를 사용자별 결과로 바꾸기만 하면 화면은 그대로 쓴다.
import { addDays, dayKey, isDipMoment } from './logic.js';

export const LEVELS = ['낮음', '약간 낮음', '중간', '약간 높음', '높음']; // 보고서의 '보통'. 기분 '보통'과 번역이 겹치지 않게 '중간'으로
export const HIGH = 3; // '약간 높음' 이상

// plain: 보고서 설명을 해요체 한 줄로. pattern/kw/match: 내 기록에서 이어질 수 있는 패턴 (목업 F06-gene 의 '이어질 수 있는 패턴')
const sleepLack = (r) => r.events?.includes('잠이 부족했어요') || r.keywords?.includes('잠 부족');
export const GENE_REPORT = {
  product: 'ADHD BANK',
  seller: 'DNA Bank', // 화면에는 판매처 이름 하나로 쓰고, 분석 기관(lab)은 괄호로 한 번만
  lab: 'DNA Corp.',
  // 언어별 원본. 영문판을 받으면 public/reports/ 에 넣고 en 줄을 추가하면 된다.
  pdf: { ko: 'reports/adhd-bank-sample-ko.pdf' },
  overall: 2,
  symptoms: [
    { id: 'hyper', ko: '과잉행동 · 충동성', level: 1, plain: '가만히 있기 어렵거나, 생각보다 먼저 움직이는 경향이에요.', genes: ['COMT', 'GIT1', 'SLC6A2', 'SNAP25', 'TPH2'] },
    { id: 'inattention', ko: '부주의', level: 3, plain: '지루하거나 어려운 일에 주의를 오래 붙잡기 어려운 경향이에요.', genes: ['BDNF', 'COMT', 'DBH', 'DRD4', 'SLC6A2', 'SLC6A3', 'SNAP25'], pattern: '지루한 일을 뒤로 미뤄요', kw: '미루기', match: (r) => r.keywords?.includes('미루기') },
    { id: 'emotion', ko: '감정 조절의 어려움', level: 4, plain: '감정을 더 자주, 더 크게 느끼고 가라앉기까지 오래 걸리는 경향이에요.', genes: ['GRM7', 'HTR2A', 'MAD1L1', 'SGO1', 'TPH2'], pattern: '기분이 크게 가라앉는 날이 있어요', kw: '지침 · 힘듦', match: (r) => r.type === 'mood' && ['tired', 'hard', 'anxious', 'lethargic'].includes(r.mood) },
    { id: 'cognition', ko: '인지 · 학습의 어려움', level: 3, plain: '새로 익히거나 여러 단계를 따라가는 일이 더 버거울 수 있는 경향이에요.', genes: ['SNAP25', 'CADPS2', 'COMT', 'FOXP2', 'SLC6A3'], pattern: '오후로 갈수록 집중이 떨어져요', kw: '오후에 처짐', match: (r) => (isDipMoment(r) && new Date(r.at).getHours() >= 12) || !!r.keywords?.includes('오후 집중 저하') }, // 나의 변화의 '처진 날'과 같은 신호 (오후)
    // 다른 증상 항목처럼 '어려움' 쪽으로 이름을 맞춰, 높을수록 어렵다는 방향이 한 가지가 되게 (예전 '작업기억 용량'은 높을수록 약하다는 말과 어긋남)
    { id: 'memory', ko: '작업기억의 어려움', level: 2, plain: '하던 일과 다음 할 일을 머릿속에 잠깐 붙잡아 두기 어려운 경향이에요.', genes: ['COMT', 'DBH', 'DRD4', 'GRM7'] },
  ],
  neuro: [
    { id: 'dopamine', ko: '도파민', level: 1, plain: '동기, 주의, 보상을 느끼는 데 관여해요.', genes: ['COMT', 'DBH', 'DRD4', 'SLC6A3'] },
    { id: 'epinephrine', ko: '에피네프린', level: 1, plain: '긴장할 때 각성과 심박을 올리는 데 관여해요.', genes: ['SLC6A2', 'ADRA2A'] },
    { id: 'serotonin', ko: '세로토닌', level: 4, plain: '차분함, 기분, 잠에 관여해요.', genes: ['HTR2A', 'TPH2'], pattern: '잠이 부족한 날이 이어져요', kw: '잠 부족', match: sleepLack },
    { id: 'glutamate', ko: '글루타메이트', level: 2, plain: '뇌를 깨우는 신호로, 학습과 기억에 관여해요.', genes: ['GRM7'] },
  ],
};
export const geneHigh = (rep = GENE_REPORT) => [...rep.symptoms, ...rep.neuro].filter((x) => x.level >= HIGH).sort((a, b) => b.level - a.level);

// 지난 14일 중 이 패턴이 나온 날 수
export function geneEvidence(s, item, today = new Date()) {
  if (!item.match) return null;
  const since = dayKey(addDays(today, -13));
  return new Set(s.records.filter((r) => dayKey(new Date(r.at)) >= since && item.match(r)).map((r) => dayKey(new Date(r.at)))).size;
}

// 지금 언어의 원본 보고서. 그 언어판이 없으면 한국어판을 열고, 버튼에 '한국어'라고 알린다.
export function genePdf(locale) {
  const own = GENE_REPORT.pdf[locale];
  return { url: `${import.meta.env.BASE_URL}${own || GENE_REPORT.pdf.ko}`, ko: own || locale === 'ko' ? '원본 보고서 보기 (PDF)' : '원본 보고서 보기 (PDF · 한국어)' };
}
// 진료 리포트 · AI 답에 쓰는 높은 증상 항목 (신경전달물질은 양으로 읽히기 쉬워 빼고, 결과 화면에서만 보여 준다)
export const geneHighSymptoms = () => geneHigh().filter((x) => GENE_REPORT.symptoms.includes(x));
