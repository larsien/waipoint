# wAIpoint

> **설명하지 말고, 가리켜라.**

[![npm](https://img.shields.io/npm/v/waipoint)](https://www.npmjs.com/package/waipoint)
[![pub](https://img.shields.io/pub/v/waipoint)](https://pub.dev/packages/waipoint)
[![license](https://img.shields.io/npm/l/waipoint)](LICENSE)

*패키지 id: `waipoint` — 브랜드 표기는 **wAIpoint**.*
*[English](README.md)*

**"그 버튼"에서 `PricingCard.tsx:6`까지, 키 하나.**

**커서 올리고. C. 붙여넣기.** 이게 제품 전부다. `Name @ file:line`이 클립보드에
담기고 그대로 AI 코딩 에이전트로 가면, 에이전트가 툴 호출 한 번으로 그 파일 그
줄을 연다 — 스크린샷도, DOM 덤프도, "헤더 아래 왼쪽 버튼" 같은 설명도 필요 없다.

![실행 중인 앱에서 요소에 hover하고 C를 눌러 소스 레퍼런스를 복사하는 화면](docs/demo.gif)

다른 인스펙터는 컨텍스트를 복사한다 — 마크업, 계산된 스타일, 스크린샷. wAIpoint는
주소를 복사한다. 동일한 편집 태스크 5개에서
[**입력 토큰 40% 감소, 턴 수 절반**](#레퍼런스가-컨텍스트보다-나은-이유).

## 무엇이 다른가

**엉뚱한 요소를 집어주지 않는다.** 인스펙터가 신뢰를 잃는 지점은 언제나 겹쳐 있는
요소다. **C**를 다시 누르면 바로 아래 요소를 *복사까지* 해준다 — 선택하고 나서
복사하는 과정이 없고, 누를 때마다 새 레퍼런스가 클립보드에 올라가며, 끝에 닿으면
처음으로 돌아온다. 겹친 스택에 원하는 게 아예 없으면 ↑/↓ (또는 버블 위에서 휠)로
부모·자식을 미리보기하며 이동한다.

**소스에는 아무것도 남지 않는다.** `data-wp`는 빌드 중에 주입될 뿐 파일로 기록되지
않는다. 제거 = 설치 과정을 되돌리기. 돌릴 codemod도, 나중에 걷어낼 속성도 없다.

**릴리스 빌드에 들어가지 않고, 그걸 확인할 수 있다.** Compose는 no-op 아티팩트가
따로 있고, Flutter는 `kDebugMode` 상수로 막아 트리 셰이커가 구현을 들어내며, 웹
플러그인은 `force`를 직접 주지 않는 한 프로덕션 빌드를 건너뛴다.
`packages/android/README.md`에 무엇이 살아남는지 보여주는 dex grep 명령이 있다.

**제스처 두 개, 플랫폼 여섯 개.** 마우스가 있으면 hover + **C**, 터치면 500ms
롱프레스. React/JSX · Vue · Svelte · Next · Flutter · Jetpack Compose가 모두 같게
동작한다. 상호작용이 플랫폼이 아니라 입력 장치를 따라가기 때문이다.

**에이전트가 이미 알아듣는다.** `npx waipoint init`이 Claude Code 스킬을 설치해서,
붙여넣은 레퍼런스를 검색 없이 그 파일 그 줄로 바로 연다.

## 지원 플랫폼

| 플랫폼 | 설치 | 상태 |
|---|---|---|
| React / JSX + Vite | `pnpm add -D waipoint` | 배포됨 |
| Vue SFC + Vite | `pnpm add -D waipoint` | 배포됨 |
| Svelte + Vite | `pnpm add -D waipoint` | 배포됨 — 트랜스폼 불필요 |
| Next.js (Turbopack **및** webpack) | `pnpm add -D waipoint` | 배포됨 |
| Flutter — 모바일·데스크탑·웹 | `flutter pub add waipoint` | 배포됨 |
| Jetpack Compose | `packages/android`에서 빌드 | Maven Central 대기 |
| vanilla DOM · React Native · SwiftUI · Android XML Views | — | [기여 환영](#기여하기) |

웹 프레임워크는 npm 패키지 하나로 전부 커버한다. 플러그인이 파일 종류에 맞는
트랜스폼을 알아서 고른다.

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

```bash
flutter pub add waipoint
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
| 마우스 안 움직이고 **C** 다시 | 커서 아래 스택의 *다음* 요소를 복사 — 누를 때마다 새로 복사되고, 끝에 닿으면 처음으로 |
| 마우스 이동 | 버블 사라짐 |
| hover 중 ↑/↓ | 부모로 올라가기 / 자식으로 되돌아오기 (미리보기만 — 복사는 **C**) |
| 버블 위에서 휠 | ↑/↓와 같은 부모·자식 이동. 페이지는 스크롤되지 않는다 |
| 버블 클릭 | 미리보기 중인 요소를 복사 |
| Esc | 닫기 |
| Ctrl/Cmd+Shift+W 또는 리본 클릭 | wAIpoint 끄기/켜기 — `waipoint off` 알림이 뜨고, 꺼진 동안 리본이 흐려진다 |
| 리본 우클릭 | 리본 자체를 감추기 |

리본은 우측 상단 모서리의 작은 대각선 **WAIPOINT** 태그다. 이게 조작부 전부다.
클릭하면 감지가 토글되고, 우클릭하면 태그가 자기 UI를 가릴 때 보이지 않게 된다.

감춘 리본도 그 자리에 그대로 있고 클릭도 된다 — 그 모서리에 hover하면 35%
불투명도로 다시 떠오르므로 언제든 찾을 수 있다. 이 선택은 사이트별로 기억되며,
직접 초기화하려면 콘솔에서
`localStorage.removeItem('waipoint-ribbon-concealed')`를 실행한다.

입력창 타이핑은 절대 가로채지 않고, Cmd/Ctrl+C도 그대로 둔다.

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

## 옵션

웹 전용 — Vite는 `waipoint(options)`, Next는 `withWaipoint(nextConfig, options)`.
Flutter·Compose 래퍼는 설정을 받지 않는다.

| 옵션 | 기본값 | 설명 |
|---|---|---|
| `copyKey` | `'c'` | 레퍼런스를 복사하는 키. 한 글자(`'x'`) 또는 `KeyboardEvent.code`(`'F9'`) |
| `force` | `false` | 프로덕션 빌드에서도 트랜스폼. 가리켜 보고 싶은 스테이징 환경용 — 사용자가 볼 수 있는 빌드에 레퍼런스를 넣는 유일한 설정 |
| `root` | `process.cwd()` | 경로를 상대화할 기준 루트. 빌드가 프로젝트 루트가 아닌 곳에서 돌 때 지정. 어느 쪽이든 절대 경로는 절대 나가지 않는다 |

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
