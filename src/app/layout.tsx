import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ToDo リスト",
  description: "タスクの追加・完了・削除ができるシンプルな ToDo リスト",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
