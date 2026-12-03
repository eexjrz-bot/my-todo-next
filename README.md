# やることリスト（Next.js ToDo アプリ）

タスクの「追加」「完了」「削除」と「今日やる」の印付けができる ToDo リストです。
データは Upstash Redis（インターネット上の保存場所）に入るので、スマホとパソコンで同じリストを使えます。
毎朝7時には、その日のタスクが LINE に届きます。

## できること

- やることを入力して「追加」（Enter キーでも追加できます）
- チェックを入れると「完了」（取り消し線＋「✓ 完了」表示）。もう一度押すと未完了に戻ります
- 「☀️ 今日やる」ボタンで印を付けると、「☀️ 今日やる」と表示されて一番上に並びます。「☀️ 外す」で印を外せます
- 並び順は「今日やる → 未完了 → 完了」（同じグループの中は新しい順）
- ゴミ箱アイコンの「削除」でタスクを消す
- 操作するたびに「追加しました」などの短いメッセージが出ます
- 別の端末で変えた内容は、画面に戻ってきたとき（タブやアプリを切り替えたとき）に読み直されます

### 合言葉

最初に開いたときだけ「合言葉」（環境変数 `APP_PASSCODE`）を聞かれます。
一度入れると、その端末では1年間覚えておきます（Cookie に保存）。
合言葉が違うと、タスクの一覧は読めません。10回続けて間違えると、10分間は試せなくなります。
`APP_PASSCODE` を変えると、すべての端末でもう一度入力が必要になります。

> 前の版（データをブラウザの localStorage に保存していた版）を使っていた端末では、
> 合言葉を入れたあと、残っていたタスクが自動でサーバーへ移されます。

### 毎朝の LINE 通知

毎朝7時（日本時間）に、次の内容が LINE に届きます。

```
おはようございます。12/3(木)のやることです。

☀️ 今日やる（1件）
・牛乳を買う

□ まだ終わっていない（1件）
・メール返信
```

## 必要な環境変数

手元では `.env.local` に、公開時は Vercel の「Settings → Environment Variables」に登録します。
名前の一覧は `.env.example` にあります（`NEXT_PUBLIC_` は付けません。どれも画面側には送られません）。

| 名前 | 中身 | どこで手に入れるか |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | Redis の REST URL | [Upstash](https://console.upstash.com/) で Redis データベースを作り、「REST API」欄からコピー |
| `UPSTASH_REDIS_REST_TOKEN` | Redis の REST TOKEN | 同上 |
| `APP_PASSCODE` | 合言葉 | 自分で決める（推測されにくいもの） |
| `LINE_CHANNEL_ACCESS_TOKEN` | LINE のチャネルアクセストークン（長期） | [LINE Developers](https://developers.line.biz/console/) で Messaging API チャネルを作り、「Messaging API設定」から発行 |
| `LINE_TO` | 送り先のユーザーID（`U` で始まる文字列） | 同じチャネルの「チャネル基本設定」の「あなたのユーザーID」。送る前に、その LINE 公式アカウントを友だち追加しておく |
| `CRON_SECRET` | Cron の URL を守る鍵 | 自分で作る（例：`openssl rand -hex 32` の結果） |

> Vercel の Marketplace から Upstash を追加した場合、変数名が `KV_REST_API_URL` などになっていることがあります。
> そのときは同じ値で `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` も登録してください。

## 手元で動かす

Node.js 20 以上が必要です。

```bash
npm install                  # 初回だけ：必要なパッケージを入れる
cp .env.example .env.local   # 初回だけ：環境変数のファイルを作り、値を入れる
npm run dev                  # 開発用サーバーを起動
```

ブラウザで http://localhost:3000 を開きます。止めるときはターミナルで `Ctrl + C`。

公開時と同じ形で確認したいときは：

```bash
npm run build    # 本番用にビルド
npm run start    # ビルドしたものを起動（http://localhost:3000）
```

## LINE 通知を確かめる

通知の URL（`/api/cron/morning`）は、`CRON_SECRET` を付けたときだけ動きます。
`?dryRun=1` を付けると、**LINE には送らずに**送る予定の文面だけを返します。

```bash
# 送らずに中身だけ確認（手元なら http://localhost:3000、公開後は Vercel の URL）
curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/cron/morning?dryRun=1"

# 実際に LINE に送る
curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/cron/morning"
```

（`$CRON_SECRET` の部分は、ターミナルで `export CRON_SECRET=...` しておくか、値に置き換えてください）

## ファイル構成

```
vercel.json              … 毎朝7時の Cron 設定（UTC 22:00 ＝ 日本時間 7:00）
.env.example             … 環境変数の名前の一覧
src/
├─ app/
│   ├─ layout.tsx        … 全体の枠（日本語設定・ページタイトル）
│   ├─ page.tsx          … トップページ（TodoApp を表示）
│   ├─ globals.css       … 全体のスタイル（Tailwind CSS）
│   └─ api/
│       ├─ login/route.ts         … 合言葉の確認・端末を覚える
│       ├─ todos/route.ts         … 一覧の読み込み・追加
│       ├─ todos/[id]/route.ts    … 完了／今日やるの切り替え・削除
│       └─ cron/morning/route.ts  … 毎朝の LINE 通知
├─ components/
│   └─ TodoApp.tsx       … 画面本体（合言葉・入力欄・一覧・メッセージ）
└─ lib/
    ├─ todos.ts          … タスクの形と並び順（画面とサーバーで共通）
    └─ server/
        ├─ auth.ts       … 合言葉のチェックと Cookie
        ├─ todoRepo.ts   … Upstash Redis への保存・読み込み
        └─ line.ts       … 通知の文面づくりと LINE への送信
```

## GitHub と Vercel で公開する

1. GitHub で空のリポジトリを作り、このフォルダを push する
2. [Vercel](https://vercel.com/) で「Add New → Project」から、そのリポジトリを選ぶ
3. 「Environment Variables」に、上の表の6つを登録してから「Deploy」を押す
   （あとから登録・変更した場合は、もう一度デプロイすると反映されます）
4. デプロイ後、Vercel の「Settings → Cron Jobs」に `/api/cron/morning` が出ていれば設定完了です

> Vercel の無料プラン（Hobby）では、Cron は指定した時刻の1時間以内のどこかで動きます（7:00〜7:59 の間に届きます）。
> きっちり7:00に送りたい場合は Pro プランが必要です。
