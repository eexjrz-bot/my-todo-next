// 毎朝7時（日本時間）に Vercel Cron から呼ばれ、タスクを LINE に送る
// - Vercel Cron は自動で「Authorization: Bearer <CRON_SECRET>」を付けて呼んでくれる
// - ?dryRun=1 を付けると LINE には送らず、送る予定の文面だけを返す（動作確認用）

import { timingSafeEqual } from "node:crypto";
import { buildMorningMessage, pushLineMessage } from "@/lib/server/line";
import { listTodos } from "@/lib/server/todoRepo";

function isFromCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(request: Request) {
  if (!isFromCron(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
  const message = buildMorningMessage(await listTodos());

  if (dryRun) {
    return Response.json({ sent: false, dryRun: true, message });
  }

  try {
    await pushLineMessage(message);
  } catch (e) {
    console.error(e);
    return Response.json(
      { sent: false, error: e instanceof Error ? e.message : String(e) },
      { status: 502 },
    );
  }
  return Response.json({ sent: true, message });
}
