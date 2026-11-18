// 활성화 · 재방문 개선(2026-11-16, 디자인 리뷰 + 이탈 연구 반영) 문구
export default {
  // 1. 약효가 줄어드는 때 묻기
  '약 설명서 기준으로 {time}쯤부터 약효가 줄어요. 그때 기분을 한 번 눌러 주세요': { en: 'Per the drug label, it starts wearing off around {time}. Tap your mood once then.', ja: '添付文書の目安では{time}ごろから効き目が弱まります。そのとき気分を一度タップしてください' },
  '약 설명서 기준으로 {time}쯤부터 약효가 줄어요. 그때 지금 어떤지 한 번 물어볼게요': { en: "Per the drug label, it starts wearing off around {time}. We'll ask how you are then.", ja: '添付文書の目安では{time}ごろから効き目が弱まります。そのとき一度だけ様子を聞きますね' },
  '약효가 줄어드는 시간이에요. 지금 어때요?': { en: "It's wearing-off time. How are you right now?", ja: '効き目が弱まる時間です。今どうですか？' },
  "{time}에 남긴 기분은 나의 변화의 '처지는 시간'에 모여요": { en: "The mood you logged at {time} adds up under 'Usual slump time' in Insights.", ja: '{time}の気分は「変化・分析」の「いちばん調子が落ちる時間」に集まります' },
  '약효가 줄 때 기분 묻기': { en: 'Ask my mood as it wears off', ja: '効き目が弱まるときに気分を聞く' },
  '약 설명서 기준으로 약효가 줄어드는 때에 한 번만 물어요': { en: 'Asks once, when the drug label says it starts wearing off', ja: '添付文書の目安で効き目が弱まるときに一度だけ聞きます' },
  // 3. 건너뛴 이유
  '이유를 남겨 두면 약 없는 날의 나를 볼 때 도움이 돼요': { en: 'Adding a reason helps you see yourself on days without meds', ja: '理由を残すと、薬のない日の自分を見るときに役立ちます' },
  '깜빡했어요': { en: 'I forgot', ja: 'うっかり忘れた' },
  '약이 떨어졌어요': { en: 'Ran out', ja: '薬が切れた' },
  '일부러 쉬어요': { en: 'Taking a break on purpose', ja: 'あえて休む' },
  // 4. 설문 예상 확인: 0번은 '아직 기록 없음' + 어디서 남기면 모이는지
  '아직 기록 없음': { en: 'Nothing logged yet', ja: 'まだ記録なし' },
  "홈의 '미루기'를 누르거나 글로 남기면 여기 모여요": { en: "Tap 'Procrastination' on Home or write about it, and it gathers here", ja: "ホームの「先延ばし」を押すか、文章で残すとここに集まります" },
  "약을 건너뛴 날 '깜빡했어요'를 고르면 여기 모여요": { en: "On a skipped day, pick 'I forgot' and it gathers here", ja: "飲まなかった日に「うっかり忘れた」を選ぶとここに集まります" },
  "기분 '불안'이나 글로 남기면 여기 모여요": { en: "Log the 'Anxious' mood or write about it, and it gathers here", ja: "気分「不安」や文章で残すとここに集まります" },
  // 5. 나의 변화: 아직 이른 비교를 한 장으로
  '더 모이면 비교해 드릴 것': { en: "We'll compare once there's more", ja: 'もう少し集まったら比べるもの' },
  '양쪽이 {n}일씩 모이면 차이를 보여 드려요': { en: "Once each side has {n} days, we'll show the difference", ja: '両方が{n}日ずつ集まったら違いをお見せします' },
  '잠과 미루기': { en: 'Sleep and procrastination', ja: '睡眠と先延ばし' },
  '{med} 먹은 날과 안 먹은 날': { en: 'Days on {med} vs. days off', ja: '{med}を飲んだ日と飲まなかった日' },
  '{side}이 아직 {n}일이에요': { en: '{side}: only {n} so far', ja: '{side}はまだ{n}日です' },
  '{side} 기록이 아직 없어요': { en: '{side}: none yet', ja: '{side}の記録はまだありません' },
  // 6. 첫 화면 헤드라인
  '나를 이해하고,': { en: 'Understand yourself,', ja: '自分を知って、' },
  '기록하고,': { en: 'keep a record,', ja: '記録して、' },
  '변화를 확인해요': { en: 'see the change', ja: '変化を確かめよう' },
  // 7. 나의 변화 맨 위
  "약효가 줄어드는 때 홈에서 지금 기분을 한 번 물어볼게요. 그때 '지침' · '힘듦'을 누르면 걸린 시간이 보여요.": { en: "When your meds start wearing off, Home will ask how you are. Tap 'Drained' or 'Rough' then, and you'll see how long it took.", ja: '効き目が弱まるころ、ホームで今の気分を一度聞きます。そのとき「疲れ」「つらい」を押すと、かかった時間が見えます。' },
  // 8. 새 사용자 홈: 약 바로 고르기
  '어떤 약을 드세요?': { en: 'Which med do you take?', ja: 'どの薬を飲んでいますか？' },
  '다른 약': { en: 'Other', ja: 'その他の薬' },
  // 10. 왜 AI 인가 (AI 홈)
  '기억으로는 안 보이는 연결을 찾아요': { en: "Finds links your memory can't see", ja: '記憶では見えないつながりを見つけます' },
  '약 먹은 시각, 기분, 잠처럼 따로 누른 기록을 AI가 이어 봐요. 지난 일을 떠올려 답하면 어긋나기 쉬워서, 그때그때 남긴 기록으로만 답해요.': { en: "AI connects the separate taps you log—dose times, moods, sleep. Looking back from memory easily goes off, so it answers only from what you logged in the moment.", ja: '服薬の時刻、気分、睡眠など別々に押した記録をAIがつなげて見ます。思い出して答えるとずれやすいので、その時に残した記録だけで答えます。' },
  '기록 {n}일을 이어서 답을 찾아 뒀어요': { en: 'Answer ready from {n} days of logs', ja: '{n}日分の記録をつないで答えを用意しました' },
  '기록이 3일 쌓이면 여기에 찾은 답이 생겨요': { en: 'After 3 days of logs, answers will show up here', ja: '記録が3日たまると、ここに見つけた答えが出ます' },
  '분석은 이 휴대폰 안에서만 해요. 내 기록을 AI 학습에 쓰지 않아요.': { en: 'Analysis stays on this phone. Your logs are never used to train AI.', ja: '分析はこのスマホの中だけで行います。記録をAIの学習には使いません。' },
  // 11. 잠금화면 체크인 = 약효가 줄 때
  '약효가 줄어드는 시간이에요. 한 번만 눌러 주세요.': { en: "It's wearing-off time. Just one tap.", ja: '効き目が弱まる時間です。一度だけ押してください。' },
  // 12. 홈 화면 위젯
  '홈 화면 위젯': { en: 'Home screen widget', ja: 'ホーム画面ウィジェット' },
  '앱을 열지 않고 먹었어요 · 기분을 바로 남겨요': { en: "Log 'Took it' and your mood without opening the app", ja: 'アプリを開かずに服薬・気分をすぐ記録' },
  '아직 안 먹었어요': { en: 'Not taken yet', ja: 'まだ飲んでいません' },
  "{time}에 '{m}'을 남겼어요": { en: "Logged '{m}' at {time}", ja: '{time}に「{m}」を記録しました' },
  "나의 변화의 '처지는 시간'에 모여요": { en: "It adds up under 'Usual slump time' in Insights", ja: '「変化・分析」の「いちばん調子が落ちる時間」に集まります' },
  '약 설명서 기준 {time}쯤부터 약효가 줄어요': { en: 'Per the drug label, it starts wearing off around {time}', ja: '添付文書の目安では{time}ごろから効き目が弱まります' },
  '지금 기분 한 번 남기기': { en: 'Log your mood once', ja: '今の気分を一度記録' },
  '위젯에서 바로 누르면 앱을 열지 않아도 기록돼요': { en: 'Tap right on the widget to log without opening the app', ja: 'ウィジェットで押すだけで、アプリを開かずに記録されます' },
  '앱 열기': { en: 'Open app', ja: 'アプリを開く' },
  // 13. 약이 많은 나라: 약 이름 검색
  '약 이름으로 찾기': { en: 'Search by name', ja: '薬の名前で探す' },
  '메틸페니데이트 계열': { en: 'Methylphenidate', ja: 'メチルフェニデート系' },
  '암페타민 계열': { en: 'Amphetamine', ja: 'アンフェタミン系' },
  '비자극제': { en: 'Non-stimulant', ja: '非中枢刺激薬' },
  '찾는 약이 없어요': { en: 'No matches', ja: '見つかりません' },
  // 2. 홈 주간 줄 = 최근 7일
  '최근 7일 중 {n}일 기록했어요': { en: 'Logged {n} of the last 7 days', ja: '直近7日のうち{n}日記録しました' },
  '최근 7일 목표 {goal}일 중 {n}일': { en: 'Last 7 days: {n} of {goal}-day goal', ja: '直近7日 目標{goal}日のうち{n}日' },
};
