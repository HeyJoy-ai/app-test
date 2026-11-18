// ADHD 관점 테스트(2026-11-14) 뒤 고친 문구
export default {
  // A. 기분 기록 시각
  '언제의 마음이었어요?': { en: 'When did you feel this?', ja: 'いつの気分でしたか？' },
  '{time}에 남겨요': { en: 'Saving at {time}', ja: '{time}で記録します' },
  '시각 바꾸기': { en: 'Change time', ja: '時刻を変える' },
  '이 시각으로 남기기': { en: 'Use this time', ja: 'この時刻で記録' },
  '시각을 고쳤어요 · {time}': { en: 'Time changed · {time}', ja: '時刻を直しました · {time}' },
  // C. 지우기 되돌리기
  '기록 {n}개를 지웠어요': { en: 'Deleted {n} entries', ja: '記録を{n}件削除しました' },
  // G. 지난 날 복약
  '이 날 먹었어요': { en: 'I took it this day', ja: 'この日に飲みました' },
  '{med} 이 날 먹었어요': { en: 'Took {med} this day', ja: '{med} この日に飲みました' },
  '이 날 약 먹었어요': { en: 'I took my meds', ja: 'この日は薬を飲んだ' },
  // M. 가입 · MMTI 결과
  '가입 정보를 알려 주세요': { en: 'Tell us your sign-up details', ja: '登録情報を入力してください' },
  '쉬운 말로 보기': { en: 'In plain words', ja: 'やさしく見る' },
  '6문항 중 {n}개에서 어려움이 있다고 답했어요': { en: 'You noted difficulty in {n} of 6 questions', ja: '6問中{n}問で困りごとがあると答えました' },
  // N. 약 등록
  '약 상자나 처방전에 적힌 숫자예요': { en: "It's the number on your pill box or prescription", ja: '薬の箱や処方せんに書かれた数字です' },
  // O. 약효 흐름 설명
  '실제 수치가 아니라, 보통 이렇게 올라갔다 내려간다는 참고 그림이에요. 점은 내가 남긴 반응과 기분이에요.': { en: "Not real levels, just a guide to how it usually rises and falls. Dots are the reactions and moods you logged.", ja: '実際の数値ではなく、ふつうこう上がって下がるという参考の図です。点は記録した反応と気分です。' },
  '어떻게 그린 그림인가요?': { en: 'How is this drawn?', ja: 'どうやって描いた図？' },
  // P. 입력 중 뒤로
  '지금까지 고른 걸 저장할까요?': { en: 'Save what you picked so far?', ja: 'ここまで選んだ内容を保存しますか？' },
  '저장하지 않으면 남지 않아요.': { en: "If you don't save, it won't be kept.", ja: '保存しないと残りません。' },
  '쓰던 글을 저장해 뒀어요': { en: 'Draft saved', ja: '書きかけを保存しました' },
  // R2-10 · R2-13
  '쓰던 글은 글로 쓰기를 다시 누르면 이어서 쓸 수 있어요': { en: 'Tap Write again to continue your draft', ja: '書きかけは「書く」をもう一度押すと続きから書けます' },
  '약 상자나 처방전에 적힌 숫자를 골라 주세요': { en: 'Pick the number on your pill box or prescription', ja: '薬の箱や処方せんの数字を選んでください' },
  '약 상자나 처방전에 적힌 숫자를 입력해 주세요': { en: 'Enter the number on your pill box or prescription', ja: '薬の箱や処方せんの数字を入力してください' },
  // R2-6. 돌아온 날
  '오늘 약부터 하나만 눌러 줄래요? 지난 기록은 그대로 있어요.': { en: "Could you start with today's dose? Your past logs are still here.", ja: '今日の薬からひとつ押してみませんか？過去の記録はそのまま残っています。' },
  // R2-9. 4축 코드 쉬운 말
  '한 가지에 오래 머무는 편이에요': { en: 'You tend to stay on one thing for a long time', ja: 'ひとつのことに長くとどまるほうです' },
  '관심이 여러 곳으로 옮겨 가는 편이에요': { en: 'Your attention tends to move between things', ja: '関心があちこちに移るほうです' },
  '속도가 비교적 일정한 편이에요': { en: 'Your pace tends to stay steady', ja: 'ペースが比較的一定なほうです' },
  '몸과 마음이 빨리 달아오르는 편이에요': { en: 'You tend to rev up quickly', ja: '心も体もすぐに熱くなるほうです' },
  '감정이 비교적 고른 편이에요': { en: 'Your feelings tend to stay even', ja: '気持ちが比較的安定しているほうです' },
  '감정이 크게 오르내리는 편이에요': { en: 'Your feelings tend to swing widely', ja: '気持ちの上下が大きいほうです' },
  '할 일을 나눠서 처리하는 편이에요': { en: 'You tend to break tasks into pieces', ja: 'やることを分けて片づけるほうです' },
  '할 일이 쌓이면 손이 멈추는 편이에요': { en: 'You tend to freeze when tasks pile up', ja: 'やることが溜まると手が止まるほうです' },
  '{med} 기록했어요 · {time}': { en: '{med} logged · {time}', ja: '{med}を記録しました · {time}' },
  // R2-15. 홈 기분 시각
  '{time}에 남긴 기분 · 시각 고치기': { en: 'Mood logged at {time} · Change time', ja: '{time}の気分 · 時刻を直す' },
  // R2-16. 약효 끝난 뒤 처짐 기록
  '약효가 끝난 뒤 시각의 처진 기록 {n}개는 빼고 셌어요. 낮 일이었다면 시각을 고쳐 주세요': { en: "{n} slump logs after your meds wore off weren't counted. If they happened earlier, fix the time", ja: '薬の効果が切れた後の時刻の記録{n}件は除いて数えました。昼間のことなら時刻を直してください' },
  // R2-21. 건너뜀과 잊음 구분
  '{med} 예정 {due}번 중 {miss}번 빠졌어요 (먹은 비율 {p}%). 그중 {skip}번은 건너뛰기로 남겼어요. 복용 시간을 바꿔도 될까요?': { en: 'Missed {miss} of {due} planned {med} doses ({p}% taken). {skip} of those were logged as skipped on purpose. Could I change when I take it?', ja: '{med}の予定{due}回中{miss}回飲めませんでした（服用率{p}%）。そのうち{skip}回は「飲まない日」として記録しました。飲む時間を変えてもいいですか？' },
  '안 먹은 {n}일 중 {k}일은 건너뛰기로 남긴 날이에요': { en: '{k} of the {n} days without it were logged as skipped', ja: '飲まなかった{n}日のうち{k}日は「飲まない日」として記録した日です' },
  '대화 요약 보기 · 리포트에 붙이기': { en: 'View summary · Attach to report', ja: '会話のまとめ · レポートに添付' },
  // 설문 첫 질문 여러 개 고르기
  '해당하는 것을 모두 골라 주세요. 홈 화면을 여기에 맞춰 드려요.': { en: "Select all that apply. We'll customize your Home screen around them.", ja: '当てはまるものをすべて選んでください。ホーム画面をこれに合わせて調整します。' },
  // I. 이른 복약 확인
  '{time} 약을 지금 먹었어요?': { en: 'Did you take your {time} dose now?', ja: '{time}の薬を今飲みましたか？' },
  '예정보다 일찍 눌렀어요. 맞으면 지금 시각으로 남겨요.': { en: "That's earlier than planned. If it's right, we'll log it now.", ja: '予定より早いです。合っていれば今の時刻で記録します。' },
};
