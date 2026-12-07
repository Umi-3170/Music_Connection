// Wikidata / Wikipedia からデータを取ってくる処理をまとめたファイル。
// 画面側（app/ 以下）はここにある関数だけを呼び出す。
import { cacheLife } from "next/cache";

// ---------- 型（データの形） ----------

/** 一覧や関係図で使う、アーティストの最小限の情報 */
export type ArtistSummary = {
  id: string; // Wikidata の ID（例: "Q1299"）
  label: string; // 表示名（日本語、なければ英語）
  description: string | null; // 短い説明
  sitelinks: number; // 何言語の Wikipedia に記事があるか（有名度の目安）
};

/** 詳細パネルで使う、アーティストの情報 */
export type ArtistDetail = ArtistSummary & {
  enLabel: string | null;
  period: { label: string; value: string } | null; // 活動期間 or 生没年
  origin: string | null;
  genres: string[];
  wikipediaUrl: string | null;
  wikidataUrl: string;
  extract: string | null; // Wikipedia 記事の冒頭
  influencedBy: ArtistSummary[]; // 影響を受けた
  influenced: ArtistSummary[]; // 影響を与えた
};

// ---------- 共通の設定 ----------

const SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";

// Wikimedia は「誰からのアクセスか」を User-Agent で名乗ることを求めている。
// 公開時は環境変数 WIKIMEDIA_USER_AGENT に連絡先入りの値を設定する。
const USER_AGENT = process.env.WIKIMEDIA_USER_AGENT ?? "music-connection-app/0.1";

/** "Q123" の形かどうか（不正な ID で問い合わせないためのチェック） */
export function isWikidataId(id: string): boolean {
  return /^Q\d+$/.test(id);
}

/** 音楽関係者かどうかを判定するための SPARQL の部品 */
function musicFilter(v: string): string {
  // 職業: ミュージシャン, 歌手, 作曲家, シンガーソングライター, ギタリスト, ピアニスト, ラッパー,
  //       音楽プロデューサー, ソングライター, ドラマー, ベーシスト, DJ, 指揮者, ヴァイオリニスト,
  //       オルガニスト, バンドリーダー, マルチプレイヤー
  const occupations =
    "wd:Q639669 wd:Q177220 wd:Q36834 wd:Q488205 wd:Q855091 wd:Q486748 wd:Q2252262 wd:Q183945 wd:Q753110 wd:Q386854 wd:Q584301 wd:Q130857 wd:Q158852 wd:Q1259917 wd:Q765778 wd:Q806349 wd:Q1327329";
  // 種類: 音楽グループ, ロックバンド, 音楽アンサンブル, ガールズグループ, ボーイズグループ, デュオ, オーケストラ
  const classes = "wd:Q215380 wd:Q5741069 wd:Q2088357 wd:Q641066 wd:Q216337 wd:Q9212979 wd:Q42998";
  return `
    OPTIONAL { ${v} wdt:P1303 ?ins . }
    OPTIONAL { ${v} wdt:P264 ?lab . }
    OPTIONAL { ${v} wdt:P106 ?occ . VALUES ?occ { ${occupations} } }
    OPTIONAL { ${v} wdt:P31 ?cls . VALUES ?cls { ${classes} } }
    FILTER(BOUND(?ins) || BOUND(?lab) || BOUND(?occ) || BOUND(?cls))`;
}

// ---------- 通信の共通処理 ----------

async function getJson(url: string, init: RequestInit = {}, retries = 2): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...init.headers },
  });
  // 混雑（429）や一時的なエラー（5xx）のときは少し待ってやり直す
  if ((res.status === 429 || res.status >= 500) && retries > 0) {
    const seconds = Math.min(Number(res.headers.get("retry-after")) || 2, 10);
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    return getJson(url, init, retries - 1);
  }
  if (!res.ok) throw new Error(`Request failed (${res.status}): ${url.split("?")[0]}`);
  return res.json();
}

type Binding = Record<string, { value: string } | undefined>;

async function sparql(query: string): Promise<Binding[]> {
  const data = (await getJson(SPARQL_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/sparql-results+json",
    },
    body: new URLSearchParams({ query }).toString(),
  })) as { results: { bindings: Binding[] } };
  return data.results.bindings;
}

/** "http://www.wikidata.org/entity/Q1299" → "Q1299" */
function idFromUri(uri: string): string {
  return uri.slice(uri.lastIndexOf("/") + 1);
}

/** ラベルが見つからないと ID がそのまま返ってくるので、それは捨てる */
function cleanLabel(value: string | undefined): string | null {
  if (!value || isWikidataId(value)) return null;
  return value;
}

/** SPARQL の結果を ID ごとにまとめて ArtistSummary にする（同じ人が複数行で返るため） */
function toSummaries(rows: Binding[], v: string): Map<string, ArtistSummary> {
  const map = new Map<string, ArtistSummary>();
  for (const row of rows) {
    const uri = row[v]?.value;
    if (!uri) continue;
    const id = idFromUri(uri);
    if (map.has(id)) continue;
    map.set(id, {
      id,
      label: cleanLabel(row[`${v}Label`]?.value) ?? id,
      description: row[`${v}Description`]?.value ?? null,
      sitelinks: Number(row.links?.value ?? 0),
    });
  }
  return map;
}

const byFame = (a: ArtistSummary, b: ArtistSummary) => b.sitelinks - a.sitelinks;

// ---------- 公開する関数 ----------

/** 名前でアーティストを検索する（音楽関係者だけに絞る） */
export async function searchArtists(query: string): Promise<ArtistSummary[]> {
  "use cache";
  cacheLife("days");

  // Wikidata の名前検索（EntitySearch）を SPARQL の中から呼び、音楽関係者だけに絞る。
  // JSON.stringify で文字列を囲むと、" や \ が正しくエスケープされる
  const rows = await sparql(`
    SELECT ?item ?itemLabel ?itemDescription ?links ?num WHERE {
      SERVICE wikibase:mwapi {
        bd:serviceParam wikibase:api "EntitySearch" ;
                        wikibase:endpoint "www.wikidata.org" ;
                        mwapi:search ${JSON.stringify(query)} ;
                        mwapi:language "ja" ;
                        mwapi:limit 50 .
        ?item wikibase:apiOutputItem mwapi:item .
        ?num wikibase:apiOrdinal true .
      }
      OPTIONAL { ?item wikibase:sitelinks ?links . }
      ${musicFilter("?item")}
      SERVICE wikibase:label { bd:serviceParam wikibase:language "ja,en". }
    } ORDER BY ?num`); // ?num = 検索の関連度順
  return [...toSummaries(rows, "item").values()];
}

/** アーティストの詳細と、影響関係をまとめて取得する。見つからなければ null */
export async function getArtist(id: string): Promise<ArtistDetail | null> {
  "use cache";
  cacheLife("days");

  if (!isWikidataId(id)) return null;

  const [detailRows, relationRows] = await Promise.all([
    sparql(`
      SELECT ?itemLabel ?itemDescription ?enLabel ?links ?article
             ?start ?end ?birth ?death ?originLabel ?genreLabel WHERE {
        VALUES ?item { wd:${id} }
        OPTIONAL { ?item rdfs:label ?enLabel . FILTER(LANG(?enLabel) = "en") }
        OPTIONAL { ?item wikibase:sitelinks ?links . }
        OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://ja.wikipedia.org/> . }
        OPTIONAL { ?item wdt:P571 ?start . }
        OPTIONAL { ?item wdt:P576 ?end . }
        OPTIONAL { ?item wdt:P569 ?birth . }
        OPTIONAL { ?item wdt:P570 ?death . }
        OPTIONAL { { ?item wdt:P740 ?origin . } UNION { ?item wdt:P19 ?origin . } }
        OPTIONAL { ?item wdt:P136 ?genre . }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "ja,en". }
      }`),
    sparql(`
      SELECT ?dir ?other ?otherLabel ?otherDescription ?links WHERE {
        { wd:${id} wdt:P737 ?other . BIND("in" AS ?dir) }
        UNION
        { ?other wdt:P737 wd:${id} . BIND("out" AS ?dir) }
        OPTIONAL { ?other wikibase:sitelinks ?links . }
        ${musicFilter("?other")}
        SERVICE wikibase:label { bd:serviceParam wikibase:language "ja,en". }
      }`),
  ]);

  const first = detailRows[0];
  const label = cleanLabel(first?.itemLabel?.value);
  if (!first || !label) return null;

  // 複数行に分かれて返ってくる値を集める
  const pick = (key: string) => detailRows.map((r) => r[key]?.value).find((v) => v);
  const genres = [...new Set(detailRows.map((r) => cleanLabel(r.genreLabel?.value)).filter((g) => g !== null))];
  const origin = detailRows.map((r) => cleanLabel(r.originLabel?.value)).find((o) => o) ?? null;
  const wikipediaUrl = pick("article") ?? null;

  const inRows = relationRows.filter((r) => r.dir?.value === "in");
  const outRows = relationRows.filter((r) => r.dir?.value === "out");

  return {
    id,
    label,
    description: first.itemDescription?.value ?? null,
    sitelinks: Number(first.links?.value ?? 0),
    enLabel: first.enLabel?.value ?? null,
    period: formatPeriod(pick("start"), pick("end"), pick("birth"), pick("death")),
    origin,
    genres,
    wikipediaUrl,
    wikidataUrl: `https://www.wikidata.org/wiki/${id}`,
    extract: wikipediaUrl ? await getWikipediaExtract(wikipediaUrl) : null,
    influencedBy: [...toSummaries(inRows, "other").values()].sort(byFame),
    influenced: [...toSummaries(outRows, "other").values()].sort(byFame),
  };
}

/** Wikipedia 記事の冒頭部分を取得する。失敗しても画面は出したいので null を返す */
async function getWikipediaExtract(articleUrl: string): Promise<string | null> {
  try {
    const title = articleUrl.slice(articleUrl.lastIndexOf("/") + 1);
    const data = (await getJson(`https://ja.wikipedia.org/api/rest_v1/page/summary/${title}`)) as {
      extract?: string;
    };
    return data.extract ?? null;
  } catch {
    return null;
  }
}

/** 日付の文字列（"1960-01-01T00:00:00Z"）から年だけ取り出す */
function year(value: string | undefined): string | null {
  const match = value?.match(/^(-?\d+)-/);
  return match ? `${Number(match[1])}年` : null;
}

function formatPeriod(start?: string, end?: string, birth?: string, death?: string) {
  if (start) return { label: "活動期間", value: `${year(start)} – ${year(end) ?? ""}` };
  if (birth) return { label: "生没年", value: `${year(birth)} – ${year(death) ?? ""}` };
  return null;
}
