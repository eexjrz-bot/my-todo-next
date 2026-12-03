// タスクの形と並び順（画面とサーバーの両方で使う）

export type Todo = {
  id: string;
  text: string;
  done: boolean;
  // 「今日やる」の印
  today: boolean;
  createdAt: number;
};

export const MAX_TEXT_LENGTH = 100;

// 並び順：今日やる（未完了）→ 未完了 → 完了。同じグループの中は新しい順
function rank(t: Todo): number {
  if (t.done) return 2;
  return t.today ? 0 : 1;
}

export function sortTodos(todos: Todo[]): Todo[] {
  return [...todos].sort((a, b) => rank(a) - rank(b) || b.createdAt - a.createdAt);
}

// 壊れたデータが混ざっていても落ちないように、形が正しいものだけ使う
export function toTodo(value: unknown): Todo | null {
  if (typeof value !== "object" || value === null) return null;
  const t = value as Record<string, unknown>;
  if (typeof t.id !== "string" || typeof t.text !== "string" || typeof t.done !== "boolean") {
    return null;
  }
  return {
    id: t.id,
    text: t.text,
    done: t.done,
    today: t.today === true,
    createdAt: typeof t.createdAt === "number" ? t.createdAt : 0,
  };
}
