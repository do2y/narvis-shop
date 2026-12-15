import "server-only";

/**
 * 로컬 목 데이터 — 백엔드 없이 화면을 띄우기 위한 픽스처.
 *
 * 존재 이유: 백엔드가 내려간 상태에서도 모바일 화면 캡처·UI 작업이 되어야 한다.
 * `MOCK_API=1` 일 때만 프록시(app/api/[...path]/route.ts)가 이 데이터를 쓴다.
 *
 * 타입 계약은 실제 응답과 1:1 로 맞춘다 — 여기서 필드를 임의로 만들면
 * 화면이 목에서만 동작하고 실제 백엔드에서 깨진다.
 * - 인기/추천: features/home/types.ts (`PopularProduct` · `RecommendationResult`)
 * - 상세: features/product/types.ts (`ProductDetail`)
 * - 장바구니: shared/types/cart.ts (`Cart`)
 *
 * **id 는 전부 문자열이다**(2026-08-06 공통 규약). number 로 두면 64비트 값의
 * 끝자리가 조용히 바뀐다.
 */

/**
 * ⚠️ 사진으로 바꾸려면 여기가 아니라 각 상품의 `imageUrl` 을 고친다.
 *
 * 값은 `<img src>` 에 그대로 들어간다(ProductImage 는 next/image 가 아니라 네이티브 img 다)
 * — 그래서 외부 URL·`/public` 경로·data URI 무엇이든 되고 설정 변경도 필요 없다.
 *   외부 URL: "https://…/shoe.jpg"
 *   로컬 파일: "/mock-products/shoe.jpg"  (public/mock-products/shoe.jpg 로 두면 된다)
 *
 * 외부 URL 을 쓸 때 두 가지가 걸린다:
 * 1. 쇼핑몰 CDN 은 대개 Referer 를 검사해 외부 도메인에서의 요청을 막는다(핫링크 차단).
 *    로컬에서 보이던 것이 배포 후 전부 깨질 수 있다 — 배포본에서 반드시 다시 확인할 것.
 * 2. 로드 실패는 ProductImage 가 대체 화면으로 받아내므로 레이아웃은 안 무너진다.
 *
 * 아래 SVG 는 그 사진이 채워지기 전까지 자리를 지키는 기본값이다.
 *
 * 인라인 SVG 상품 이미지.
 *
 * 외부 이미지 호스트를 쓰지 않는 이유: 목의 목적이 "백엔드·네트워크 없이 화면이 뜨는 것"이라
 * 외부 URL 을 넣으면 오프라인에서 또 깨진다. ProductImage 의 실패 대체 화면이 뜨면
 * 캡처용으로 쓸 수 없다.
 */
/**
 * 상품 실루엣 모음 — 품목별 형태를 단순 도형으로 그린 것.
 *
 * 사진 대신 이걸 쓰는 이유는 저작권이다. 실제 상품 사진은 쇼핑몰·브랜드의 저작물이고,
 * 무료 사진 사이트의 상품 컷도 로고가 찍혀 있으면 상표 문제가 남는다(나이키 로고가
 * 선명한 컷을 실제로 받아 본 뒤 이 방식으로 정했다). 직접 그린 도형은 그 두 가지가 없다.
 */
const SILHOUETTES: Record<string, string> = {
  shoe: `<path d="M112 344 C112 330 120 322 136 319 L206 306 C222 303 234 295 246 283 L288 240 C300 228 316 226 328 236 L344 250 C358 262 374 270 392 274 L452 288 C476 294 490 310 490 332 L490 344 C490 352 484 358 476 358 L126 358 C118 358 112 352 112 344 Z" fill="#3F3B36" opacity=".82"/><path d="M112 348 L490 348 L490 368 C490 376 484 382 476 382 L126 382 C118 382 112 376 112 368 Z" fill="#2B2825" opacity=".9"/><path d="M252 288 L286 250 M278 302 L312 264 M304 314 L336 278" stroke="#F6F4F1" stroke-width="6" stroke-linecap="round" opacity=".5"/>`,
  hoodie: `<path d="M228 214 C228 194 250 178 300 178 C350 178 372 194 372 214 L410 232 C428 240 438 256 438 274 L438 322 C438 332 430 340 420 340 L404 340 L404 424 C404 434 396 442 386 442 L214 442 C204 442 196 434 196 424 L196 340 L180 340 C170 340 162 332 162 322 L162 274 C162 256 172 240 190 232 Z" fill="#413D38" opacity=".82"/><path d="M262 182 C262 208 276 224 300 224 C324 224 338 208 338 182" fill="none" stroke="#F6F4F1" stroke-width="6" opacity=".5"/><path d="M300 230 L300 300" stroke="#F6F4F1" stroke-width="5" stroke-linecap="round" opacity=".38"/>`,
  padding: `<path d="M232 190 L368 190 L410 214 C426 222 434 238 434 254 L434 428 C434 438 426 446 416 446 L184 446 C174 446 166 438 166 428 L166 254 C166 238 174 222 190 214 Z" fill="#413D38" opacity=".82"/><path d="M172 250 L428 250 M172 302 L428 302 M172 354 L428 354 M172 406 L428 406" stroke="#F6F4F1" stroke-width="4" opacity=".3"/><path d="M300 194 L300 446" stroke="#F6F4F1" stroke-width="5" opacity=".45"/><path d="M232 190 C232 214 250 228 268 228 L300 228" fill="none" stroke="#F6F4F1" stroke-width="5" opacity=".3"/>`,
  bag: `<path d="M214 300 L386 300 C398 300 408 310 409 322 L418 410 C420 426 407 440 391 440 L209 440 C193 440 180 426 182 410 L191 322 C192 310 202 300 214 300 Z" fill="#433F3A" opacity=".82"/><path d="M214 300 L386 300 L389 330 C390 342 381 352 369 352 L231 352 C219 352 210 342 211 330 Z" fill="#2E2B27" opacity=".45"/><path d="M226 302 L150 168" fill="none" stroke="#433F3A" stroke-width="12" opacity=".5" stroke-linecap="round"/><path d="M374 302 L450 168" fill="none" stroke="#433F3A" stroke-width="12" opacity=".5" stroke-linecap="round"/><path d="M150 168 C210 150 390 150 450 168" fill="none" stroke="#433F3A" stroke-width="12" opacity=".5" stroke-linecap="round"/><rect x="286" y="368" width="28" height="20" rx="4" fill="#F6F4F1" opacity=".42"/>`,
  mat: `<rect x="150" y="240" width="304" height="120" rx="60" fill="#443F3A" opacity=".8"/><ellipse cx="152" cy="300" rx="32" ry="60" fill="#2E2B27" opacity=".88"/><ellipse cx="152" cy="300" rx="14" ry="26" fill="#F6F4F1" opacity=".35"/><path d="M240 268 L240 332 M300 268 L300 332 M360 268 L360 332" stroke="#F6F4F1" stroke-width="4" opacity=".28" stroke-linecap="round"/>`,
  bottle: `<path d="M268 150 L332 150 L332 186 L344 196 C356 206 362 220 362 236 L362 430 C362 442 352 452 340 452 L260 452 C248 452 238 442 238 430 L238 236 C238 220 244 206 256 196 L268 186 Z" fill="#433F3A" opacity=".82"/><rect x="262" y="132" width="76" height="30" rx="8" fill="#2E2B27" opacity=".9"/><path d="M238 268 L362 268 M238 300 L362 300" stroke="#F6F4F1" stroke-width="4" opacity=".26"/><rect x="272" y="330" width="26" height="70" rx="13" fill="#F6F4F1" opacity=".28"/>`,
  denim: `<path d="M212 168 L388 168 L396 262 L378 448 C377 456 370 462 362 462 L326 462 C318 462 311 456 310 448 L300 330 L290 448 C289 456 282 462 274 462 L238 462 C230 462 223 456 222 448 L204 262 Z" fill="#413D38" opacity=".82"/><path d="M212 168 L388 168 L392 214 L208 214 Z" fill="#2E2B27" opacity=".55"/><path d="M300 218 L300 330" stroke="#F6F4F1" stroke-width="4" opacity=".3"/><rect x="232" y="232" width="44" height="34" rx="5" fill="none" stroke="#F6F4F1" stroke-width="4" opacity=".28"/><rect x="324" y="232" width="44" height="34" rx="5" fill="none" stroke="#F6F4F1" stroke-width="4" opacity=".28"/>`,
  earbuds: `<g transform="rotate(-18 232 300)"><ellipse cx="232" cy="268" rx="46" ry="50" fill="#433F3A" opacity=".82"/><path d="M214 306 C214 300 222 296 232 296 C242 296 250 300 250 306 L246 396 C246 406 240 412 232 412 C224 412 218 406 218 396 Z" fill="#433F3A" opacity=".82"/><ellipse cx="232" cy="266" rx="20" ry="22" fill="#F6F4F1" opacity=".42"/></g><g transform="rotate(14 372 322)"><ellipse cx="372" cy="290" rx="46" ry="50" fill="#403C37" opacity=".7"/><path d="M354 328 C354 322 362 318 372 318 C382 318 390 322 390 328 L386 418 C386 428 380 434 372 434 C364 434 358 428 358 418 Z" fill="#403C37" opacity=".7"/><ellipse cx="372" cy="288" rx="20" ry="22" fill="#F6F4F1" opacity=".38"/></g>`,
  brandmark: `<circle cx="300" cy="300" r="132" fill="none" stroke="#433F3A" stroke-width="16" opacity=".5"/><path d="M238 356 L300 236 L362 356" fill="none" stroke="#433F3A" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity=".62"/>`,
};

/**
 * 배경색 4종을 번갈아 쓴다. 한 색으로 통일하면 목록이 단조롭고,
 * 색을 많이 쓰면 카드가 저마다 튀어 상품이 아니라 배경이 먼저 보인다.
 */
const CANVAS = ["#F2F0ED", "#EDEAE6", "#F4F2EF", "#EAE7E2"];

/**
 * 인라인 SVG 상품 이미지.
 *
 * 외부 이미지 호스트를 쓰지 않는 이유: 목의 목적이 "백엔드·네트워크 없이 화면이 뜨는 것"이라
 * 외부 URL 을 넣으면 오프라인에서 또 깨진다. ProductImage 의 실패 대체 화면이 뜨면
 * 캡처용으로 쓸 수 없다.
 */
export function productImage(shape: string, tone = 0): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<rect width="600" height="600" fill="${CANVAS[tone % CANVAS.length]}"/>
${SILHOUETTES[shape] ?? ""}
</svg>`;
  // encodeURIComponent 로 감싼다 — base64 는 한글에서 btoa 가 터진다.
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface MockProduct {
  productId: string;
  name: string;
  brandId: string;
  brandName: string;
  categoryId: string;
  categoryName: string;
  imageUrl: string;
  /** 상세 갤러리. 생략하면 imageUrl 한 장만 쓴다 */
  detailImages?: string[];
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  summary: string;
  reason: string;
}

/** 목 상품 원본 — 목록·상세·장바구니가 전부 여기서 파생된다(값이 어긋나지 않게). */
export const MOCK_PRODUCTS: MockProduct[] = [
  {
    productId: "9001",
    name: "에어플로우 러닝화",
    brandId: "101",
    brandName: "스트라이드",
    categoryId: "1",
    categoryName: "신발",
    imageUrl: productImage("shoe", 0),
    price: 89000,
    originalPrice: 129000,
    rating: 4.6,
    reviewCount: 1284,
    summary: "가벼운 메시 갑피와 반발 쿠션으로 장거리에도 부담이 적은 러닝화",
    reason: "가벼운 러닝화를 찾으신 조건에 맞춰 무게 240g 이하 모델을 골랐어요",
  },
  {
    productId: "9002",
    name: "데일리 코튼 후드",
    brandId: "102",
    brandName: "베이직랩",
    categoryId: "2",
    categoryName: "상의",
    imageUrl: productImage("hoodie", 1),
    price: 39900,
    originalPrice: 59000,
    rating: 4.4,
    reviewCount: 872,
    summary: "기모 없이도 도톰한 20수 코튼, 사계절 입기 좋은 기본 후드",
    reason: "무난하게 매치하기 좋은 기본 아이템으로 함께 담았어요",
  },
  {
    productId: "9003",
    name: "웜다운 경량 패딩",
    brandId: "103",
    brandName: "노스레이어",
    categoryId: "3",
    categoryName: "아우터",
    imageUrl: productImage("padding", 2),
    price: 149000,
    originalPrice: 249000,
    rating: 4.8,
    reviewCount: 2431,
    summary: "덕다운 충전재로 가볍고 따뜻한 경량 패딩. 휴대용 파우치 포함",
    reason: "리뷰 2천 건 이상에서 보온성 평가가 특히 높았어요",
  },
  {
    productId: "9004",
    name: "미니멀 크로스백",
    brandId: "104",
    brandName: "포켓폼",
    categoryId: "4",
    categoryName: "가방",
    imageUrl: productImage("bag", 3),
    price: 54000,
    originalPrice: 78000,
    rating: 4.3,
    reviewCount: 415,
    summary: "휴대폰과 지갑만 담는 최소 사이즈. 스트랩 길이 조절 가능",
    reason: "가볍게 들고 다니기 좋은 소형 가방을 함께 추천했어요",
  },
  {
    productId: "9005",
    name: "논슬립 요가 매트",
    brandId: "105",
    brandName: "코어핏",
    categoryId: "5",
    categoryName: "운동용품",
    imageUrl: productImage("mat", 4),
    price: 32000,
    originalPrice: 45000,
    rating: 4.5,
    reviewCount: 668,
    summary: "6mm 두께 TPE 소재. 땀에 젖어도 미끄러지지 않는 표면 처리",
    reason: "홈트레이닝 용도로 많이 함께 구매되는 상품이에요",
  },
  {
    productId: "9006",
    name: "스테인리스 보온병 500ml",
    brandId: "106",
    brandName: "킵워머",
    categoryId: "6",
    categoryName: "생활용품",
    imageUrl: productImage("bottle", 5),
    price: 24900,
    originalPrice: 33000,
    rating: 4.7,
    reviewCount: 1902,
    summary: "12시간 보온·24시간 보냉. 원터치 뚜껑으로 한 손 개폐",
    reason: "운동할 때 함께 챙기기 좋은 물병으로 골랐어요",
  },
  {
    productId: "9007",
    name: "부드러운 워시드 데님",
    brandId: "102",
    brandName: "베이직랩",
    categoryId: "7",
    categoryName: "하의",
    imageUrl: productImage("denim", 6),
    price: 59000,
    originalPrice: 89000,
    rating: 4.2,
    reviewCount: 537,
    summary: "신축성 있는 워시드 가공으로 첫 착용부터 편한 스트레이트 데님",
    reason: "후드와 함께 코디하기 좋은 하의로 추가했어요",
  },
  {
    productId: "9008",
    name: "노이즈 캔슬링 이어버드",
    brandId: "107",
    brandName: "사운드코어",
    categoryId: "8",
    categoryName: "디지털",
    imageUrl: productImage("earbuds", 7),
    price: 119000,
    originalPrice: 179000,
    rating: 4.6,
    reviewCount: 3208,
    summary: "주변음 모드 지원, 케이스 포함 최대 32시간 재생",
    reason: "러닝 중에 쓰기 좋은 방수 등급 IPX4 제품이에요",
  },
];

const byId = new Map(MOCK_PRODUCTS.map((p) => [p.productId, p]));

/** P-4 인기상품 카드 형태로 변환 (features/home/types.ts `PopularProduct`) */
function toPopularCard(p: MockProduct) {
  return {
    productId: p.productId,
    name: p.name,
    brandName: p.brandName,
    imageUrl: p.imageUrl,
    price: p.price,
    originalPrice: p.originalPrice,
    rating: p.rating,
    reviewCount: p.reviewCount,
  };
}

export function mockPopular(size = 12) {
  return { items: MOCK_PRODUCTS.slice(0, size).map(toPopularCard) };
}

/**
 * P-5 개인화 추천. 상관키 2종을 반드시 싣는다 —
 * 없으면 노출·클릭 이벤트(E-1)가 고아가 되어 서버 검증에서 버려진다.
 */
export function mockRecommended() {
  return {
    source: "PERSONALIZED",
    recommendationRequestId: "mock-req-0001",
    listId: "mock-list-0001",
    items: MOCK_PRODUCTS.slice(0, 6).map((p) => ({
      ...toPopularCard(p),
      reason: p.reason,
    })),
  };
}

export function mockCategories() {
  return {
    categories: [
      { id: "1", name: "신발", children: [{ id: "11", name: "러닝화" }] },
      { id: "2", name: "상의", children: [{ id: "21", name: "후드티" }] },
      { id: "3", name: "아우터", children: [{ id: "31", name: "패딩" }] },
      { id: "4", name: "가방", children: [{ id: "41", name: "크로스백" }] },
      { id: "5", name: "운동용품", children: [{ id: "51", name: "요가" }] },
      { id: "6", name: "생활용품", children: [{ id: "61", name: "보온병" }] },
      { id: "7", name: "하의", children: [{ id: "71", name: "데님" }] },
      { id: "8", name: "디지털", children: [{ id: "81", name: "이어폰" }] },
    ],
  };
}

/** P-2 상품 상세 (features/product/types.ts `ProductDetail`) */
export function mockProductDetail(id: string) {
  const p = byId.get(id) ?? MOCK_PRODUCTS[0];
  return {
    id: p.productId,
    name: p.name,
    imageUrl: p.imageUrl,
    // 상품이 detailImages 를 들고 있으면 그것을, 없으면 대표 이미지 한 장을 쓴다.
    // 사진을 붙일 때 상세만 SVG 로 남아 대표 이미지와 따로 노는 것을 막는다.
    detailImages: p.detailImages ?? [p.imageUrl],
    price: p.price,
    originalPrice: p.originalPrice,
    summary: p.summary,
    description: `${p.summary}\n\n브랜드 ${p.brandName}의 대표 상품입니다.`,
    attributes: {
      소재: "폴리에스터 62%, 나일론 38%",
      제조국: "베트남",
      사이즈: ["S", "M", "L", "XL"],
      세탁방법: "찬물 단독 세탁 권장",
    },
    options: [
      {
        optionId: `${p.productId}01`,
        name: "블랙 / M",
        extraPrice: 0,
        stockQuantity: 12,
        purchaseState: "AVAILABLE",
      },
      {
        optionId: `${p.productId}02`,
        name: "블랙 / L",
        extraPrice: 0,
        stockQuantity: 4,
        purchaseState: "AVAILABLE",
      },
      {
        optionId: `${p.productId}03`,
        name: "아이보리 / M",
        extraPrice: 3000,
        stockQuantity: 0,
        purchaseState: "SOLD_OUT",
      },
    ],
    brand: {
      id: p.brandId,
      name: p.brandName,
      logoUrl: productImage("brandmark", 2),
    },
    category: { id: p.categoryId, name: p.categoryName },
    rating: { average: p.rating, count: p.reviewCount },
    status: "ON_SALE",
    stockQuantity: 16,
    purchaseState: "AVAILABLE",
  };
}

/** P-3 상품 후기. distribution 은 page=0 응답에만 실린다(명세). */
export function mockReviews(page = 0) {
  const content = [
    {
      reviewId: "r1",
      rating: 5,
      content: "생각보다 훨씬 가볍고 마감도 깔끔해요. 재구매 의사 있습니다.",
      authorNickname: "러너**",
      createdAt: "2026-08-18T12:00:00+09:00",
    },
    {
      reviewId: "r2",
      rating: 4,
      content: "사이즈가 살짝 크게 나온 편이라 한 치수 작게 주문했습니다.",
      authorNickname: "달리**",
      createdAt: "2026-08-14T09:30:00+09:00",
    },
    {
      reviewId: "r3",
      rating: 5,
      content: "배송도 빠르고 착용감이 편해서 매일 신고 있어요.",
      authorNickname: "산책**",
      createdAt: "2026-08-09T18:20:00+09:00",
    },
  ];
  return {
    content: page === 0 ? content : [],
    ...(page === 0
      ? { distribution: { "5": 812, "4": 331, "3": 92, "2": 31, "1": 18 } }
      : {}),
    page,
    size: 10,
    totalElements: content.length,
    totalPages: 1,
  };
}

/** C-1 장바구니. 합계는 서버 계산값이므로 목에서도 미리 계산해 내린다. */
export function mockCart() {
  const picks = [MOCK_PRODUCTS[0], MOCK_PRODUCTS[2]];
  const quantities = [1, 2];
  const items = picks.map((p, i) => ({
    cartItemId: `c${i + 1}`,
    productId: p.productId,
    name: p.name,
    brandId: p.brandId,
    brandName: p.brandName,
    imageUrl: p.imageUrl,
    optionId: `${p.productId}01`,
    optionName: "블랙 / M",
    quantity: quantities[i],
    price: p.price,
    originalPrice: p.originalPrice,
    purchaseState: "AVAILABLE",
    maxQuantity: 12,
  }));
  const totalSale = items.reduce((s, it) => s + it.price * it.quantity, 0);
  const totalOriginal = items.reduce(
    (s, it) => s + it.originalPrice * it.quantity,
    0,
  );
  return {
    items,
    totalOriginal,
    totalSale,
    discount: totalOriginal - totalSale,
  };
}

/**
 * P-6 브랜드 홈 — features/brand/types.ts 의 `BrandHome` 계약.
 *
 * 봉투가 두 겹이다: { brand, products: { content, page, ... } }.
 * 카드 배열을 그대로 내려주면 화면이 `data.brand.categories` 를 읽다 터진다
 * (실제로 배포본에서 겪음 — 상세 페이지 하단 "브랜드 홈" 링크가 죽었다).
 */
export function mockBrand(id: string) {
  const p = MOCK_PRODUCTS.find((x) => x.brandId === id) ?? MOCK_PRODUCTS[0];
  const items = MOCK_PRODUCTS.filter((x) => x.brandId === p.brandId);
  return {
    brand: {
      id: p.brandId,
      name: p.brandName,
      logoUrl: productImage("brandmark", 2),
      description: `${p.brandName}은(는) 일상에서 편하게 쓰는 물건을 만듭니다.`,
      // 그 브랜드가 실제로 파는 상품의 카테고리만 추린다 —
      // 전체 카테고리를 주면 눌러도 결과가 0인 필터 칩이 생긴다.
      categories: [...new Map(items.map((x) => [x.categoryId, x])).values()].map(
        (x) => ({ id: x.categoryId, name: x.categoryName }),
      ),
    },
    products: {
      content: items.map(toPopularCard),
      page: 0,
      size: 20,
      totalElements: items.length,
      totalPages: 1,
    },
  };
}
