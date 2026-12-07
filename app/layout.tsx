import type { Metadata } from "next";
import { Noto_Sans_JP } from "next/font/google";
import "./globals.css";

// 日本語フォント。CSS からは var(--font-noto) で使える
const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto",
  weight: ["400", "500", "700"],
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Music Connection",
    template: "%s | Music Connection",
  },
  description: "アーティスト同士の「影響を受けた・与えた」つながりを図でたどり、新しい音楽に出会えるサイト。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={notoSansJP.variable}>
      <body>
        {children}
        <footer className="site-footer">
          <div className="container site-footer-inner">
            <span>
              データ出典：<a href="https://www.wikidata.org/">Wikidata</a>（CC0）／
              <a href="https://ja.wikipedia.org/">Wikipedia</a>（CC BY-SA）
            </span>
            <span>© Music Connection</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
