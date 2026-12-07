import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="container error-box">
        <h1 className="page-title">ページが見つかりませんでした</h1>
        <Link href="/" className="btn-primary">
          トップへ戻る
        </Link>
      </main>
    </>
  );
}
