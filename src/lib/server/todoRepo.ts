// Upstash Redis への保存・読み込み（サーバー側だけで使う）
// タスクは Redis の「ハッシュ」1つにまとめて入れる：フィールド＝タスクの id、値＝タスクの JSON
// 1件ずつ書き換えるので、スマホとパソコンで同時に別のタスクを触っても上書きし合わない

import { Redis } from "@upstash/redis";
import { sortTodos, toTodo, type Todo } from "@/lib/todos";

const TODOS_KEY = "my-todo-next:todos";

let client: Redis | null = null;

// UPSTASH_REDIS_REST_URL と UPSTASH_REDIS_REST_TOKEN を読んで接続する
export function redis(): Redis {
  client ??= Redis.fromEnv();
  return client;
}

export async function listTodos(): Promise<Todo[]> {
  const all = await redis().hgetall<Record<string, unknown>>(TODOS_KEY);
  const todos = Object.values(all ?? {})
    .map(toTodo)
    .filter((t): t is Todo => t !== null);
  return sortTodos(todos);
}

export async function getTodo(id: string): Promise<Todo | null> {
  return toTodo(await redis().hget(TODOS_KEY, id));
}

export async function saveTodo(todo: Todo): Promise<void> {
  await redis().hset(TODOS_KEY, { [todo.id]: todo });
}

export async function saveTodos(todos: Todo[]): Promise<void> {
  if (todos.length === 0) return;
  await redis().hset(TODOS_KEY, Object.fromEntries(todos.map((t) => [t.id, t])));
}

export async function deleteTodo(id: string): Promise<void> {
  await redis().hdel(TODOS_KEY, id);
}
