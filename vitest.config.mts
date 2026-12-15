import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * 유닛 테스트 설정 (Next 공식 가이드: docs/01-app/02-guides/testing/vitest.md).
 *
 * 이 앱은 Turbopack 으로 빌드하지만 Vitest 는 실행 시점에만 자체 변환기를 쓰므로
 * 빌드 파이프라인과 무관하다.
 *
 * .mts 확장자인 이유: 이 프로젝트는 package.json 에 type:module 이 없어
 * .ts 설정 파일이 CommonJS 로 로드돼 경고가 난다.
 *
 * @vitejs/plugin-react 는 넣지 않았다 — babel 8 을 요구해 기존 의존성과 충돌한다.
 * 컴포넌트 렌더 테스트에도 필요 없다: JSX 는 Vite 내장 변환기(esbuild)가 tsconfig 의
 * `jsx: react-jsx` 를 따라 처리한다(2026-10-31 MessageList 렌더로 확인). 플러그인이 주는 건
 * Fast Refresh 등 개발 서버 기능이라 테스트와 무관하다.
 */
export default defineConfig({
  resolve: {
    // tsconfig 의 @/* 별칭을 그대로 쓴다(Vite 내장 — 별도 플러그인 불필요)
    tsconfigPaths: true,
    // server-only 는 react-server 조건에서만 빈 모듈로 풀리고 그 밖에서는 import 즉시 throw 한다.
    // 테스트 실행기는 그 조건을 쓰지 않으므로 Next 서버와 같은 빈 모듈로 연결한다 —
    // 목 핸들러(mocks/) 같은 서버 전용 모듈을 단위 테스트하기 위해서다. 실제 빌드의
    // 클라이언트 번들 차단은 Next 가 따로 하므로 이 설정과 무관하게 유지된다.
    alias: {
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    // 기본은 node. DOM(저장소·window 이벤트·렌더)이 필요한 파일만 첫 줄에
    // `// @vitest-environment jsdom`을 단다. 전부 jsdom이던 시절에는 파일마다
    // 환경 준비에 약 5초가 들었고, Windows에서 기본 병렬(코어 수만큼 워커)로 돌리면
    // 워커 초기화가 경합해 40개 파일이 전부 시작도 못 하고 실패했다(2026-12-14 확인).
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // 테스트 간 mock 이 새는 것을 막는다
    restoreMocks: true,
  },
});
