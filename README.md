# my-budget
혼자 쓰는 아이폰용 가계부 웹앱. 

작업 순서와 규칙은 CLAUDE.md를 먼저 읽으세요.

## 실행
```
npm ci
npm run dev        # 개발
npm test           # 계산 테스트
npm run build      # 타입 검사와 빌드
npm run e2e        # 화면 흐름 (WebKit, 빌드 뒤에. 없으면 E2E_BROWSER=chromium)
```
main에 올라가면 GitHub Actions가 검사하고 GitHub Pages에 배포합니다.
