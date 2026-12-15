"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { DEMO_ACCOUNTS } from "../demoAccounts";
import { loginSchema, type LoginValues } from "../schema";
import { useLogin } from "../useAuthForm";

interface LoginFormProps {
  onSwitchToSignup: () => void;
  /** 데모 배포에서만 true — 체험 계정 버튼을 보인다 */
  demo?: boolean;
}

export function LoginForm({ onSwitchToSignup, demo = false }: LoginFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { mutate, isPending, errorMessage, rateLimited, retryAfterSeconds } =
    useLogin();

  return (
    <form
      onSubmit={handleSubmit((values) => mutate(values))}
      className="flex flex-col gap-7"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="login-email">이메일</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          aria-invalid={!!errors.email}
          className="h-11 rounded-sm"
          {...register("email")}
        />
        {errors.email && (
          <p className="text-sm text-destructive">{errors.email.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="login-password">비밀번호</Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          aria-invalid={!!errors.password}
          className="h-11 rounded-sm"
          {...register("password")}
        />
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>

      {errorMessage && (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      )}

      <Button
        type="submit"
        disabled={isPending || rateLimited}
        className="h-12 rounded-full text-base"
      >
        {isPending
          ? "로그인 중…"
          : rateLimited
            ? `${retryAfterSeconds}초 후 다시 시도`
            : "이메일로 로그인"}
      </Button>

      {demo && (
        // 체험 계정도 위 폼과 같은 useLogin 을 탄다 — 응답 처리(authStore·수집·대화 승계·
        // 역할별 이동)를 데모용으로 따로 두지 않아야 실제 로그인 흐름이 그대로 검증된다.
        <section aria-labelledby="demo-login-title" className="flex flex-col gap-3">
          <p id="demo-login-title" className="text-center text-sm text-muted-foreground">
            데모 체험 계정으로 둘러보기
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.role}
                type="button"
                variant="outline"
                disabled={isPending || rateLimited}
                onClick={() => mutate({ email: account.email, password: account.password })}
                className="h-11 rounded-full"
              >
                {account.label}
              </Button>
            ))}
          </div>
        </section>
      )}

      <p className="text-center text-sm text-muted-foreground">
        아직 계정이 없으신가요?{" "}
        <button
          type="button"
          onClick={onSwitchToSignup}
          className="font-semibold text-foreground hover:underline"
        >
          회원가입
        </button>
      </p>
    </form>
  );
}
