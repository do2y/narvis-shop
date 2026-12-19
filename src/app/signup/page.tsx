import { connection } from "next/server";

import AuthPage from "@/features/auth";

// Suspense 불필요 — AuthPage는 useSearchParams를 쓰지 않는다(returnUrl은 제출 시점에 읽음).
export default async function Page() {
  // MOCK_API 는 배포 환경의 런타임 값이다. 정적 프리렌더되면 빌드 시점 값이 HTML 에
  // 굳어서, 같은 빌드를 목 ON/OFF 로 띄워도 데모 버튼 노출이 바뀌지 않는다.
  // connection() 으로 요청 시점 렌더를 강제한다(NEXT_PUBLIC_ 이 아니라 번들에도 안 박힌다).
  await connection();
  return <AuthPage demo={process.env.MOCK_API === "1"} />;
}
