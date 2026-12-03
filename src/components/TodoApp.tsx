"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_TEXT_LENGTH, sortTodos, type Todo } from "@/lib/todos";

// 前の版で localStorage に保存していたキー（残っていればサーバーへ移す）
const LEGACY_STORAGE_KEY = "my-todo-next:todos";

type Status = "loading" | "locked" | "ready" | "error";

// 合言葉が必要（401）なときに投げる目印
class LockedError extends Error {}

// サーバー（/api/todos）とやりとりして、最新の一覧を受け取る
async function callApi(path: string, method = "GET", body?: unknown): Promise<Todo[]> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (res.status === 401) throw new LockedError();
  const data = (await res.json().catch(() => ({}))) as { todos?: Todo[]; error?: string };
  if (!res.ok || !data.todos) throw new Error(data.error ?? "うまく保存できませんでした");
  return data.todos;
}

function readLegacyTodos(): unknown[] {
  try {
    const data: unknown = JSON.parse(window.localStorage.getItem(LEGACY_STORAGE_KEY) ?? "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default function TodoApp() {
  const [status, setStatus] = useState<Status>("loading");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  // 入力が空のときに出す注意メッセージ
  const [error, setError] = useState("");
  // 操作のあとに短く出すメッセージ（例：「追加しました」）
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const noticeCount = useRef(0);

  // メッセージは2.5秒で自動的に消す
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const showNotice = useCallback((message: string) => {
    // id を毎回変えて、同じ文言が続いてもタイマーを延長する
    noticeCount.current += 1;
    setNotice({ text: message, id: noticeCount.current });
  }, []);

  const load = useCallback(async () => {
    try {
      let list = await callApi("/api/todos");
      // この端末の localStorage に前の版のタスクが残っていたら、一度だけサーバーへ移す
      const legacy = readLegacyTodos();
      if (legacy.length > 0) {
        list = await callApi("/api/todos", "POST", { import: legacy });
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
        showNotice("この端末に残っていたタスクを移しました");
      }
      setTodos(list);
      setStatus("ready");
    } catch (e) {
      setStatus(e instanceof LockedError ? "locked" : "error");
    }
  }, [showNotice]);

  // 最初に読み込む。別の端末で変えた内容が見えるよう、画面に戻ってきたときにも読み直す
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 外部（サーバー）からの読み込み
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  // 画面を先に変えてからサーバーに送る。失敗したら元に戻して知らせる
  async function update(
    optimistic: (list: Todo[]) => Todo[],
    request: () => Promise<Todo[]>,
    successMessage: string,
  ) {
    const before = todos;
    setTodos(sortTodos(optimistic(before)));
    try {
      setTodos(await request());
      showNotice(successMessage);
    } catch (e) {
      setTodos(before);
      if (e instanceof LockedError) {
        setStatus("locked");
        return;
      }
      showNotice(e instanceof Error ? e.message : "うまく保存できませんでした");
      void load();
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError("やることを入力してください");
      inputRef.current?.focus();
      return;
    }
    setAdding(true);
    try {
      setTodos(await callApi("/api/todos", "POST", { text: trimmed }));
      setText("");
      setError("");
      showNotice("追加しました");
    } catch (e) {
      if (e instanceof LockedError) setStatus("locked");
      else showNotice("追加できませんでした。もう一度お試しください");
    } finally {
      setAdding(false);
    }
  }

  function handleToggle(todo: Todo) {
    void update(
      (list) => list.map((t) => (t.id === todo.id ? { ...t, done: !t.done } : t)),
      () => callApi(`/api/todos/${todo.id}`, "PATCH", { done: !todo.done }),
      todo.done ? "未完了に戻しました" : "完了にしました",
    );
  }

  function handleToday(todo: Todo) {
    void update(
      (list) => list.map((t) => (t.id === todo.id ? { ...t, today: !t.today } : t)),
      () => callApi(`/api/todos/${todo.id}`, "PATCH", { today: !todo.today }),
      todo.today ? "「今日やる」を外しました" : "「今日やる」にしました",
    );
  }

  function handleDelete(todo: Todo) {
    void update(
      (list) => list.filter((t) => t.id !== todo.id),
      () => callApi(`/api/todos/${todo.id}`, "DELETE"),
      "削除しました",
    );
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <h1 className="mb-6 text-3xl font-bold text-slate-900">やることリスト</h1>

      {status === "locked" ? (
        <PasscodeForm
          onUnlocked={() => {
            setStatus("loading");
            void load();
          }}
        />
      ) : (
        <>
          {/* 入力フォーム：Enter キーでも追加できる */}
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="new-todo" className="mb-2 block text-base font-semibold text-slate-800">
              やること
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="new-todo"
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError("");
                }}
                maxLength={MAX_TEXT_LENGTH}
                placeholder="例：牛乳を買う"
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "new-todo-error" : undefined}
                className={`min-h-12 min-w-0 flex-1 rounded-lg border bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                  error
                    ? "border-red-600 focus:ring-red-600/30"
                    : "border-slate-400 focus:border-blue-600 focus:ring-blue-600/30"
                }`}
              />
              <button
                type="submit"
                disabled={adding || status !== "ready"}
                className="min-h-12 shrink-0 rounded-lg bg-blue-600 px-5 text-base font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 active:bg-blue-800 disabled:cursor-wait disabled:bg-blue-400"
              >
                {adding ? "追加中…" : "追加"}
              </button>
            </div>
            {error && (
              <p id="new-todo-error" role="alert" className="mt-2 text-base font-semibold text-red-700">
                ⚠ {error}
              </p>
            )}
          </form>

          <section className="mt-8" aria-label="やることの一覧">
            {status === "loading" ? (
              <p className="py-10 text-center text-base text-slate-600">読み込み中…</p>
            ) : status === "error" ? (
              <div className="rounded-xl border-2 border-red-200 bg-red-50 px-6 py-10 text-center">
                <p className="text-lg font-semibold text-red-800">⚠ 一覧を読み込めませんでした</p>
                <p className="mt-2 text-base text-slate-700">通信の状態を確かめて、もう一度お試しください。</p>
                <button
                  type="button"
                  onClick={() => {
                    setStatus("loading");
                    void load();
                  }}
                  className="mt-4 min-h-11 rounded-lg border border-slate-400 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-100"
                >
                  もう一度読み込む
                </button>
              </div>
            ) : todos.length === 0 ? (
              // 0件のときは、次に何をすればいいかを案内する
              <div className="rounded-xl border-2 border-dashed border-slate-300 px-6 py-12 text-center">
                <p className="text-lg font-semibold text-slate-700">やることがありません</p>
                <p className="mt-2 text-base text-slate-600">
                  上の欄に入力して「追加」を押してください。
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                {todos.map((todo) => (
                  <TodoItem
                    key={todo.id}
                    todo={todo}
                    onToggle={() => handleToggle(todo)}
                    onToday={() => handleToday(todo)}
                    onDelete={() => handleDelete(todo)}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* 操作のあとに出す短いメッセージ（読み上げソフトにも伝わるよう role="status"） */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-6 flex justify-center"
      >
        {notice && (
          <p
            key={notice.id}
            className="rounded-full bg-slate-900 px-5 py-2 text-base font-semibold text-white shadow-lg"
          >
            {notice.text}
          </p>
        )}
      </div>
    </main>
  );
}

function TodoItem({
  todo,
  onToggle,
  onToday,
  onDelete,
}: {
  todo: Todo;
  onToggle: () => void;
  onToday: () => void;
  onDelete: () => void;
}) {
  const isToday = todo.today && !todo.done;
  return (
    <li
      className={`flex flex-wrap items-center gap-1 py-1 pr-2 pl-1 ${
        todo.done ? "bg-slate-50" : isToday ? "bg-amber-50" : ""
      }`}
    >
      {/* チェック部分：見た目は小さくても、押せる範囲は 44px 以上にする */}
      <label className="flex min-h-11 min-w-0 flex-1 basis-full cursor-pointer items-center gap-2 rounded-md hover:bg-slate-100 sm:basis-0">
        <span className="flex size-11 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={todo.done}
            onChange={onToggle}
            className="size-6 cursor-pointer accent-blue-600"
          />
        </span>
        <span
          className={`min-w-0 py-2 text-base break-all ${
            todo.done ? "text-slate-500 line-through" : "text-slate-900"
          }`}
        >
          {todo.text}
        </span>
        {/* 色や線だけでなく、アイコンと文字でも状態が分かるようにする */}
        {todo.done ? (
          <span className="ml-auto shrink-0 rounded-full bg-green-100 px-2 text-base font-semibold text-green-800">
            ✓ 完了
          </span>
        ) : (
          isToday && (
            <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-2 text-base font-semibold text-amber-900">
              <span aria-hidden="true">☀️</span> 今日やる
            </span>
          )
        )}
      </label>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {/* 完了したタスクには「今日やる」ボタンを出さない（画面をすっきりさせる） */}
        {!todo.done && (
          <button
            type="button"
            onClick={onToday}
            aria-pressed={todo.today}
            aria-label={todo.today ? `「${todo.text}」の今日やるを外す` : `「${todo.text}」を今日やる`}
            className="flex min-h-11 items-center gap-1 rounded-md px-3 text-base text-slate-700 transition-colors hover:bg-amber-100 hover:text-amber-900 focus-visible:outline-2 focus-visible:outline-amber-600"
          >
            <span aria-hidden="true">☀️</span>
            {todo.today ? "外す" : "今日やる"}
          </button>
        )}
        <button
          type="button"
          onClick={onDelete}
          aria-label={`「${todo.text}」を削除`}
          className="flex min-h-11 items-center gap-1 rounded-md px-3 text-base text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"
        >
          <TrashIcon />
          削除
        </button>
      </div>
    </li>
  );
}

// 合言葉の入力画面（一度通れば、その端末では次から出てこない）
function PasscodeForm({ onUnlocked }: { onUnlocked: () => void }) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!passcode) {
      setError("合言葉を入力してください");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      if (res.ok) {
        onUnlocked();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "うまく確認できませんでした");
    } catch {
      setError("通信できませんでした。もう一度お試しください");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <label htmlFor="passcode" className="mb-2 block text-base font-semibold text-slate-800">
        合言葉
      </label>
      <p className="mb-3 text-base text-slate-600">
        はじめに合言葉を入れてください。この端末では次から入力しなくて大丈夫です。
      </p>
      <div className="flex gap-2">
        <input
          id="passcode"
          type="password"
          value={passcode}
          onChange={(e) => {
            setPasscode(e.target.value);
            if (error) setError("");
          }}
          autoComplete="current-password"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "passcode-error" : undefined}
          className={`min-h-12 min-w-0 flex-1 rounded-lg border bg-white px-4 text-base text-slate-900 focus:outline-none focus:ring-2 ${
            error
              ? "border-red-600 focus:ring-red-600/30"
              : "border-slate-400 focus:border-blue-600 focus:ring-blue-600/30"
          }`}
        />
        <button
          type="submit"
          disabled={sending}
          className="min-h-12 shrink-0 rounded-lg bg-blue-600 px-5 text-base font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 active:bg-blue-800 disabled:cursor-wait disabled:bg-blue-400"
        >
          {sending ? "確認中…" : "はじめる"}
        </button>
      </div>
      {error && (
        <p id="passcode-error" role="alert" className="mt-2 text-base font-semibold text-red-700">
          ⚠ {error}
        </p>
      )}
    </form>
  );
}

// ゴミ箱アイコン（文字「削除」と並べて使う）
function TrashIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}
