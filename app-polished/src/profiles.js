// 나라별로 달라지는 값. 화면 문구 번역이 아니라 "데이터"가 다른 것만 둔다.
export const PROFILES = {
  ko: {
    flag: '🇰🇷', label: '한국', badge: '한국 기준 (MFDS 처방약)', intl: 'ko-KR',
    // 약 등록 드롭다운. name 은 기록에 그대로 저장되고, doses 는 그 약의 허가 용량.
    // ponytail: 손으로 적은 목록. 식약처 허가정보 API로 바꿀 때 이 배열만 채우면 된다.
    meds: [
      { name: '콘서타 (메틸페니데이트)', doses: ['18mg', '27mg', '36mg', '54mg'] },
      { name: '메디키넷 리타드 (메틸페니데이트)', doses: ['5mg', '10mg', '20mg', '30mg', '40mg'] },
      { name: '페니드 (메틸페니데이트)', doses: ['5mg', '10mg'] },
      { name: '스트라테라 (아토목세틴)', doses: ['10mg', '18mg', '25mg', '40mg', '60mg', '80mg'] },
    ],
    planPrices: ['무료', '₩9,900', '₩17,900', '₩45,900', '₩300,000'], // 3개월은 4주보다 월 15% 싸게. 1년은 유전자 검사 키트 포함
    kitPrefix: 'KIT-KR',
    // 로그인 버튼 순서. Apple 은 iOS 에서만 보인다 (Google 등을 쓰면 iOS 에선 Apple 로그인도 필수)
    logins: ['kakao', 'apple', 'google'],
    // 키트 받는 방법: clinic = 검사 가능한 병원 목록을 이메일로, overseas = 미국 판매 사이트 직구 안내, direct = 판매 사이트에서 바로 주문
    kitBuy: ['clinic', 'overseas'],
    // 위기 글을 적었을 때 띄우는 상담 번호 (24시간). emergency 는 지금 위험할 때
    crisis: [{ name: '자살예방 상담전화', tel: '109' }, { name: '정신건강 위기상담', tel: '1577-0199' }], emergency: '119',
    kitInPlan: true, // 1년 플랜에 키트 포함 (₩300,000). 미국 · 일본은 아직 정해지지 않음
    googleAccounts: [
      { name: '서연', email: 'seoyeon@example.com', registered: true },
      { name: '민준', email: 'minjun.new@gmail.com', registered: false },
    ],
  },
  en: {
    flag: '🇺🇸', label: 'US', badge: 'US Standard (FDA Rx · CLIA Lab)', intl: 'en-US',
    meds: [
      { name: 'Concerta ER (Methylphenidate)', doses: ['18mg', '27mg', '36mg', '54mg'] },
      { name: 'Adderall XR (Amphetamine)', doses: ['5mg', '10mg', '15mg', '20mg', '25mg', '30mg'] },
      { name: 'Vyvanse (Lisdexamfetamine)', doses: ['10mg', '20mg', '30mg', '40mg', '50mg', '60mg', '70mg'] },
      { name: 'Strattera (Atomoxetine)', doses: ['10mg', '18mg', '25mg', '40mg', '60mg', '80mg', '100mg'] },
    ],
    planPrices: ['Free', '$9.99', '$17.99', '$44.99', '$169.00'],
    kitPrefix: 'KIT-US',
    // 로그인 버튼 순서. Apple 은 iOS 에서만 보인다 (Google 등을 쓰면 iOS 에선 Apple 로그인도 필수)
    logins: ['apple', 'google'],
    kitBuy: ['direct'],
    crisis: [{ name: '988 Lifeline · call or text', tel: '988' }], emergency: '911',
    googleAccounts: [
      { name: 'Sarah Miller', email: 'sarah.miller@gmail.com', registered: true },
      { name: 'Alex Carter', email: 'alex.new@gmail.com', registered: false },
    ],
  },
  ja: {
    flag: '🇯🇵', label: '日本', badge: '日本基準 (PMDA承認薬)', intl: 'ja-JP',
    meds: [
      { name: 'コンサータ錠 (メチルフェニデート)', doses: ['18mg', '27mg', '36mg'] },
      { name: 'インチュニブ錠 (グアンファシン)', doses: ['1mg', '3mg'] },
      { name: 'ストラテラ (アトモキセチン)', doses: ['5mg', '10mg', '25mg', '40mg'] },
    ],
    planPrices: ['無料', '¥1,200', '¥2,200', '¥5,800', '¥21,800'],
    kitPrefix: 'KIT-JP',
    // 로그인 버튼 순서. Apple 은 iOS 에서만 보인다 (Google 등을 쓰면 iOS 에선 Apple 로그인도 필수)
    logins: ['line', 'apple', 'google'],
    crisis: [{ name: 'よりそいホットライン', tel: '0120-279-338' }, { name: 'いのちの電話', tel: '0570-783-556' }], emergency: '119',
    kitBuy: ['overseas'], // ponytail: 일본 판매 경로는 아직 정해지지 않아 해외 직구 안내만
    googleAccounts: [
      { name: '佐藤 美咲', nick: '美咲', email: 'misaki.sato@gmail.com', registered: true },
      { name: '高橋 蓮', nick: '蓮', email: 'ren.takahashi@gmail.com', registered: false },
    ],
  },
};
export const profile = (loc) => PROFILES[loc] || PROFILES.ko;
