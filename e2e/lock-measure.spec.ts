import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

import type { Page } from "@playwright/test";

import {
  ok,
  useGuestShoppingDefaults as applyGuestDefaults,
} from "./support/apiMock";
import { expect, test } from "./support/fixtures";

/**
 * 측정(회귀 테스트 아님) — 멀티탭이 세션 캐시가 빈 상태로 동시에 첫 전송을 할 때
 * 테스트 백엔드에 도착한 CH-1 세션 발급 요청 수.
 *
 * 실행: LOCK_MEASURE=1 npx playwright test e2e/lock-measure.spec.ts
 *   - LOCK_MEASURE 없이는 전부 skip — 기본 E2E 실행에 120회가 끼지 않게 한다.
 *   - LOCK_MEASURE_OUT: 회차별 JSONL 경로(기본 test-results/lock-measure.jsonl)
 *
 * 조건(제품 코드 수정 없이 addInitScript 로만 바꾼다):
 *   locks    — 현재 코드 그대로(navigator.locks 사용)
 *   nolock   — navigator.locks = undefined + 대체 경로의 300ms 대기를 0ms 로 바꿈
 *              (sessionCoordinator.withLock 의 `setTimeout(r, ELECTION_WAIT_MS)` — 지연값이
 *               정확히 300 인 setTimeout 만 0 으로 바꾼다. /chat 에 다른 300ms 타이머가 없음을 grep 으로
 *               확인했고, 회차마다 치환 횟수를 기록해 탭당 1회였는지 본다)
 *   fallback — navigator.locks = undefined 만(300ms 대기 경로)
 *
 * 경쟁 만들기:
 *   - 같은 BrowserContext 의 페이지 N 개(localStorage·Web Locks·BroadcastChannel 공유)
 *   - 전송 직전 세션 캐시(localStorage) 제거 후 모든 탭에서 비었는지 확인
 *   - 모든 탭이 같은 벽시계 시각에 전송 버튼을 누른다(Node 와 브라우저가 같은 기계 시계)
 *   - CH-1 응답을 SESSION_DELAY_MS 만큼 붙잡아 둔다 — 발급 왕복이 로컬에서 수 ms 라 지연이 없으면
 *     첫 탭이 다른 탭의 진입 전에 캐시를 심어 경쟁이 생기지 않는다
 *
 * ⚠️ 테스트 백엔드는 발급마다 **다른 sessionId** 를 준다(e2e-session-1, -2, …). 실제 CH-1 은 멱등이라
 * 같은 신원이면 같은 값을 준다 — 여기선 "탭이 누구의 발급 결과를 썼는가"를 보기 위한 계측 장치다.
 */

type Condition = "locks" | "nolock" | "fallback";

const ENABLED = !!process.env.LOCK_MEASURE;
const ROUNDS = Number(process.env.LOCK_MEASURE_ROUNDS ?? 20);
const OUT = process.env.LOCK_MEASURE_OUT ?? "test-results/lock-measure.jsonl";
const SESSION_DELAY_MS = 500;
const CACHE_KEY = "jarvis:chat:session:SHOPPING"; // sessionCoordinator.keyFor
const CONDITIONS: Condition[] = ["locks", "nolock", "fallback"];
const TAB_COUNTS = [2, 4];

/** addInitScript 본문 — 페이지 스크립트보다 먼저 실행된다 */
function instrument(condition: Condition) {
  const w = window as unknown as {
    __e2eSetTimeout: typeof setTimeout;
    __e2eZeroed: number;
  };
  // 동기화 타이머는 치환 전 원본을 쓴다(우연히 300ms 가 되어 치환되지 않게)
  w.__e2eSetTimeout = window.setTimeout.bind(window);
  w.__e2eZeroed = 0;
  if (condition === "locks") return;
  Object.defineProperty(Navigator.prototype, "locks", {
    configurable: true,
    get: () => undefined,
  });
  if (condition === "nolock") {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      if (timeout === 300) {
        w.__e2eZeroed++;
        return original(handler, 0, ...args);
      }
      return original(handler, timeout, ...args);
    }) as typeof setTimeout;
  }
}

function chatForm(page: Page) {
  return page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "전송" }) });
}

interface SseBody {
  sessionId: string;
  threadId: string;
  message: string;
}

for (const condition of CONDITIONS) {
  for (const tabs of TAB_COUNTS) {
    for (let round = 1; round <= ROUNDS; round++) {
      test(`lock-measure ${condition} tabs=${tabs} round=${round}`, async ({
        context,
        sse,
        api,
      }) => {
        test.skip(!ENABLED, "LOCK_MEASURE=1 일 때만 실행하는 측정");
        test.setTimeout(60_000);

        applyGuestDefaults(api, { llmSseUrl: sse.streamUrl });
        // CH-1 — 도착 시각을 남기고 SESSION_DELAY_MS 뒤 발급마다 다른 sessionId 로 응답
        let issued = 0;
        const arrivals: number[] = [];
        api.on("POST", /^\/api\/chat\/sessions$/, async () => {
          const n = ++issued;
          arrivals.push(Date.now());
          await new Promise((r) => setTimeout(r, SESSION_DELAY_MS));
          return ok({
            sessionId: `e2e-session-${n}`,
            ttlSeconds: 600,
            streamTicket: `e2e-ticket-${n}`,
            ticketTtlSeconds: 60,
            llmSseUrl: sse.streamUrl,
          });
        });

        await context.addInitScript(instrument, condition);

        const pages: Page[] = [];
        for (let i = 0; i < tabs; i++) {
          const p = i === 0 ? context.pages()[0] ?? (await context.newPage()) : await context.newPage();
          pages.push(p);
        }
        for (const p of pages) await p.goto("/chat");

        // 전제 확인 — 어긋나면 환경 실패(결과로 세지 않음)
        const messages = pages.map((_, i) => `탭${i + 1} 동시 전송 r${round}`);
        for (const [i, p] of pages.entries()) {
          const box = chatForm(p).getByRole("textbox");
          await box.fill(messages[i]);
          // 버튼 활성화 = 입력이 React 상태에 반영됨 = 하이드레이션 끝
          await expect(chatForm(p).getByRole("button", { name: "전송" })).toBeEnabled();
          const hasLocks = await p.evaluate(() => typeof navigator.locks !== "undefined");
          expect(hasLocks, "조건별 navigator.locks 상태").toBe(condition === "locks");
        }
        await pages[0].evaluate((k) => localStorage.removeItem(k), CACHE_KEY);
        for (const p of pages) {
          expect(await p.evaluate((k) => localStorage.getItem(k), CACHE_KEY), "시작 전 캐시 비어 있음").toBeNull();
        }
        expect(issued, "전송 전 발급 0").toBe(0);

        // 동시 전송 — 모든 탭이 같은 벽시계 시각에 클릭
        const fireAt = Date.now() + 400;
        const firedAt = await Promise.all(
          pages.map((p) =>
            p.evaluate(
              (t) =>
                new Promise<number>((resolve) => {
                  const w = window as unknown as { __e2eSetTimeout: typeof setTimeout };
                  w.__e2eSetTimeout(() => {
                    const btn = document.querySelector<HTMLButtonElement>(
                      'form button[aria-label="전송"]',
                    );
                    const at = Date.now();
                    btn?.click();
                    resolve(at);
                  }, Math.max(0, t - Date.now()));
                }),
              fireAt,
            ),
          ),
        );

        // SSE 요청이 탭 수만큼 오기를 기다린다 — 안 오면 그 사실을 기록
        let error: string | null = null;
        try {
          await expect.poll(() => sse.requests.length, { timeout: 10_000 }).toBe(tabs);
        } catch {
          error = `SSE 요청 ${sse.requests.length}/${tabs}`;
        }

        // 도착한 스트림마다 응답을 주고, 탭 화면에 닿았는지 본다
        const streams = [];
        for (let i = 0; i < sse.requests.length; i++) streams.push(await sse.nextStream());
        for (const s of streams) {
          const body = s.request.body as SseBody;
          s.open();
          s.send("token", { text: `응답-${body.message}` });
          s.send("done", { finishReason: "stop" });
          s.end();
        }
        const perTab = [];
        for (const [i, p] of pages.entries()) {
          const req = sse.requests.find((r) => (r.body as SseBody).message === messages[i]);
          let rendered = false;
          if (req) {
            rendered = await p
              .getByText(`응답-${messages[i]}`)
              .waitFor({ timeout: 5_000 })
              .then(() => true, () => false);
          }
          const zeroed = await p.evaluate(
            () => (window as unknown as { __e2eZeroed: number }).__e2eZeroed,
          );
          perTab.push({
            tab: i + 1,
            sessionId: req ? (req.body as SseBody).sessionId : null,
            sseArrived: !!req,
            rendered,
            zeroedTimers: zeroed,
          });
        }
        // 발급 응답이 모두 끝난 뒤의 발급 수(지연 중 늦게 도착한 요청까지 포함)
        await new Promise((r) => setTimeout(r, SESSION_DELAY_MS + 200));

        const sessionIds = perTab.map((t) => t.sessionId);
        const record = {
          condition,
          tabs,
          round,
          sessionDelayMs: SESSION_DELAY_MS,
          issueRequests: issued,
          ticketRequests: api.calls.filter((c) => c.path === "/api/chat/tickets").length,
          sessionIds,
          allSameSessionId: sessionIds.every((s) => s !== null && s === sessionIds[0]),
          sseConnectedTabs: perTab.filter((t) => t.sseArrived && t.rendered).length,
          clickSkewMs: Math.max(...firedAt) - Math.min(...firedAt),
          issueArrivalSpreadMs: arrivals.length ? Math.max(...arrivals) - Math.min(...arrivals) : null,
          issueArrivalOffsetsMs: arrivals.map((a) => a - Math.min(...firedAt)),
          perTab,
          unhandled: api.unhandled.map((c) => `${c.method} ${c.path}`),
          error,
        };
        mkdirSync(dirname(OUT), { recursive: true });
        appendFileSync(OUT, JSON.stringify(record) + "\n");
        console.log(
          `[lock-measure] ${condition} tabs=${tabs} r${round}: issue=${issued} same=${record.allSameSessionId} sse=${record.sseConnectedTabs}/${tabs} skew=${record.clickSkewMs}ms${error ? " ERROR " + error : ""}`,
        );
      });
    }
  }
}
