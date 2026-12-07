import Form from "next/form";

/** アーティスト名の検索フォーム。送信すると /search?q=... に移動する */
export default function SearchForm({ compact = false, defaultValue = "" }: { compact?: boolean; defaultValue?: string }) {
  const inputId = compact ? "q-compact" : "q";
  return (
    <Form action="/search" role="search" className={compact ? "search-form compact" : "search-form"}>
      <label htmlFor={inputId} className={compact ? "visually-hidden" : undefined}>
        アーティスト名で探す
      </label>
      <div className="search-row">
        <input
          id={inputId}
          name="q"
          type="search"
          required
          defaultValue={defaultValue}
          placeholder={compact ? "アーティストを検索" : "例：ビートルズ"}
        />
        <button type="submit" className="btn-primary">
          検索
        </button>
      </div>
    </Form>
  );
}
