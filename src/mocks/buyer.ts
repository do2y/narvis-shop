import "server-only";

import type { Address } from "@/shared/types/address";
import type { WishlistProduct } from "@/shared/types/wishlist";
import type { Claim, Order } from "@/features/mypage/types";
import type { ProfileGraph } from "@/features/mypage/preferences/types";
import { paginate } from "./seller";

/**
 * 구매자 데모 데이터 — 로그인 후 마이페이지 화면들이 쓰는 조회 응답.
 *
 * **지금은 전부 비어 있다**(2026-12 1차: 판매자 승인 흐름 우선). 화면은 각자의 빈 상태
 * 안내를 보여 준다. 예시를 넣을 때는 아래 배열에 항목만 추가하면 된다 —
 * 응답 조립(페이지네이션·봉투)은 handlers.ts 가 이 배열에서 파생하므로 건드릴 필요가 없다.
 *
 * 배열을 계약 타입으로 선언해 두는 이유: 예시를 채우는 순간 필드 누락·오타가
 * 컴파일 에러로 잡힌다. 화면에서만 깨지는 목 데이터를 막기 위한 것이다.
 */

export const DEMO_ORDERS: Order[] = [];
export const DEMO_CLAIMS: Claim[] = [];
export const DEMO_ADDRESSES: Address[] = [];
export const DEMO_WISHLIST: WishlistProduct[] = [];

export function buyerOrders(search: URLSearchParams) {
  return paginate(DEMO_ORDERS, search);
}

export function buyerClaims(search: URLSearchParams) {
  return paginate(DEMO_CLAIMS, search);
}

/**
 * 취향 그래프 — 신규 회원 상태(exists:false)로 내려준다.
 * 계약상 오류가 아니라 200 이고, 화면은 빈 안내와 개인화 스위치를 보여 준다.
 */
export function buyerProfileGraph(): ProfileGraph {
  return {
    userId: 1,
    exists: false,
    markdown: null,
    generatedAt: null,
    graphVersion: "demo-v1",
    personalization: { enabled: true },
    edges: [],
  };
}
