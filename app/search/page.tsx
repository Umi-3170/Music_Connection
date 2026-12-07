import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SearchForm from "@/components/SearchForm";
import { searchArtists } from "@/lib/wikidata";

export const metadata: Metadata = { title: "検索" };

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <>
      <SiteHeader />
      <main className="container">
        {/* 検索語（URL の ?q=）はアクセス時にしか分からないので、Suspense で囲んで後から表示する */}
        <Suspense fallback={<p className="page-title muted">検索中…</p>}>
          <Results searchParams={props.searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";

  if (!query) {
    return (
      <div className="error-box">
        <h1 className="page-title">アーティストを検索</h1>
        <SearchForm />
      </div>
    );
  }

  const results = await searchArtists(query);

  return (
    <>
      <h1 className="page-title">「{query}」の検索結果</h1>
      <div style={{ marginTop: 16 }}>
        <SearchForm defaultValue={query} />
      </div>
      {results.length === 0 ? (
        <p className="muted" style={{ margin: "24px 0 64px" }}>
          見つかりませんでした。別の表記（英語名やカタカナ）でも試してみてください。
        </p>
      ) : (
        <ul className="result-list">
          {results.map((artist) => (
            <li key={artist.id}>
              <Link href={`/artist/${artist.id}`}>
                <span className="result-name">{artist.label}</span>
                {artist.description && <span className="result-desc">{artist.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
