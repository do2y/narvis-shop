import { describe, expect, it } from "vitest";

import { DEMO_ACCOUNTS } from "@/features/auth/demoAccounts";
import {
  DRAFT_TTL_MS,
  EMPTY_SELLER_STATE,
  parseCookies,
  readSellerState,
  ROLE_COOKIE,
  SELLER_COOKIE,
  sellerStateCookie,
} from "./demoState";
import { resolveMock, SELLER_TICKET } from "./handlers";
import { sellerTurn } from "./sellerChatScript";

const buyer = DEMO_ACCOUNTS.find((a) => a.role === "USER")!;
const seller = DEMO_ACCOUNTS.find((a) => a.role === "SELLER")!;

function call(
  method: string,
  pathname: string,
  opts: { cookies?: Record<string, string>; body?: unknown; search?: string } = {},
) {
  return resolveMock({
    method,
    pathname,
    search: new URLSearchParams(opts.search ?? ""),
    origin: "https://demo.test",
    cookies: opts.cookies ?? {},
    body: opts.body,
    secure: true,
  });
}

/** Set-Cookie 줄들을 브라우저처럼 적용한 결과 쿠키 */
function applyCookies(jar: Record<string, string>, lines: string[] = []) {
  const next = { ...jar };
  for (const line of lines) {
    const [pair] = line.split(";");
    const [name, value] = [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)];
    if (/Max-Age=0/.test(line)) delete next[name];
    else next[name] = value;
  }
  return next;
}

function eventsOf(frames: { type: string; data: unknown }[]) {
  return frames.map((f) => f.type);
}

function draftIdOf(frames: { type: string; data: unknown }[]): string {
  const draft = frames.find((f) => f.type === "draft");
  return (draft?.data as { draftId: string }).draftId;
}

function actionOf(frames: { type: string; data: unknown }[]) {
  return frames.find((f) => f.type === "action")?.data as { type: string; productId: string } | undefined;
}

describe("데모 인증", () => {
  it("체험 계정만 로그인되고, 역할 쿠키는 httpOnly·Secure 다", () => {
    const res = call("POST", "/api/auth/login", { body: { email: seller.email, password: seller.password } });
    expect(res?.status).toBe(200);
    expect((res?.body as { data: { member: { role: string } } }).data.member.role).toBe("SELLER");
    const roleLine = res?.setCookies?.find((l) => l.startsWith(`${ROLE_COOKIE}=SELLER`));
    expect(roleLine).toMatch(/HttpOnly/);
    expect(roleLine).toMatch(/Secure/);

    const wrong = call("POST", "/api/auth/login", { body: { email: seller.email, password: "x" } });
    expect(wrong?.status).toBe(401);
    expect((wrong?.body as { error: { code: string } }).error.code).toBe("AUTH_LOGIN_FAILED");
  });

  it("쿠키가 없으면 me·refresh 는 AUTH_REQUIRED, 있으면 역할을 돌려준다", () => {
    expect((call("GET", "/api/auth/me")?.body as { error: { code: string } }).error.code).toBe("AUTH_REQUIRED");
    expect(call("POST", "/api/auth/refresh")?.status).toBe(401);

    const jar = { [ROLE_COOKIE]: "USER" };
    expect((call("GET", "/api/auth/me", { cookies: jar })?.body as { data: { role: string } }).data.role).toBe("USER");
    expect(call("POST", "/api/auth/refresh", { cookies: jar })?.status).toBe(200);
  });

  it("판매자 API 는 판매자만 — 비로그인 401, 구매자 403", () => {
    expect(call("GET", "/api/seller/products")?.status).toBe(401);
    expect(call("GET", "/api/seller/products", { cookies: { [ROLE_COOKIE]: "USER" } })?.status).toBe(403);
    expect(call("GET", "/api/seller/products", { cookies: { [ROLE_COOKIE]: "SELLER" } })?.status).toBe(200);
    expect(call("POST", "/api/chat/seller/sessions", { cookies: { [ROLE_COOKIE]: "USER" } })?.status).toBe(403);
  });

  it("목이 모르는 요청은 null — 호출부가 백엔드로 넘기지 않고 501 로 막는다", () => {
    expect(call("POST", "/api/orders", { cookies: { [ROLE_COOKIE]: "USER" } })).toBeNull();
    expect(call("GET", "/api/unknown/path")).toBeNull();
    expect(call("POST", "/api/auth/signup")?.status).toBe(501);
  });

  it("구매자 마이페이지 조회는 빈 목록(로그인 필요)", () => {
    const jar = { [ROLE_COOKIE]: "USER" };
    expect(call("GET", "/api/orders")?.status).toBe(401);
    expect((call("GET", "/api/orders", { cookies: jar })?.body as { data: { content: unknown[] } }).data.content).toEqual([]);
    expect((call("GET", "/api/addresses", { cookies: jar })?.body as { data: { addresses: unknown[] } }).data.addresses).toEqual([]);
    expect((call("GET", "/api/profile/graph", { cookies: jar })?.body as { data: { exists: boolean } }).data.exists).toBe(false);
  });
});

describe("판매자 상품 등록 — 초안·승인", () => {
  const now = Date.UTC(2026, 11, 15, 3, 0, 0);

  it("등록 요청 → 초안, 승인 → 등록 완료 이벤트와 목록 재조회 신호", () => {
    const issued = sellerTurn(EMPTY_SELLER_STATE, { message: "러닝용 물병 상품 등록해줘" }, now);
    expect(eventsOf(issued.frames)).toEqual(
      expect.arrayContaining(["meta", "progress", "token", "draft", "done"]),
    );
    const draftId = draftIdOf(issued.frames);
    expect(issued.nextState?.pending?.draftId).toBe(draftId);

    const confirmed = sellerTurn(issued.nextState!, { action: "confirm", draftId }, now + 1000);
    expect(actionOf(confirmed.frames)?.type).toBe("PRODUCT_UPDATED");
    expect(confirmed.frames.at(-1)).toMatchObject({ type: "done", data: { panel: "refresh" } });
    expect(confirmed.nextState?.created).toHaveLength(1);
    expect(confirmed.nextState?.pending).toBeNull();
  });

  it("같은 초안을 두 번 승인해도 상품은 한 번만 만들어진다", () => {
    const issued = sellerTurn(EMPTY_SELLER_STATE, { message: "상품 등록" }, now);
    const draftId = draftIdOf(issued.frames);
    const first = sellerTurn(issued.nextState!, { action: "confirm", draftId }, now);
    const second = sellerTurn(first.nextState!, { action: "confirm", draftId }, now);
    expect(actionOf(second.frames)?.type).toBe("PRODUCT_UPDATE_FAILED");
    expect(second.nextState?.created).toHaveLength(1);
  });

  it("취소(카드 닫기)는 서버 호출이 없고, 새 초안이 나오면 이전 초안은 승인할 수 없다", () => {
    const a = sellerTurn(EMPTY_SELLER_STATE, { message: "상품 등록" }, now);
    const oldId = draftIdOf(a.frames);
    // 카드를 닫고 다시 요청 — 서버는 새 초안만 유효하게 본다
    const b = sellerTurn(a.nextState!, { message: "다른 상품 등록해줘" }, now);
    const stale = sellerTurn(b.nextState!, { action: "confirm", draftId: oldId }, now);
    expect(actionOf(stale.frames)?.type).toBe("PRODUCT_UPDATE_FAILED");
    expect(stale.nextState?.created).toHaveLength(0);
  });

  it("유효시간이 지난 초안은 등록하지 않는다", () => {
    const issued = sellerTurn(EMPTY_SELLER_STATE, { message: "상품 등록" }, now);
    const late = sellerTurn(
      issued.nextState!,
      { action: "confirm", draftId: draftIdOf(issued.frames) },
      now + DRAFT_TTL_MS + 1,
    );
    expect(actionOf(late.frames)?.type).toBe("PRODUCT_UPDATE_FAILED");
    expect(late.nextState?.created).toHaveLength(0);
  });

  it("등록한 상품이 쿠키를 거쳐 상품 목록 맨 위에 보이고, 탭 개수도 반영된다", () => {
    const issued = sellerTurn(EMPTY_SELLER_STATE, { message: "상품 등록" }, now);
    const confirmed = sellerTurn(issued.nextState!, { action: "confirm", draftId: draftIdOf(issued.frames) }, now);
    const created = actionOf(confirmed.frames)!;

    // 새로고침 = 쿠키만 들고 다시 조회
    const jar = applyCookies({ [ROLE_COOKIE]: "SELLER" }, [sellerStateCookie(confirmed.nextState!, true)]);
    const before = call("GET", "/api/seller/products", { cookies: { [ROLE_COOKIE]: "SELLER" } });
    const after = call("GET", "/api/seller/products", { cookies: jar });
    type Page = { data: { content: { productId: string }[]; tabCounts: { ALL: number } } };
    expect((after?.body as Page).data.content[0].productId).toBe(created.productId);
    expect((after?.body as Page).data.tabCounts.ALL).toBe((before?.body as Page).data.tabCounts.ALL + 1);
  });

  it("로그아웃·다른 역할 로그인 시 판매자 작업 결과가 지워진다", () => {
    const state = { ...EMPTY_SELLER_STATE, seq: 3 };
    const jar = { [ROLE_COOKIE]: "SELLER", [SELLER_COOKIE]: parseCookies(sellerStateCookie(state, true))[SELLER_COOKIE] };

    const loggedOut = applyCookies(jar, call("POST", "/api/auth/logout", { cookies: jar })?.setCookies);
    expect(loggedOut).toEqual({});

    const switched = applyCookies(
      jar,
      call("POST", "/api/auth/login", { cookies: jar, body: { email: buyer.email, password: buyer.password } })?.setCookies,
    );
    expect(switched).toEqual({ [ROLE_COOKIE]: "USER" });
    expect(readSellerState(switched)).toEqual(EMPTY_SELLER_STATE);
  });

  it("판매자 세션은 판매자 전용 티켓을 준다 — SSE 라우트가 이것으로 채널을 가른다", () => {
    const res = call("POST", "/api/chat/seller/sessions", { cookies: { [ROLE_COOKIE]: "SELLER" } });
    expect((res?.body as { data: { streamTicket: string; llmSseUrl: string } }).data).toMatchObject({
      streamTicket: SELLER_TICKET,
      llmSseUrl: "https://demo.test/api/mock-chat/stream",
    });
  });
});
