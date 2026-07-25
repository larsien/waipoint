# wAIpoint

> **토큰은 비싸다. 설명하지 말고 가리켜라.**

[![npm](https://img.shields.io/npm/v/waipoint)](https://www.npmjs.com/package/waipoint)
[![license](https://img.shields.io/npm/l/waipoint)](LICENSE)

*패키지 id: `waipoint` — 브랜드 표기는 **wAIpoint**. npm은 배포 완료, Flutter·Compose는
pub.dev·Maven Central 배포 전까지 소스에서 설치.*
*[English](README.md)*

실행 중인 앱에서 UI 요소를 가리키면 `Name @ file:line`이 클립보드에 담긴다.
그대로 AI 코딩 에이전트에 붙여넣으면 끝 — 스크린샷도, DOM 덤프도, "헤더 아래
왼쪽 버튼" 같은 설명도 필요 없다.

```
hover + C 키     →  ┌────────────────────────────────────────────────┐
                    │ PricingCard @ src/components/PricingCard.tsx:6 │  ✓ Copied
                    └────────────────────────────────────────────────┘
AI에 붙여넣기    →  에이전트가 정확한 파일의 정확한 줄을 연다. 툴 호출 한 번.
```

다른 인스펙터는 컨텍스트를 복사한다. wAIpoint는 그 자리를 레퍼런스로 대체한다.

- **코드 수정 없음** — 레퍼런스는 빌드 타임에 주입 (dev 전용)
- **디버그/개발 빌드 전용**이 기본, 릴리스 빌드는 그대로 (`force` 옵션이 있지만 경로는 항상 프로젝트 상대 경로)
- **바이브 코더용** — Claude Code 스킬이 함께 설치돼, 에이전트가 검색 대신 레퍼런스를 바로 연다

## 빠른 시작

```bash
npx waipoint init   # 프로젝트 종류 감지, 설치, Claude Code 스킬 추가
```

수동 설정:

### Vite + React (또는 모든 JSX)

```bash
pnpm add -D waipoint
```

```ts
// vite.config.ts — waipoint()가 react()보다 앞에 와야 한다
import waipoint from 'waipoint/vite'
export default defineConfig({
  plugins: [waipoint(), react()],
})
```

순서가 중요하다. 둘 다 `enforce: 'pre'`라서 react()가 먼저 돌면 라인 번호가 밀린다.

### Vue + Vite

```ts
// vite.config.ts
import waipoint from 'waipoint/vite'
export default defineConfig({
  plugins: [waipoint(), vue()],
})
```

Vue SFC는 프로젝트에 이미 있는 `vue/compiler-sfc`로 파싱한다. 추가 설치 없고,
컴파일러 버전이 앱의 Vue 버전과 항상 일치한다.

### Next.js (Turbopack / webpack)

```js
// next.config.mjs
import { withWaipoint } from 'waipoint/next'
export default withWaipoint(nextConfig)
```

래퍼 하나로 두 번들러 모두 커버. Turbopack에는 클라이언트 엔트리 훅이 없어서
오버레이는 `instrumentation-client.ts`에서 로드된다 — `npx waipoint init`이 이
파일을 만들어 주고, `npx waipoint doctor`가 누락 여부를 알려준다. (이 파일이
없어도 `"use client"` 모듈이 하나라도 있는 앱이면 오버레이는 로드된다.)

### Svelte + Vite

Vite 설정은 위와 동일. 트랜스폼 자체가 필요 없다 — Svelte dev 모드가 이미 소스
위치를 기록하고, 오버레이가 그걸 읽는다.

### Flutter

아직 pub.dev 미배포 — path/git 의존성으로 사용:

```yaml
# pubspec.yaml
dependencies:
  waipoint:
    path: ../waipoint/packages/flutter   # 또는 git 의존성
```

```dart
runApp(WaipointOverlay(child: MyApp()));  // 디버그 빌드 전용, 릴리스에선 no-op
```

### Android (Jetpack Compose)

아직 Maven Central 미배포. 배포 설정은 돼 있으므로
(`io.github.larsien:waipoint-android`), 첫 릴리스 전까지는 `packages/android`에서
`./gradlew publishToMavenLocal`로 로컬 Maven 캐시에 설치하고 저장소에
`mavenLocal()`을 추가하거나, 프로젝트를 직접 의존한다. 릴리스 빌드용 no-op
아티팩트가 따로 있다:

```kotlin
// build.gradle.kts
debugImplementation(project(":waipoint-android"))
releaseImplementation(project(":waipoint-android-noop"))
```

```kotlin
setContent { Waipoint { App() } }
```

## 제거하기

wAIpoint가 추가한 것 중 소스에 남는 건 없다. `data-wp` 속성은 빌드 중에 주입될
뿐 파일로 기록되지 않는다. 제거 = 설치 과정을 되돌리기.

### 웹

```bash
pnpm remove waipoint
rm -rf .claude/skills/waipoint
rm -f instrumentation-client.ts src/instrumentation-client.ts   # waipoint init이 만든 경우만
```

그다음 Vite plugins 배열에서 `waipoint()`를 빼거나, Next 설정의 래퍼를 풀면 된다
(`export default nextConfig`). 원래 쓰던 `instrumentation-client` 파일이 있었다면
파일째 지우지 말고 `import 'waipoint/overlay'` 줄만 지운다.

오버레이가 사이트별로 기억하는 값은 하나, 코너 리본 숨김 여부다. 콘솔에서
`localStorage.removeItem('waipoint-ribbon-concealed')`로 지우거나, 그냥 둬도 된다
— 패키지가 사라지면 아무 영향 없다.

### Flutter

`pubspec.yaml`에서 `waipoint` 항목 삭제, 앱 루트에서 import와
`WaipointOverlay(...)` 래퍼 제거, `flutter pub get`.

### Android (Compose)

`app/build.gradle.kts`에서 의존성 두 줄 삭제, 루트 컴포저블 래퍼 해제
(`setContent { App() }`). 로컬 Maven 캐시에 설치했다면
`rm -rf ~/.m2/repository/io/github/larsien`로 정리.

## 사용법

### 웹 (데스크탑)

| 입력 | 동작 |
|---|---|
| 요소에 hover | 즉시 외곽선 표시 |
| hover 중 **C** | `Name @ file:line` 복사 + "✓ Copied" 표시 |
| 마우스 안 움직이고 **C** 다시 | 커서 아래 겹친 다음 요소로 순환 복사 |
| 마우스 이동 | 버블 사라짐 |
| hover 중 ↑/↓ | 부모/자식 요소 선택 (미리보기 표시) |
| Esc | 닫기 |
| Ctrl/Cmd+Shift+W 또는 코너 리본 클릭 | waipoint on/off 토글 |
| 코너 리본 우클릭 | 리본 숨김/표시 (숨겨도 그 자리에 있음 — 코너에 hover하면 35% 불투명도로 다시 나타난다. 사이트별로 기억되므로 직접 지우려면 `localStorage.removeItem('waipoint-ribbon-concealed')`) |

복사 키는 설정 가능: `waipoint({ copyKey: 'x' })` (한 글자 또는 `'F9'` 같은
`KeyboardEvent.code`). 입력창 타이핑은 절대 가로채지 않고, Cmd/Ctrl+C도 그대로 둔다.

### 웹 (터치)

500ms 롱프레스 → 버블 표시 → 버블 탭하면 복사.

### Flutter

플랫폼이 아니라 입력 장치를 따라간다 — 한 번 감싸면 알아서 적응:

- **마우스 (데스크탑 / PC의 Flutter Web)**: hover로 위젯 외곽선, **C**로 복사,
  **C** 다시 누르면 겹친 위젯 순환. Cmd/Ctrl+Shift+W로 토글
- **터치 (모바일 / 폰의 Flutter Web)**: 500ms 롱프레스면 즉시 복사, 우상단 코너
  (DEBUG 배너) 더블탭으로 토글

포인터·키보드 이벤트를 소비하지 않고 관찰만 한다 — 앱 자체 제스처와 단축키는
그대로 동작 (디버그 전용 트레이드오프).

### Compose

500ms 롱프레스 → 즉시 복사, "✓ Copied" 버블은 알아서 사라짐. 우상단 코너
더블탭으로 토글.

## 동작 원리

| 플랫폼 | 메커니즘 |
|---|---|
| React / JSX | 빌드 타임 babel 트랜스폼이 host 요소에 `data-wp="Name@file:line"` 주입 (React 19가 `_debugSource`를 제거해서, 빌드 타임 주입만이 버전에 안 흔들리는 경로) |
| Vue | 프로젝트의 `vue/compiler-sfc`로 SFC 템플릿을 파싱해 `data-wp`를 인라인 삽입 — 라인 번호가 밀리지 않는다 |
| Svelte | Svelte dev 모드가 붙여 두는 `__svelte_meta.loc`를 읽음 |
| Flutter | `--track-widget-creation` (디버그 기본값) + `WidgetInspectorService` 생성 위치 |
| Compose | 컴파일러 `SourceInformation` (디버그 기본값)을 롱프레스 시점에 `ui-tooling-data`로 읽음 |

## 레퍼런스가 컨텍스트보다 나은 이유

추정이 아니라 실측. `benchmark/run.mjs`가 동일한 편집 태스크 5개를 `claude -p`에
두 번 준다 — 한 번은 말로 설명, 한 번은 wAIpoint 레퍼런스로 — `examples/vite-react`
대상으로 돌려서 올바른 파일에 도달하기까지의 비용을 기록한다. 태스크 5개 중앙값,
두 조건 모두 5/5 성공:

| 타겟팅 방식 | 입력 토큰 | 완료까지 턴 |
|---|---:|---:|
| 자연어 설명 | 321,048 | 6 |
| **wAIpoint 레퍼런스** | **191,363** | **3** |
| **차이** | **−129,685 (−40%)** | **절반** |

절대값은 조심해서 읽어야 한다. 측정 머신의 Claude Code 설정(CLAUDE.md, 플러그인,
스킬)이 로드하는 양이 포함돼 있고, 이건 두 조건에 동일하게 얹힌다. 인용할 값은
차이 쪽이고, 이건 **UI 타겟팅 비용만**이지 전체 코딩 토큰이 아니다.
`node benchmark/run.mjs`로 재현 가능 (실제 API 토큰 소모, `benchmark/results.json` 생성).

## 로드맵

완료: React/JSX · Vue · Svelte · Next (Turbopack + webpack) · Flutter ·
Jetpack Compose.

여기서 진행 예정: vanilla DOM · 테스트 셀렉터용 시맨틱 별칭
(`waipoint="pricing.buy"`).

**기여 환영 (가장 필요한 영역):** Android XML Views · React Native · SwiftUI ·
브라우저 확장. 각각 독립된 플랫폼 어댑터다 — 오버레이 UX와 레퍼런스 포맷은 이미
정해져 있어서, 포팅은 대부분 "그 플랫폼이 이미 알고 있는 소스 위치를 찾아서 다시
읽어오는" 일이다.

## 기여하기

기여를 환영한다. 위의 네이티브 플랫폼이 가장 가치가 크다. 포팅에 필요한 건 세
가지고, 기존 패키지들이 각각의 작동하는 예시다:

1. **소스 위치** — 플랫폼이 디버그 빌드에서 기록해 두는 것. `packages/android`는
   Compose의 `SourceInformation`을, `packages/flutter`는 위젯 생성 위치를,
   `packages/web`은 빌드 타임에 주입한 값을 읽는다
2. **히트 테스트** — 포인터 위치에서 소스 위치를 가진 가장 안쪽 요소 찾기
3. **동일한 UX** — 마우스가 있으면 hover + **C** (다시 누르면 순환), 터치면 500ms
   롱프레스. `Name @ file:line`을 클립보드에 복사하고, 알아서 사라지는 버블로
   확인. 디버그 빌드 전용이고 릴리스 빌드는 건드리지 않는다

같은 플랫폼을 두 사람이 중복 포팅하지 않도록, 코드를 많이 쓰기 전에 이슈부터
열어 달라. 버그 리포트와 문서 수정도 똑같이 환영.

저장소 구조: `packages/web` (npm, `pnpm test`), `packages/flutter`
(`flutter test`), `packages/android`
(`./gradlew :waipoint-android:testDebugUnitTest`), 수동 확인용 `examples/*`,
토큰 측정용 `benchmark/`.

## v1 범위 밖

CSS 편집기, QA 어노테이션, 스크린샷 분석, 콘솔/네트워크 캡처, 내장 AI 챗,
프로덕션 원격 디버깅.

## 라이선스

MIT
