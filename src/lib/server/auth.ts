// 合言葉（APP_PASSCODE）のチェック（サーバー側だけで使う）
// 合言葉そのものは Cookie に入れず、合言葉から作った「しるし」（HMAC）を入れておく。
// APP_PASSCODE を変えると、しるしが合わなくなり、全端末でもう一度入力が必要になる

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const AUTH_COOKIE = "todo_auth";
// 一度入れたら1年間その端末で覚えておく
const MAX_AGE = 60 * 60 * 24 * 365;

function passcode(): string {
  const value = process.env.APP_PASSCODE;
  if (!value) throw new Error("APP_PASSCODE が設定されていません");
  return value;
}

function token(): string {
  return createHmac("sha256", passcode()).update("my-todo-next:auth").digest("hex");
}

// 長さの違いや文字の一致具合から推測されないように、比べる前にハッシュで長さをそろえる
function safeEqual(a: string, b: string): boolean {
  const ha = createHmac("sha256", "compare").update(a).digest();
  const hb = createHmac("sha256", "compare").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function isCorrectPasscode(input: string): boolean {
  return safeEqual(input, passcode());
}

export async function isAuthorized(): Promise<boolean> {
  const value = (await cookies()).get(AUTH_COOKIE)?.value;
  return value !== undefined && safeEqual(value, token());
}

export async function rememberDevice(): Promise<void> {
  (await cookies()).set(AUTH_COOKIE, token(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function unauthorized(): Response {
  return Response.json({ error: "合言葉を入力してください" }, { status: 401 });
}
