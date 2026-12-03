// 合言葉を確かめて、合っていればこの端末を覚える（Cookie を付ける）

import { isCorrectPasscode, rememberDevice } from "@/lib/server/auth";
import { redis } from "@/lib/server/todoRepo";

// 総当たりで合言葉を当てられないように、同じ接続元から10分間に10回まで
const MAX_TRIES = 10;
const WINDOW_SECONDS = 600;

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `my-todo-next:login-fail:${ip}`;
  const fails = (await redis().get<number>(key)) ?? 0;
  if (fails >= MAX_TRIES) {
    return Response.json(
      { error: "間違いが続いたので、10分ほど待ってからもう一度試してください" },
      { status: 429 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const input =
    typeof body === "object" && body !== null && "passcode" in body && typeof body.passcode === "string"
      ? body.passcode
      : "";

  if (!isCorrectPasscode(input)) {
    await redis().multi().incr(key).expire(key, WINDOW_SECONDS).exec();
    return Response.json({ error: "合言葉が違います" }, { status: 401 });
  }

  await redis().del(key);
  await rememberDevice();
  return Response.json({ ok: true });
}
