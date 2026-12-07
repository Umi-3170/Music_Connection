"use client";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="error-box">
      <h1 className="page-title">データを取得できませんでした</h1>
      <p className="muted">Wikidata が混み合っている可能性があります。少し待ってから、もう一度お試しください。</p>
      <button type="button" className="btn-primary" onClick={() => retry()}>
        もう一度試す
      </button>
    </div>
  );
}
