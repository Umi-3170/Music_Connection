import Link from "next/link";
import SearchForm from "./SearchForm";

/** 全ページ共通のヘッダー。showSearch を付けると小さい検索欄を表示する */
export default function SiteHeader({ showSearch = false }: { showSearch?: boolean }) {
  return (
    <header className="site-header">
      <div className="container-wide site-header-inner">
        <Link href="/" className="logo">
          <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="7" cy="7" r="3" />
            <circle cx="21" cy="10" r="3" />
            <circle cx="12" cy="21" r="3" />
            <path d="M9.5 8.5 L18.5 9.5 M8.5 9.5 L11 18 M19 12.5 L14 19" />
          </svg>
          <span>Music Connection</span>
        </Link>
        {showSearch ? (
          <SearchForm compact />
        ) : (
          <nav aria-label="メインメニュー" className="nav">
            <Link href="/">探す</Link>
            <Link href="/#how">使い方</Link>
          </nav>
        )}
      </div>
    </header>
  );
}
