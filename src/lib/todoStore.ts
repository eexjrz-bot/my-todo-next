// ToDo データを localStorage に保存・読み込みするための小さな「ストア」
// React からは useSyncExternalStore で購読する（サーバー描画とブラウザ描画のズレを防ぐため）

export type Todo = {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
};

const STORAGE_KEY = "my-todo-next:todos";
const EMPTY: Todo[] = [];

// 変更を知らせる相手（React コンポーネント）の一覧
const listeners = new Set<() => void>();

// 同じ文字列なら同じ配列を返すためのキャッシュ（毎回 new すると無限に再描画されるため）
let cachedRaw: string | null = null;
let cachedTodos: Todo[] = EMPTY;

function parse(raw: string | null): Todo[] {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return EMPTY;
    // 壊れたデータが混ざっていても落ちないように、形が正しいものだけ使う
    return data.filter(
      (t): t is Todo =>
        typeof t === "object" &&
        t !== null &&
        typeof t.id === "string" &&
        typeof t.text === "string" &&
        typeof t.done === "boolean",
    );
  } catch {
    return EMPTY;
  }
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // プライベートモード等で localStorage が使えない場合
    return null;
  }
}

export function getSnapshot(): Todo[] {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedTodos = parse(raw);
  }
  return cachedTodos;
}

// サーバー側では localStorage が無いので null（＝まだ読み込んでいない）を返す
export function getServerSnapshot(): Todo[] | null {
  return null;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // 別タブで変更されたときにも画面を更新する
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function save(todos: Todo[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch {
    // 保存できなくても画面操作は続けられるようにする
  }
  listeners.forEach((l) => l());
}

export function addTodo(text: string) {
  const todo: Todo = {
    id: crypto.randomUUID(),
    text,
    done: false,
    createdAt: Date.now(),
  };
  // 新しいタスクを一番上に表示する
  save([todo, ...getSnapshot()]);
}

export function toggleTodo(id: string) {
  save(getSnapshot().map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
}

export function deleteTodo(id: string) {
  save(getSnapshot().filter((t) => t.id !== id));
}
