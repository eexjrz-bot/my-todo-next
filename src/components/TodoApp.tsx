"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  addTodo,
  deleteTodo,
  getServerSnapshot,
  getSnapshot,
  subscribe,
  toggleTodo,
  type Todo,
} from "@/lib/todoStore";

const MAX_LENGTH = 100;

export default function TodoApp() {
  // localStorage の中身を購読する（サーバー描画時は null ＝ 読み込み中）
  const todos = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [text, setText] = useState("");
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

  function showNotice(message: string) {
    // id を毎回変えて、同じ文言が続いてもタイマーを延長する
    noticeCount.current += 1;
    setNotice({ text: message, id: noticeCount.current });
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError("やることを入力してください");
      inputRef.current?.focus();
      return;
    }
    addTodo(trimmed);
    setText("");
    setError("");
    showNotice("追加しました");
  }

  function handleToggle(todo: Todo) {
    toggleTodo(todo.id);
    showNotice(todo.done ? "未完了に戻しました" : "完了にしました");
  }

  function handleDelete(todo: Todo) {
    deleteTodo(todo.id);
    showNotice("削除しました");
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <h1 className="mb-6 text-3xl font-bold text-slate-900">やることリスト</h1>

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
            maxLength={MAX_LENGTH}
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
            className="min-h-12 shrink-0 rounded-lg bg-blue-600 px-5 text-base font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 active:bg-blue-800"
          >
            追加
          </button>
        </div>
        {error && (
          <p id="new-todo-error" role="alert" className="mt-2 text-base font-semibold text-red-700">
            ⚠ {error}
          </p>
        )}
      </form>

      <section className="mt-8" aria-label="やることの一覧">
        {todos === null ? (
          // サーバー描画〜ブラウザで読み込むまでの一瞬だけ表示される
          <p className="py-10 text-center text-base text-slate-600">読み込み中…</p>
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
              <li
                key={todo.id}
                className={`flex items-center gap-1 py-1 pr-2 pl-1 ${todo.done ? "bg-slate-50" : ""}`}
              >
                {/* チェック部分：見た目は小さくても、押せる範囲は 44px 以上にする */}
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-md hover:bg-slate-100">
                  <span className="flex size-11 shrink-0 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={todo.done}
                      onChange={() => handleToggle(todo)}
                      className="size-6 cursor-pointer accent-blue-600"
                    />
                  </span>
                  <span
                    className={`py-2 text-base break-all ${
                      todo.done ? "text-slate-500 line-through" : "text-slate-900"
                    }`}
                  >
                    {todo.text}
                  </span>
                  {/* 色や線だけでなく、文字でも「完了」と分かるようにする */}
                  {todo.done && (
                    <span className="ml-auto shrink-0 rounded-full bg-green-100 px-2 text-base font-semibold text-green-800">
                      ✓ 完了
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => handleDelete(todo)}
                  aria-label={`「${todo.text}」を削除`}
                  className="flex min-h-11 shrink-0 items-center gap-1 rounded-md px-3 text-base text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"
                >
                  <TrashIcon />
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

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
