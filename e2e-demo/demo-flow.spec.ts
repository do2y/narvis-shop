import { expect, test, type Page } from "@playwright/test";

/**
 * 데모(MOCK_API=1) 실사용 흐름 — 방문자가 체험 계정으로 들어와 판매자 상품 등록을 끝까지 해 본다.
 *
 * 화면은 실제 코드(로그인 훅·가드·useChat·승인 상태 전이) 그대로이고, 응답만 Next 내장 목이 만든다.
 * 그래서 이 테스트가 통과하면 "데모에서 보이는 흐름 = 실서버 계약대로의 FE 동작"이다.
 */

const CHAT_INPUT = "상품 수정, 주문 조회, 판매 전략 등 무엇이든 물어보세요.";

/** 테스트 내내 관찰 — 5xx 응답과 승인 요청 횟수 */
function watch(page: Page) {
  const serverErrors: string[] = [];
  let confirms = 0;
  page.on("response", (res) => {
    const url = new URL(res.url());
    // 501 은 목이 "지원하지 않음"으로 의도해서 막은 것이라 제외한다(아래 별도 검증)
    if (url.pathname.startsWith("/api/") && res.status() >= 500 && res.status() !== 501) {
      serverErrors.push(`${res.status()} ${res.request().method()} ${url.pathname}`);
    }
  });
  page.on("request", (req) => {
    if (req.url().includes("/api/mock-chat/stream") && (req.postData() ?? "").includes('"action":"confirm"')) {
      confirms += 1;
    }
  });
  return { serverErrors, confirmCount: () => confirms };
}

async function loginAs(page: Page, label: "구매자로 체험" | "판매자로 체험") {
  await page.goto("/login");
  await page.getByRole("button", { name: label }).click();
}

async function logout(page: Page) {
  // 판매자·구매자 헤더 모두 닉네임 버튼 → 드롭다운의 [로그아웃]
  await page.getByRole("button", { name: /체험 (판매자|구매자)/ }).first().click();
  await page.getByRole("menuitem", { name: "로그아웃" }).click();
  // 목적지(/)는 단언하지 않는다 — 보호된 화면에서 로그아웃하면 가드가 useLogout 의
  // router.push("/") 를 이기고 /login?returnUrl= 로 보낸다. 데모와 무관한 기존 동작이라
  // 여기서는 "보호 화면을 벗어났고 서버도 비로그인으로 본다"만 확인한다.
  await expect(page).not.toHaveURL(/\/(seller|mypage)(\/|$)/);
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
}

async function requestDraft(page: Page, text: string) {
  const input = page.getByPlaceholder(CHAT_INPUT);
  await input.fill(text);
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: "상품 등록 초안" })).toBeVisible({ timeout: 15_000 });
}

test("로그인 화면 — 빌드 후 런타임에 켠 MOCK_API 로 체험 버튼이 보인다", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "구매자로 체험" })).toBeVisible();
  await expect(page.getByRole("button", { name: "판매자로 체험" })).toBeVisible();
});

test("판매자 — 취소·승인·중복 승인 방지·목록 반영·새로고침 유지·로그아웃 초기화", async ({ page }) => {
  const { serverErrors, confirmCount } = watch(page);

  await loginAs(page, "판매자로 체험");
  await expect(page).toHaveURL(/\/seller$/);

  await page.goto("/seller/chat");

  // 1) 취소 — 카드만 닫히고 서버로 승인이 나가지 않는다
  await requestDraft(page, "러닝용 물병 상품 등록해줘");
  await page.getByRole("button", { name: "취소" }).click();
  await expect(page.getByRole("heading", { name: "상품 등록 초안" })).toHaveCount(0);
  expect(confirmCount()).toBe(0);

  // 2) 승인 — 연타해도 요청은 한 번
  await requestDraft(page, "러닝용 물병 상품 등록해줘");
  const name = "트레일 하이드레이션 보틀 750ml";
  const register = page.getByRole("button", { name: "상품 등록" });
  await register.click();
  await register.click({ force: true, timeout: 1_000 }).catch(() => {
    // 첫 클릭 직후 버튼이 비활성·교체되면 두 번째 클릭은 실패한다 — 그 자체가 방어다
  });
  await expect(page.getByText(`'${name}' 상품을 등록했어요`)).toBeVisible({ timeout: 15_000 });
  expect(confirmCount()).toBe(1);

  // 3) 목록 반영 — 상품 관리 맨 위
  await page.goto("/seller/products");
  await expect(page.getByText(name).first()).toBeVisible();

  // 4) 새로고침 후에도 유지(쿠키에 보관)
  await page.reload();
  await expect(page.getByText(name).first()).toBeVisible();

  // 5) 로그아웃 → 다시 판매자로 로그인하면 체험 결과가 비어 있다
  await logout(page);
  await loginAs(page, "판매자로 체험");
  await expect(page).toHaveURL(/\/seller$/);
  await page.goto("/seller/products");
  await expect(page.getByText("에어플로우 러닝화").first()).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);

  expect(serverErrors).toEqual([]);
});

test("역할 전환 — 판매자 체험 결과는 구매자 로그인에 남지 않고, 구매자 화면은 빈 목록으로 뜬다", async ({ page }) => {
  const { serverErrors } = watch(page);

  await loginAs(page, "판매자로 체험");
  await expect(page).toHaveURL(/\/seller$/);
  await page.goto("/seller/chat");
  await requestDraft(page, "상품 등록해줘");
  await page.getByRole("button", { name: "상품 등록" }).click();
  await expect(page.getByText("상품을 등록했어요")).toBeVisible({ timeout: 15_000 });

  await logout(page);
  await loginAs(page, "구매자로 체험");
  await expect(page).toHaveURL(/\/home$/);

  // 판매자 API 는 구매자에게 막힌다(403) — 이전 판매자 쿠키로 열리지 않는다
  const seller = await page.request.get("/api/seller/products");
  expect(seller.status()).toBe(403);

  for (const path of ["/mypage/orders", "/mypage/addresses", "/mypage/claims", "/mypage/preferences"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }

  expect(serverErrors).toEqual([]);
});

test("목이 모르는 요청은 백엔드로 나가지 않고 501 로 막힌다", async ({ request }) => {
  const res = await request.post("/api/orders", { data: {} });
  expect(res.status()).toBe(501);
  expect((await res.json()).error.code).toBe("MOCK_NOT_SUPPORTED");
});
