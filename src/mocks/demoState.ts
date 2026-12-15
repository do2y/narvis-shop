import "server-only";

import { DEMO_ACCOUNTS, type DemoAccount } from "@/features/auth/demoAccounts";

/**
 * 데모 상태 — 로그인 역할과 판매자 작업 결과를 **쿠키에** 둔다.
 *
 * 서버 메모리에 두지 않는 이유: Vercel 은 요청마다 다른 인스턴스가 받을 수 있어
 * 모듈 변수에 넣은 상태는 다음 요청에서 사라진다. 쿠키는 브라우저가 들고 다니므로
 * 인스턴스와 무관하게 이어지고, 방문자끼리 상태가 섞이지도 않는다.
 *
 * 전부 httpOnly 다 — 실제 AT·RT 쿠키와 같은 조건이라야 FE 의 인증 흐름(쿠키를 못 읽으니
 * me 로 판정한다)이 실서버 때와 똑같이 검증된다. JS 에서 읽을 수 있게 만들면
 * 목에서만 통과하는 지름길이 생긴다.
 */

export const ROLE_COOKIE = "narvis_demo_role";
export const SELLER_COOKIE = "narvis_demo_seller";

export type DemoRole = DemoAccount["role"];

/** 판매자 초안 유효시간 — 이 안에 승인하지 않으면 만료로 처리한다 */
export const DRAFT_TTL_MS = 10 * 60 * 1000;

/** 쿠키 4KB 한도 안에 머물도록 보관 개수를 묶는다 */
const MAX_CREATED = 8;
const MAX_CONSUMED = 16;

export interface CreatedProduct {
  productId: string;
  name: string;
  price: number;
  originalPrice: number;
  stockQuantity: number;
  category: string;
  /** 이미지 실루엣 키 — data URI 전체를 쿠키에 담지 않으려고 키만 둔다 */
  shape: string;
  createdAt: string;
}

export interface PendingDraft {
  draftId: string;
  /** 초안 템플릿 순번 — 승인 시 어떤 상품을 만들지 결정한다 */
  template: number;
  issuedAt: number;
}

export interface SellerState {
  /** 서버가 유효하다고 보는 초안은 하나뿐이다 — 새 초안이 나오면 이전 것은 무효 */
  pending: PendingDraft | null;
  /** 이미 처리(승인·무효화)된 draftId — 재승인을 서버에서도 거절하기 위한 기록 */
  consumed: string[];
  created: CreatedProduct[];
  /** draftId·productId 발급용 일련번호 */
  seq: number;
}

export const EMPTY_SELLER_STATE: SellerState = {
  pending: null,
  consumed: [],
  created: [],
  seq: 0,
};

// ── 쿠키 입출력 ──

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const key = part.slice(0, i).trim();
    if (key) out[key] = part.slice(i + 1).trim();
  }
  return out;
}

export function readRole(cookies: Record<string, string>): DemoRole | null {
  const v = cookies[ROLE_COOKIE];
  return v === "USER" || v === "SELLER" ? v : null;
}

export function readSellerState(cookies: Record<string, string>): SellerState {
  const raw = cookies[SELLER_COOKIE];
  if (!raw) return EMPTY_SELLER_STATE;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    // 형식이 어긋난 쿠키(이전 버전·수동 편집)는 버리고 빈 상태로 시작한다
    if (!parsed || !Array.isArray(parsed.created) || !Array.isArray(parsed.consumed)) {
      return EMPTY_SELLER_STATE;
    }
    return {
      pending: parsed.pending ?? null,
      consumed: parsed.consumed,
      created: parsed.created,
      seq: Number(parsed.seq) || 0,
    };
  } catch {
    return EMPTY_SELLER_STATE;
  }
}

/**
 * Set-Cookie 한 줄. 세션 쿠키(만료 없음)로 둔다 — 새로고침에는 유지되고 브라우저를
 * 닫으면 데모가 처음 상태로 돌아간다.
 *
 * Secure 는 https 요청일 때만 붙인다. 로컬 `npm run start` 는 http 라 Secure 를 달면
 * 브라우저가 저장하지 않아 로그인이 안 된다(프록시의 dev 쿠키 완화와 같은 이유).
 */
function cookieLine(name: string, value: string, secure: boolean, clear = false): string {
  const attrs = ["Path=/", "HttpOnly", "SameSite=Lax"];
  if (secure) attrs.push("Secure");
  if (clear) attrs.push("Max-Age=0");
  return `${name}=${value}; ${attrs.join("; ")}`;
}

export function roleCookie(role: DemoRole, secure: boolean): string {
  return cookieLine(ROLE_COOKIE, role, secure);
}

export function sellerStateCookie(state: SellerState, secure: boolean): string {
  const trimmed: SellerState = {
    ...state,
    consumed: state.consumed.slice(-MAX_CONSUMED),
    created: state.created.slice(0, MAX_CREATED),
  };
  const value = Buffer.from(JSON.stringify(trimmed), "utf8").toString("base64url");
  return cookieLine(SELLER_COOKIE, value, secure);
}

/** 로그아웃·역할 전환 — 역할과 판매자 작업 결과를 함께 지운다 */
export function clearDemoCookies(secure: boolean): string[] {
  return [
    cookieLine(ROLE_COOKIE, "", secure, true),
    cookieLine(SELLER_COOKIE, "", secure, true),
  ];
}

export function findDemoAccount(email: unknown, password: unknown): DemoAccount | null {
  return (
    DEMO_ACCOUNTS.find((a) => a.email === email && a.password === password) ?? null
  );
}
