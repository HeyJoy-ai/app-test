// 출시 가정 단점 테스트 뒤 고친 문구 (위기 카드 · 건너뛴 날 · 잠금화면 약 이름 · 정직한 안내)
export default {
  // 위기 카드
  '혼자 견디지 않아도 돼요': { en: "You don't have to carry this alone", ja: 'ひとりで抱えなくて大丈夫です' },
  '방금 적은 말이 마음에 걸려요. 지금 이야기를 들어 줄 사람과 바로 연결할 수 있어요.': { en: 'What you just wrote worries us. You can reach someone who will listen right now.', ja: 'いま書いた言葉が気になっています。話を聞いてくれる人に、すぐつながれます。' },
  '지금 위험하다면 {n}에 바로 전화해 주세요. 24시간 연결돼요.': { en: 'If you are in danger right now, call {n}. Lines are open 24/7.', ja: 'いま危険な状態なら、すぐに{n}に電話してください。24時間つながります。' },
  '말해 줘서 고마워요. 지금은 기록보다 당신이 더 중요해요. 질문은 여기서 멈출게요.': { en: "Thank you for telling me. Right now you matter more than any log, so I'll stop the questions here.", ja: '話してくれてありがとう。いまは記録よりあなたのほうが大切です。質問はここでやめますね。' },
  '대화 끝내기': { en: 'End conversation', ja: '会話を終える' },
  // 건너뛴 날
  '오늘은 건너뛰어요': { en: 'Skipping today', ja: '今日は飲まない' },
  '오늘은 건너뛰었어요': { en: 'Skipped today', ja: '今日は飲みませんでした' },
  '오늘은 건너뛴 날로 남겼어요': { en: 'Logged today as skipped', ja: '今日は飲まなかった日として記録しました' },
  '건너뜀': { en: 'Skipped', ja: '飲まない日' },
  '쉬는 날': { en: 'Off day', ja: '休薬日' },
  '기록이 없는 {n}일은 안 먹은 날로 세지 않았어요': { en: "{n} days with no logs aren't counted as missed", ja: '記録のない{n}日は飲まなかった日として数えていません' },
  // 약효 · 처지기까지
  '이 약의 모양은 아직 없어요': { en: "We don't have this med's curve yet", ja: 'この薬のカーブはまだありません' },
  '{a}~{b}시간': { en: '{a}–{b} hrs', ja: '{a}〜{b}時間' },
  '{med} 먹고 {d}쯤 뒤에 처져요 ({n}일 기록). 괜찮을까요?': { en: 'I slump about {d} after {med} ({n} days of logs). Is that okay?', ja: '{med}を飲んで{d}ほどで調子が落ちます（{n}日分の記録）。大丈夫でしょうか？' },
  '약 먹고 {d}쯤 뒤에 처져요 ({n}일 기록). 괜찮을까요?': { en: 'I slump about {d} after my meds ({n} days of logs). Is that okay?', ja: '薬を飲んで{d}ほどで調子が落ちます（{n}日分の記録）。大丈夫でしょうか？' },
  '약 먹고 {d}쯤 뒤에 처져요': { en: 'You slump about {d} after meds', ja: '服薬から{d}ほどで調子が落ちます' },
  '약 먹고 {d}쯤 뒤에 처졌어요.': { en: 'You slumped about {d} after meds.', ja: '服薬から{d}ほどで調子が落ちました。' },
  '내 기록으로는 이쯤이에요. 다음에 처질 때 시계를 한번 봐 주세요.': { en: "Here's what your logs show. Next time you slump, glance at the clock.", ja: '記録ではこのくらいです。次に調子が落ちたら、時計を見てみてください。' },
  '기분을 남긴 {of}일 중 {n}일은 가라앉은 기분이었어요. 우울감도 함께 봐 주실 수 있을까요?': { en: 'On {n} of the {of} days I logged a mood, I felt low. Could we also look at depression?', ja: '気分を記録した{of}日のうち{n}日は沈んだ気分でした。うつの可能性も一緒に見てもらえますか？' },
  // 잠금화면 약 이름
  '오늘 약': { en: "Today's meds", ja: '今日の薬' },
  '약 먹은 지 {d} 지났어요.': { en: "It's been {d} since your meds.", ja: '薬を飲んでから{d}たちました。' },
  '알림에 약 이름 보이기': { en: 'Show med names in notifications', ja: '通知に薬の名前を表示' },
  "끄면 잠금화면에 '오늘 약'으로만 보여요": { en: 'When off, the lock screen just says "Today\'s meds"', ja: 'オフにするとロック画面には「今日の薬」とだけ表示されます' },
  // 정직한 안내
  '내 데이터를 파일로 저장할까요?': { en: 'Save your data as a file?', ja: 'データをファイルに保存しますか？' },
  '기록 · 약 · 동의 내역을 파일 하나로 만들어 이 기기에 저장해요.': { en: 'Your logs, meds and consent history are saved as one file on this device.', ja: '記録・薬・同意履歴を1つのファイルにして、この端末に保存します。' },
  '이 기기에 파일로 저장했어요': { en: 'Saved as a file on this device', ja: 'この端末にファイルとして保存しました' },
  '아이디 · 비밀번호 찾기는 아직 준비 중이에요. 소셜 계정으로 가입했다면 그 버튼으로 들어올 수 있어요.': { en: "Finding your username or password isn't ready yet. If you signed up with a social account, use that button to sign in.", ja: 'ID・パスワードの再設定はまだ準備中です。SNSアカウントで登録した場合は、そのボタンからログインできます。' },
  '지금 플랜이 이 계정에 적용돼 있어요.': { en: 'Your current plan is active on this account.', ja: '現在のプランはこのアカウントに適用されています。' },
  '이 계정에 저장된 구매 내역이 없어요. 다른 계정으로 샀다면 그 계정으로 로그인해 주세요.': { en: 'No purchases are saved on this account. If you bought with another account, sign in with that one.', ja: 'このアカウントに保存された購入履歴はありません。別のアカウントで購入した場合は、そのアカウントでログインしてください。' },
  '무료 체험은 계정당 한 번이에요': { en: 'The free trial is once per account', ja: '無料体験は1アカウントにつき1回です' },
  '모든 플랜은 한 번 결제예요. 자동으로 갱신되지 않아요. 환불은 App Store · Google Play가 처리하고, 구매 내역에서 요청할 수 있어요.': { en: 'Every plan is a one-time payment and never renews automatically. Refunds are handled by the App Store or Google Play. You can request one from your purchase history.', ja: 'すべてのプランは1回払いで、自動更新されません。返金はApp StoreまたはGoogle Playが対応します。購入履歴から申請できます。' },
};
