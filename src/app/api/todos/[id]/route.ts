// 1件のタスクの変更（PATCH：完了・今日やる）と削除（DELETE）

import { isAuthorized, unauthorized } from "@/lib/server/auth";
import { deleteTodo, getTodo, listTodos, saveTodo } from "@/lib/server/todoRepo";

// 受け付ける形：{ done?: boolean, today?: boolean }
export async function PATCH(request: Request, ctx: RouteContext<"/api/todos/[id]">) {
  if (!(await isAuthorized())) return unauthorized();
  const { id } = await ctx.params;

  const todo = await getTodo(id);
  if (!todo) {
    // 別の端末で先に消されていた場合など
    return Response.json(
      { error: "このタスクは見つかりませんでした", todos: await listTodos() },
      { status: 404 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const patch = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  await saveTodo({
    ...todo,
    done: typeof patch.done === "boolean" ? patch.done : todo.done,
    today: typeof patch.today === "boolean" ? patch.today : todo.today,
  });
  return Response.json({ todos: await listTodos() });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/todos/[id]">) {
  if (!(await isAuthorized())) return unauthorized();
  const { id } = await ctx.params;
  await deleteTodo(id);
  return Response.json({ todos: await listTodos() });
}
