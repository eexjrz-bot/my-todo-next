// タスク一覧の読み込み（GET）と追加（POST）
// どちらも合言葉が確認できた端末からだけ受け付ける

import { isAuthorized, unauthorized } from "@/lib/server/auth";
import { listTodos, saveTodo, saveTodos } from "@/lib/server/todoRepo";
import { MAX_TEXT_LENGTH, toTodo, type Todo } from "@/lib/todos";

export async function GET() {
  if (!(await isAuthorized())) return unauthorized();
  return Response.json({ todos: await listTodos() });
}

// 受け付ける形：
//   { text: "牛乳を買う" }             … 1件追加
//   { import: [ {id, text, done, ...} ] } … 前の版（この端末の localStorage）に残っていたタスクを移す
export async function POST(request: Request) {
  if (!(await isAuthorized())) return unauthorized();

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "送られてきた内容が読めませんでした" }, { status: 400 });
  }

  if ("import" in body && Array.isArray(body.import)) {
    const todos = body.import
      .map(toTodo)
      .filter((t): t is Todo => t !== null && t.text.trim() !== "")
      .map((t) => ({ ...t, text: t.text.trim().slice(0, MAX_TEXT_LENGTH) }));
    await saveTodos(todos);
    return Response.json({ todos: await listTodos() });
  }

  const text = "text" in body && typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return Response.json({ error: "やることを入力してください" }, { status: 400 });
  }
  await saveTodo({
    id: crypto.randomUUID(),
    text: text.slice(0, MAX_TEXT_LENGTH),
    done: false,
    today: false,
    createdAt: Date.now(),
  });
  return Response.json({ todos: await listTodos() });
}
