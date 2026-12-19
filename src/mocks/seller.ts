import "server-only";

import type {
  SellerOrder,
  SellerOrderPage,
  SellerOrderTab,
  SellerProduct,
  SellerProductPage,
  SellerProductTab,
  SellerSummary,
} from "@/features/seller/types";
import type { SellerDraft } from "@/shared/types/chat/seller";
import {
  DRAFT_TTL_MS,
  type CreatedProduct,
  type SellerState,
} from "./demoState";
import { MOCK_PRODUCTS, productImage } from "./fixtures";

/**
 * 판매자 데모 데이터 — 대시보드·상품·주문 목록과 상품 등록 초안.
 *
 * 타입은 features/seller/types.ts 와 shared/types/chat/seller.ts 를 그대로 쓴다.
 * 계약 타입으로 묶어 두면 화면 쪽 타입이 바뀔 때 목이 컴파일 단계에서 같이 깨진다.
 *
 * 기준 상품은 구매자 목(MOCK_PRODUCTS)과 같은 것을 쓴다 — 판매자 화면과 쇼핑몰 화면에
 * 서로 다른 상품이 보이면 데모가 한 서비스처럼 보이지 않는다.
 */

const KST = "+09:00";

function isoDaysAgo(days: number, now = Date.now()): string {
  const d = new Date(now - days * 86_400_000);
  // 계약은 +09:00 오프셋 ISO 문자열이다. 초 단위까지만 맞추면 화면 표기에 충분하다.
  const kst = new Date(d.getTime() + 9 * 3_600_000);
  return `${kst.toISOString().slice(0, 19)}${KST}`;
}

// ── 상품 목록 ──

/** 기본 상품 — 재고·판매량만 판매자 관점으로 덧붙인다. 품절·숨김을 하나씩 섞어 탭이 비지 않게 한다 */
function baseProducts(now: number): SellerProduct[] {
  return MOCK_PRODUCTS.slice(0, 8).map((p, i) => {
    const stockQuantity = i === 2 ? 0 : 12 + ((i * 37) % 140);
    const status = i === 5 ? "HIDDEN" : "ON_SALE";
    return {
      productId: p.productId,
      name: p.name,
      imageUrl: p.imageUrl,
      category: p.categoryName,
      price: p.price,
      originalPrice: p.originalPrice,
      stockQuantity,
      displayedSalesCount: 40 + ((i * 131) % 900),
      status,
      displayStatus: status === "HIDDEN" ? "HIDDEN" : stockQuantity === 0 ? "SOLD_OUT" : "ON_SALE",
      createdAt: isoDaysAgo(30 + i * 3, now),
      updatedAt: isoDaysAgo(2 + i, now),
    };
  });
}

function toSellerProduct(c: CreatedProduct, index: number): SellerProduct {
  return {
    productId: c.productId,
    name: c.name,
    imageUrl: productImage(c.shape, index),
    category: c.category,
    price: c.price,
    originalPrice: c.originalPrice,
    stockQuantity: c.stockQuantity,
    displayedSalesCount: 0,
    status: "ON_SALE",
    displayStatus: "ON_SALE",
    createdAt: c.createdAt,
    updatedAt: c.createdAt,
  };
}

export function sellerProducts(
  state: SellerState,
  search: URLSearchParams,
  now = Date.now(),
): SellerProductPage {
  // 방금 등록한 상품이 맨 위에 보이도록 앞에 둔다(기본 정렬이 최신순)
  const all = [...state.created.map(toSellerProduct), ...baseProducts(now)];

  const tabCounts: Record<SellerProductTab, number> = {
    ALL: all.length,
    ON_SALE: all.filter((p) => p.displayStatus === "ON_SALE").length,
    SOLD_OUT: all.filter((p) => p.displayStatus === "SOLD_OUT").length,
    HIDDEN: all.filter((p) => p.displayStatus === "HIDDEN").length,
  };

  const status = search.get("status") as SellerProductTab | null;
  const filtered = status && status !== "ALL" ? all.filter((p) => p.displayStatus === status) : all;

  const sort = search.get("sort") ?? "latest";
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "sales") return b.displayedSalesCount - a.displayedSalesCount;
    if (sort === "stock") return a.stockQuantity - b.stockQuantity;
    if (sort === "price") return b.price - a.price;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return { ...paginate(sorted, search), tabCounts };
}

// ── 주문 목록 ──

const ORDER_SEED: { status: SellerOrder["status"]; claim: SellerOrder["claimStatus"]; product: number }[] = [
  { status: "ORDERED", claim: null, product: 0 },
  { status: "ORDERED", claim: null, product: 3 },
  { status: "SHIPPING", claim: null, product: 1 },
  { status: "DELIVERED", claim: null, product: 4 },
  { status: "CONFIRMED", claim: null, product: 0 },
  { status: "DELIVERED", claim: "RETURN_REQUESTED", product: 6 },
];

const RECIPIENTS = ["김하늘", "이도윤", "박서준", "최지우", "정민서", "한유진"];

function orderTabOf(o: SellerOrder): Exclude<SellerOrderTab, "ALL"> {
  if (o.claimStatus || o.status === "CANCELLED" || o.status === "RETURNED") return "CLAIM";
  if (o.status === "CONFIRMED") return "DELIVERED";
  return o.status;
}

export function sellerOrders(search: URLSearchParams, now = Date.now()): SellerOrderPage {
  const all: SellerOrder[] = ORDER_SEED.map((seed, i) => {
    const p = MOCK_PRODUCTS[seed.product];
    return {
      orderId: String(7001 + i),
      orderNo: `ORD-DEMO-${String(i + 1).padStart(4, "0")}`,
      orderedAt: isoDaysAgo(i, now),
      recipientName: RECIPIENTS[i % RECIPIENTS.length],
      paymentMethod: "MOCK_CARD",
      myItemsAmount: p.price * (1 + (i % 2)),
      myItemCount: 1 + (i % 2),
      representativeProduct: {
        productId: p.productId,
        name: p.name,
        imageUrl: p.imageUrl,
        optionName: "기본",
      },
      status: seed.status,
      claimStatus: seed.claim,
    };
  });

  const tabCounts: Record<SellerOrderTab, number> = {
    ALL: all.length,
    ORDERED: 0,
    SHIPPING: 0,
    DELIVERED: 0,
    CLAIM: 0,
  };
  for (const o of all) tabCounts[orderTabOf(o)] += 1;

  const status = search.get("status") as SellerOrderTab | null;
  const filtered = status && status !== "ALL" ? all.filter((o) => orderTabOf(o) === status) : all;
  return { ...paginate(filtered, search), tabCounts };
}

// ── 대시보드 ──

export function sellerSummary(state: SellerState, now = Date.now()): SellerSummary {
  const products = [...state.created.map(toSellerProduct), ...baseProducts(now)];
  const lowStock = products.filter((p) => p.stockQuantity < 30);
  const day = (offset: number) => isoDaysAgo(offset, now).slice(0, 10);
  const trend = [412000, 538000, 476000, 621000, 590000, 702000, 684000];

  return {
    period: { from: day(0), to: day(0) },
    orderStatus: {
      counts: { ORDERED: 2, SHIPPING: 1, DELIVERED: 2, CONFIRMED: 1, CANCELLED: 0, RETURNED: 0 },
      activeTotal: 6,
      avgDeliveryDays: 2.1,
    },
    today: {
      sales: 684000,
      orderCount: 9,
      avgOrderValue: 76000,
      activeVisitors: 37,
      salesChangeRate: -2.6,
      orderCountChangeRate: 12.5,
      avgOrderValueChangeRate: null,
    },
    salesTrend: {
      total: trend.reduce((a, b) => a + b, 0),
      points: trend.map((sales, i) => ({ date: day(trend.length - 1 - i), sales })),
    },
    lowStock: {
      threshold: 30,
      count: lowStock.length,
      items: lowStock.slice(0, 5).map((p) => ({
        productId: p.productId,
        name: p.name,
        imageUrl: p.imageUrl,
        stockQuantity: p.stockQuantity,
        optionId: null,
        optionName: null,
      })),
    },
    aiAttribution: { totalSales: 4023000, aiSales: 1287000, directSales: 2736000, aiShare: 32 },
  };
}

// ── 상품 등록 초안 ──

interface DraftTemplate {
  name: string;
  price: number;
  originalPrice: number;
  stockQuantity: number;
  categoryPath: string;
  shape: string;
  summary: string;
  description: string;
}

/** 등록 요청마다 차례로 돌아가며 쓴다 — 같은 상품만 반복 등록되면 목록 반영이 눈에 띄지 않는다 */
const DRAFT_TEMPLATES: DraftTemplate[] = [
  {
    name: "트레일 하이드레이션 보틀 750ml",
    price: 18900,
    originalPrice: 24000,
    stockQuantity: 80,
    categoryPath: "스포츠/레저 > 러닝 > 물병",
    shape: "bottle",
    summary: "한 손으로 여닫는 원터치 캡과 미끄럼 방지 그립의 러닝용 보틀",
    description: "BPA 프리 트라이탄 소재로 가볍고, 750ml 용량이라 하프 코스까지 충분해요.",
  },
  {
    name: "경량 퀼팅 패딩 베스트",
    price: 59000,
    originalPrice: 79000,
    stockQuantity: 40,
    categoryPath: "아우터 > 베스트 > 패딩 베스트",
    shape: "padding",
    summary: "얇은 충전재로 레이어드하기 좋은 간절기 베스트",
    description: "파우치에 접어 넣을 수 있는 패커블 구조이고, 생활 방수 원단을 썼어요.",
  },
  {
    name: "논슬립 요가 매트 6mm",
    price: 32000,
    originalPrice: 32000,
    stockQuantity: 60,
    categoryPath: "스포츠/레저 > 요가 > 매트",
    shape: "mat",
    summary: "양면 논슬립 패턴으로 땀에도 밀리지 않는 6mm 매트",
    description: "TPE 단일 소재라 냄새가 적고, 스트랩이 함께 들어 있어요.",
  },
];

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

function draftFromTemplate(draftId: string, t: DraftTemplate, tone: number): SellerDraft {
  const discountRate =
    t.originalPrice > t.price ? Math.round((1 - t.price / t.originalPrice) * 100) : 0;
  const leaf = t.categoryPath.split(" > ").at(-1) ?? t.categoryPath;
  return {
    draftId,
    op: "create",
    productId: null,
    changes: [
      { field: "name", before: "", after: t.name },
      { field: "price", before: "", after: t.price },
      { field: "originalPrice", before: "", after: t.originalPrice },
      { field: "stockQuantity", before: "", after: t.stockQuantity },
      { field: "category", before: "", after: leaf },
      { field: "description", before: "", after: t.description },
    ],
    summary: `'${t.name}' 신규 등록`,
    preview: {
      title: t.name,
      imageUrl: productImage(t.shape, tone),
      imagePlaceholder: false,
      priceText: won(t.price),
      originalPriceText: discountRate > 0 ? won(t.originalPrice) : null,
      discountRate,
      stockText: `${t.stockQuantity}개`,
      categoryPath: t.categoryPath,
      summary: t.summary,
      description: t.description,
      sections: [
        {
          kind: "source",
          title: "초안 근거",
          items: ["요청하신 상품 설명", "같은 카테고리 상위 상품의 가격대"],
        },
        {
          kind: "warning",
          title: "승인 전 확인",
          items: ["카테고리는 등록 후 변경할 수 없어요.", "데모 환경이라 실제 판매로 이어지지 않아요."],
        },
      ],
    },
  };
}

/**
 * 새 초안 발급. 이전 미승인 초안은 무효로 돌린다 —
 * 계약상 수정 턴마다 새 draftId 가 나오고 이전 것은 서버가 무효화한다(SellerDraft.draftId 주석).
 */
export function issueDraft(
  state: SellerState,
  now = Date.now(),
): { state: SellerState; draft: SellerDraft } {
  const seq = state.seq + 1;
  const draftId = `demo-draft-${seq}`;
  const template = state.created.length % DRAFT_TEMPLATES.length;
  const consumed = state.pending ? [...state.consumed, state.pending.draftId] : state.consumed;
  return {
    state: { ...state, seq, consumed, pending: { draftId, template, issuedAt: now } },
    draft: draftFromTemplate(draftId, DRAFT_TEMPLATES[template], seq),
  };
}

export type ConfirmOutcome =
  | { ok: true; product: CreatedProduct }
  | { ok: false; reason: "ALREADY_PROCESSED" | "EXPIRED" | "UNKNOWN_DRAFT" };

/**
 * 초안 승인. 서버 쪽 중복 방지는 여기서 한다 — FE 도 승인 상태로 재전송을 막지만,
 * 목이 같은 draftId 를 두 번 받아 상품을 두 번 만들면 FE 의 방어를 검증할 수 없다.
 */
export function confirmDraft(
  state: SellerState,
  draftId: string,
  now = Date.now(),
): { state: SellerState; outcome: ConfirmOutcome } {
  if (state.consumed.includes(draftId)) {
    return { state, outcome: { ok: false, reason: "ALREADY_PROCESSED" } };
  }
  const pending = state.pending;
  if (!pending || pending.draftId !== draftId) {
    return { state, outcome: { ok: false, reason: "UNKNOWN_DRAFT" } };
  }
  if (now - pending.issuedAt > DRAFT_TTL_MS) {
    return {
      state: { ...state, pending: null, consumed: [...state.consumed, draftId] },
      outcome: { ok: false, reason: "EXPIRED" },
    };
  }

  const t = DRAFT_TEMPLATES[pending.template] ?? DRAFT_TEMPLATES[0];
  const product: CreatedProduct = {
    productId: `demo-${state.seq}`,
    name: t.name,
    price: t.price,
    originalPrice: t.originalPrice,
    stockQuantity: t.stockQuantity,
    category: t.categoryPath.split(" > ").at(-1) ?? t.categoryPath,
    shape: t.shape,
    createdAt: isoDaysAgo(0, now),
  };
  return {
    state: {
      ...state,
      pending: null,
      consumed: [...state.consumed, draftId],
      created: [product, ...state.created],
    },
    outcome: { ok: true, product },
  };
}

// ── 공용 ──

/** 0-base page·size 쿼리로 자른다. 계약 기본 크기를 모르는 화면도 있어 20 을 기본으로 둔다 */
export function paginate<T>(items: T[], search: URLSearchParams) {
  const page = Math.max(0, Number(search.get("page")) || 0);
  const size = Math.max(1, Number(search.get("size")) || 20);
  return {
    content: items.slice(page * size, page * size + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / size)),
  };
}
