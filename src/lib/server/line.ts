// 朝の通知の文面づくりと、LINE（Messaging API）へのプッシュ送信（サーバー側だけで使う）

import type { Todo } from "@/lib/todos";

// LINE のテキストメッセージは1通5000文字まで
const LINE_TEXT_LIMIT = 5000;

export function buildMorningMessage(todos: Todo[], now = new Date()): string {
  const date = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).format(now);

  const today = todos.filter((t) => !t.done && t.today);
  const rest = todos.filter((t) => !t.done && !t.today);

  const lines = [`おはようございます。${date}のやることです。`];
  if (today.length === 0 && rest.length === 0) {
    lines.push("", "まだ終わっていないタスクはありません。");
  } else {
    lines.push("", `☀️ 今日やる（${today.length}件）`);
    lines.push(...(today.length ? today.map((t) => `・${t.text}`) : ["（なし）"]));
    if (rest.length) {
      lines.push("", `□ まだ終わっていない（${rest.length}件）`);
      lines.push(...rest.map((t) => `・${t.text}`));
    }
  }

  const text = lines.join("\n");
  return text.length > LINE_TEXT_LIMIT ? `${text.slice(0, LINE_TEXT_LIMIT - 10)}\n…（省略）` : text;
}

export async function pushLineMessage(text: string): Promise<void> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const to = process.env.LINE_TO;
  if (!token || !to) {
    throw new Error("LINE_CHANNEL_ACCESS_TOKEN または LINE_TO が設定されていません");
  }

  const res = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ to, messages: [{ type: "text", text }] }),
  });
  if (!res.ok) {
    throw new Error(`LINE への送信に失敗しました（${res.status}）: ${await res.text()}`);
  }
}
