import type { UserRole } from "@/shared/stores/authStore";

/**
 * 데모 체험 계정 — `MOCK_API=1` 배포(Vercel 데모)에서만 로그인 화면에 노출된다.
 *
 * 비밀번호가 코드에 있는 이유: 이 계정은 실제 백엔드에 존재하지 않는다. 목 핸들러
 * (mocks/demoAuth.ts)만 이 값을 받아 주며, 목을 끄면 어떤 서버도 이 조합을 모른다.
 *
 * 화면과 목이 같은 값을 쓰도록 한 곳에 둔다 — 클라이언트 번들에도 들어가야 하므로
 * server-only 인 mocks/ 가 아니라 여기 둔다.
 */
export interface DemoAccount {
  role: Extract<UserRole, "USER" | "SELLER">;
  label: string;
  email: string;
  password: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: "USER",
    label: "구매자로 체험",
    email: "buyer@demo.narvis.shop",
    password: "demo-buyer-2026",
  },
  {
    role: "SELLER",
    label: "판매자로 체험",
    email: "seller@demo.narvis.shop",
    password: "demo-seller-2026",
  },
];
