import "server-only";

import { buyerClaims, buyerOrders, buyerProfileGraph, DEMO_ADDRESSES, DEMO_WISHLIST } from "./buyer";
import { mockChatList } from "./chatScript";
import {
  clearDemoCookies,
  findDemoAccount,
  readRole,
  readSellerState,
  roleCookie,
  type DemoRole,
} from "./demoState";
import {
  mockBrand,
  mockCart,
  mockCategories,
  mockPopular,
  mockProductDetail,
  mockRecommended,
  mockReviews,
} from "./fixtures";
import { sellerOrders, sellerProducts, sellerSummary } from "./seller";

/**
 * 목 라우팅 — 경로를 픽스처에 연결한다.
 *
 * 프록시(app/api/[...path]/route.ts)와 SSR 조회(shared/api/server.ts)가 `MOCK_API=1` 일 때만 부른다.
 * 여기서 처리하지 않는 경로는 `null` 이고, **호출부가 501 로 막는다** — 목 모드에서
 * 실제 백엔드로 새어 나가는 요청은 없다(2026-12 데모 정리 때 바꿨다. 그전에는 null 이면
 * 백엔드로 프록시했는데, 서버가 내려간 지금은 그 요청이 5초씩 매달리다 500 이 될 뿐이다).
 *
 * 응답은 **봉투로 감싼다**(`{success, data}`) — client.ts 인터셉터가 벗기는 형태라
 * 감싸지 않으면 화면이 `data` 를 못 찾는다.
 */

export interface MockRequest {
  method: string;
  pathname: string;
  search: URLSearchParams;
  /**
   * 요청 오리진 — 채팅 세션의 llmSseUrl 을 **절대 URL** 로 만들기 위해서만 쓴다.
   * 상대경로로 두면 판매자 리포트가 깨진다: reportsApi 가 그 값에 new URL() 을 걸어
   * origin 을 취하는데, 상대경로는 파싱되지 않아 REPORT_ENDPOINT_UNRESOLVED 로 떨어진다.
   * SSR 조회처럼 오리진을 모르는 호출부는 생략한다(채팅은 브라우저에서만 시작한다).
   */
  origin?: string;
  /** 요청 쿠키 — 데모 로그인 역할·판매자 작업 결과가 여기 있다. SSR 조회는 비워 둔다 */
  cookies?: Record<string, string>;
  /** JSON body(있을 때만). 로그인처럼 body 로 분기하는 경로만 본다 */
  body?: unknown;
  /** https 요청 여부 — 쿠키 Secure 속성 결정용 */
  secure?: boolean;
}

export interface MockResult {
  status: number;
  body: unknown;
  /** 응답에 실을 Set-Cookie 줄들 */
  setCookies?: string[];
}

function ok(data: unknown, setCookies?: string[]): MockResult {
  return { status: 200, body: { success: true, data }, setCookies };
}

function fail(status: number, code: string, message: string, setCookies?: string[]): MockResult {
  return { status, body: { success: false, error: { code, message } }, setCookies };
}

/** 목이 흉내 내지 않는 요청 — 백엔드로 넘기지 않고 이 응답으로 끝낸다 */
export function notSupported(method: string, pathname: string): MockResult {
  return fail(
    501,
    "MOCK_NOT_SUPPORTED",
    `데모에서는 지원하지 않는 기능이에요. (${method} ${pathname})`,
  );
}

const MEMBERS: Record<DemoRole, { id: string; email: string; nickname: string; role: DemoRole }> = {
  USER: { id: "1", email: "buyer@demo.narvis.shop", nickname: "체험 구매자", role: "USER" },
  SELLER: { id: "2", email: "seller@demo.narvis.shop", nickname: "체험 판매자", role: "SELLER" },
};

const SHOPPING_SESSION_ID = "mock-session-0001";
const SELLER_SESSION_ID = "mock-seller-session-0001";
/** SSE 라우트가 이 값으로 채널을 가른다 — 실서버도 채널·신원을 body 가 아니라 티켓에서 읽는다 */
export const SELLER_TICKET = "mock-ticket-seller";
export const SHOPPING_TICKET = "mock-ticket";

export function resolveMock(req: MockRequest): MockResult | null {
  const { method, search, origin = "", cookies = {}, body, secure = false } = req;
  const path = req.pathname.replace(/\/+$/, "");
  const role = readRole(cookies);
  const num = (key: string, fallback: number) => {
    const raw = Number(search.get(key));
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  };

  /**
   * 인증 판정 — 실서버의 401 규약(code 2종)을 따른다.
   * 데모 쿠키는 만료가 없으므로 AUTH_TOKEN_EXPIRED 는 내지 않고 AUTH_REQUIRED 만 쓴다.
   */
  const requireRole = (needed?: DemoRole): MockResult | null => {
    if (!role) return fail(401, "AUTH_REQUIRED", "로그인이 필요합니다.");
    if (needed && role !== needed) return fail(403, "ACCESS_DENIED", "접근 권한이 없습니다.");
    return null;
  };

  // --- 상품 ---
  if (method === "GET" && path === "/api/products/popular") {
    return ok(mockPopular(num("size", 12)));
  }
  if (method === "GET" && path === "/api/products/recommended") {
    return ok(mockRecommended());
  }
  if (method === "GET" && path === "/api/products/recent") {
    return ok(mockPopular(4));
  }
  if (method === "GET" && path === "/api/categories") {
    return ok(mockCategories());
  }

  const reviewMatch = path.match(/^\/api\/products\/([^/]+)\/reviews$/);
  if (method === "GET" && reviewMatch) {
    return ok(mockReviews(Number(search.get("page") ?? 0) || 0));
  }

  const detailMatch = path.match(/^\/api\/products\/([^/]+)$/);
  if (method === "GET" && detailMatch) {
    return ok(mockProductDetail(detailMatch[1]));
  }

  const brandMatch = path.match(/^\/api\/brands\/([^/]+)$/);
  if (method === "GET" && brandMatch) {
    return ok(mockBrand(brandMatch[1]));
  }

  // --- 장바구니 ---
  // 변경(담기·수량·삭제)은 상태를 들고 있지 않다. 목의 목적이 화면 캡처라
  // 조회 결과만 고정으로 내려주고, 변경은 성공으로 응답해 흐름이 막히지 않게 한다.
  if (method === "GET" && path === "/api/cart") {
    return ok(mockCart());
  }
  if (path === "/api/cart/items" || path.startsWith("/api/cart/items/")) {
    return ok(mockCart());
  }

  // --- 채팅 ---
  // 세션 발급 응답의 llmSseUrl 로 목 SSE 라우트를 내려준다.
  // streamChat 은 이 값을 그대로 POST 하므로 클라이언트 코드는 손대지 않는다.
  // 티켓 재발급·세션 승계도 같은 세션을 돌려준다 — 목은 만료를 흉내 내지 않는다
  const session = (sessionId: string, streamTicket: string) =>
    ok({
      sessionId,
      ttlSeconds: 600,
      streamTicket,
      ticketTtlSeconds: 60,
      llmSseUrl: `${origin}/api/mock-chat/stream`,
    });

  if (method === "POST" && path === "/api/chat/seller/sessions") {
    return requireRole("SELLER") ?? session(SELLER_SESSION_ID, SELLER_TICKET);
  }
  if (method === "POST" && path === "/api/chat/tickets") {
    const sessionId = (body as { sessionId?: unknown } | undefined)?.sessionId;
    if (sessionId === SELLER_SESSION_ID) {
      return requireRole("SELLER") ?? session(SELLER_SESSION_ID, SELLER_TICKET);
    }
    return session(SHOPPING_SESSION_ID, SHOPPING_TICKET);
  }
  if (
    method === "POST" &&
    (path === "/api/chat/sessions" || /^\/api\/chat\/sessions\/[^/]+\/claim$/.test(path))
  ) {
    return session(SHOPPING_SESSION_ID, SHOPPING_TICKET);
  }
  // CH-5 — products.ready 뒤 화면이 목록을 따로 조회한다(경로 B)
  const chatListMatch = path.match(/^\/api\/chat\/lists\/([^/]+)$/);
  if (method === "GET" && chatListMatch) {
    return ok(mockChatList(chatListMatch[1]));
  }

  // --- 인증 ---
  // 데모 계정(features/auth/demoAccounts.ts) 둘만 받는다. 상태는 httpOnly 쿠키 —
  // FE 는 실서버 때처럼 쿠키를 못 읽고 me 응답으로 역할을 판정한다.
  if (method === "POST" && path === "/api/auth/login") {
    const { email, password } = (body ?? {}) as { email?: unknown; password?: unknown };
    const account = findDemoAccount(email, password);
    if (!account) {
      return fail(
        401,
        "AUTH_LOGIN_FAILED",
        "데모에서는 화면 아래의 체험 계정으로만 로그인할 수 있어요",
      );
    }
    // 로그인마다 판매자 작업 결과를 비운다 — 역할을 바꿔 들어왔을 때 이전 체험이 남지 않게
    return ok({ member: MEMBERS[account.role] }, [
      ...clearDemoCookies(secure),
      roleCookie(account.role, secure),
    ]);
  }
  if (method === "POST" && path === "/api/auth/refresh") {
    // 성공 자체가 "AT 가 심겼다"는 신호다(body 는 보지 않는다 — client.ts)
    return role ? ok(null) : fail(401, "AUTH_REQUIRED", "로그인이 필요합니다.");
  }
  if (method === "GET" && path === "/api/auth/me") {
    return role ? ok(MEMBERS[role]) : fail(401, "AUTH_REQUIRED", "로그인이 필요합니다.");
  }
  if (method === "POST" && path === "/api/auth/logout") {
    // 멱등 — 쿠키가 없어도 성공(실서버 명세와 같다)
    return ok(null, clearDemoCookies(secure));
  }
  if (method === "POST" && path === "/api/auth/signup") {
    return fail(501, "MOCK_NOT_SUPPORTED", "데모에서는 회원가입 대신 체험 계정을 이용해 주세요");
  }

  // --- 판매자 ---
  if (method === "GET" && path.startsWith("/api/seller/")) {
    const denied = requireRole("SELLER");
    if (denied) return denied;
    const state = readSellerState(cookies);
    if (path === "/api/seller/summary") return ok(sellerSummary(state));
    if (path === "/api/seller/products") return ok(sellerProducts(state, search));
    if (path === "/api/seller/orders") return ok(sellerOrders(search));
  }

  // --- 구매자(로그인 필요) ---
  // 조회만 받는다. 쓰기(주문·배송지 등록·리뷰·취향 수정)는 아래 null → 501 로 떨어진다.
  if (method === "GET") {
    const buyerGet = (data: () => unknown) => requireRole() ?? ok(data());
    if (path === "/api/orders") return buyerGet(() => buyerOrders(search));
    if (path === "/api/claims") return buyerGet(() => buyerClaims(search));
    if (path === "/api/addresses") return buyerGet(() => ({ addresses: DEMO_ADDRESSES }));
    if (path === "/api/profile/graph") return buyerGet(buyerProfileGraph);
  }

  // --- 찜 ---
  if (method === "GET" && path === "/api/wishlist") {
    return ok({ items: DEMO_WISHLIST });
  }

  // --- 수집 ---
  // 배경 작업이라 실패해도 화면에 영향은 없지만, 콘솔이 지저분해지지 않게 200 으로 받는다.
  if (method === "POST" && path.startsWith("/api/events")) {
    return ok({ accepted: true });
  }

  return null;
}
