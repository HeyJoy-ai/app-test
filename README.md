# CURATIO

약을 먹는 ADHD 성인이 기분 · 복약 · 글을 기록하고, 자기 패턴을 스스로 알아차리게 돕는 앱입니다. 한국 · 미국 · 일본을 대상으로 합니다.
분석은 서버 AI 없이 기기 안에서 규칙으로 계산합니다.

> 지금 버전은 **시연용 프로토타입**입니다. 새로고침하면 처음 상태로 돌아가고, 서버 · 실제 알림 · 결제 · 검사 기관 연동은 없습니다.

## 폴더

| 경로 | 내용 |
|---|---|
| `app-polished/` | 앱 (Vite + React) |
| `app-polished/public/flow/` | 화면 흐름도. 앱 화면 42개를 흐름 순서로 모은 페이지. 앱 주소 뒤에 `/flow`를 붙여 열고, 각 화면을 앱에서 바로 열 수 있어요 |
| `app-polished/public/flowmap/` | 화면 연결 흐름도. 앱 코드에서 뽑은 화면 · 버튼 연결과 점검(끊긴 길 · 갈 수 없는 화면). 앱 주소 뒤에 `/flowmap`. 화면을 고친 뒤 `npm run flowmap`으로 다시 만들어요 |
| `영상/` | 실제 앱을 눌러 녹화한 흐름 영상 3편과 보기 페이지 `CURATIO_흐름영상.html` |
| `logo/` | 브랜드 정체성 문서 2종. `curatio-brand-identity.html`(청록, 지금 앱 색상)과 `curatio-brand-identity-new-icon.html`(새 아이콘 · 블루) |
| `CURATIO_테스트_수정_보고.html` | 사용자 테스트와 수정 내역 |
| `CURATIO_출시가정_단점보고.html` | 출시를 가정한 단점 테스트 결과(54건)와 그 뒤 고친 17가지 |

## 실행

```bash
cd app-polished
npm install
npm run dev      # http://localhost:5173
npm run check    # 계산 로직 검사 (logic.check.js)
npm run build
```

화면 오른쪽의 테스트 패널(좁은 화면에서는 ⚙ 버튼)로 데모 사용자 전환 · 예외 상황 만들기를 합니다.
`의견 남기기` 버튼으로 목업에 대한 의견을 받습니다. 둘 다 배포 주소에서도 보이고, 주소에 `?app`을 붙이면 앱만 보입니다.
