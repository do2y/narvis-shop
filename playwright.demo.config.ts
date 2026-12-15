import { defineConfig, devices } from "@playwright/test";

/**
 * 데모 배포(Vercel, MOCK_API=1) 재현 테스트 — `npm run test:e2e:demo`.
 *
 * 기본 E2E(playwright.config.ts)와 따로 두는 이유: 그쪽은 MOCK_API 를 **꺼야** 테스트
 * 백엔드가 세션 발급을 조종할 수 있다. 이쪽은 반대로 Next 내장 목이 전부를 받아야 한다.
 *
 * 빌드는 MOCK_API 없이 하고 실행할 때만 켠다 — 목 스위치가 빌드에 굳지 않고 런타임에
 * 읽힌다는 것(로그인 화면의 데모 버튼 포함)을 이 순서 자체가 검증한다.
 * 그래서 빌드는 여기(webServer.env 가 빌드에도 실린다)가 아니라 npm 스크립트가 먼저 한다.
 *
 * API_PROXY_TARGET 을 닫힌 포트로 둔다 — 목이 놓친 요청이 백엔드로 새면 연결 거부로
 * 드러나고, 실제 서버에는 닿지 않는다(목 모드는 원래 501 로 막아야 한다).
 */
export default defineConfig({
  testDir: "./e2e-demo",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000/healthz",
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      MOCK_API: "1",
      API_PROXY_TARGET: "http://127.0.0.1:9",
      NEXT_PUBLIC_API_BASE_URL: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
