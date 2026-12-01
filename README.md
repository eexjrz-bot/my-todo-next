# やることリスト（Next.js ToDo アプリ）

タスクの「追加」「完了」「削除」ができるシンプルな ToDo リストです。
データはブラウザの localStorage に保存されるので、ブラウザを閉じても残ります。

## できること

- やることを入力して「追加」（Enter キーでも追加できます）
- チェックを入れると「完了」（取り消し線＋「✓ 完了」表示）。もう一度押すと未完了に戻ります
- ゴミ箱アイコンの「削除」でタスクを消す
- 操作するたびに「追加しました」などの短いメッセージが出ます
- 空欄のまま追加しようとすると「やることを入力してください」と表示されます

> データは「そのブラウザの中」だけに保存されます。別のパソコンやスマホとは共有されません。

## 手元で動かす

Node.js 20 以上が必要です。

```bash
npm install      # 初回だけ：必要なパッケージを入れる
npm run dev      # 開発用サーバーを起動
```

ブラウザで http://localhost:3000 を開きます。止めるときはターミナルで `Ctrl + C`。

公開時と同じ形で確認したいときは：

```bash
npm run build    # 本番用にビルド
npm run start    # ビルドしたものを起動（http://localhost:3000）
```

## ファイル構成

```
src/
├─ app/
│   ├─ layout.tsx      … 全体の枠（日本語設定・ページタイトル）
│   ├─ page.tsx        … トップページ（TodoApp を表示）
│   └─ globals.css     … 全体のスタイル（Tailwind CSS）
├─ components/
│   └─ TodoApp.tsx     … 画面本体（入力欄・一覧・メッセージ）
└─ lib/
    └─ todoStore.ts    … localStorage への保存・読み込み
```

## GitHub と Vercel で公開する

環境変数やデータベースは使っていないので、設定なしでそのまま公開できます。

1. GitHub で空のリポジトリを作り、このフォルダを push する
2. [Vercel](https://vercel.com/) で「Add New → Project」から、そのリポジトリを選ぶ
3. 設定はそのまま（Framework: Next.js）で「Deploy」を押す
