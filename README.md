# Music_Connection

アーティスト同士の「影響を受けた・与えた」つながりを図で表示し、たどりながら新しい音楽に出会えるサイト。

## 使っている技術

- Next.js（React）/ TypeScript：サイト全体
- Cytoscape.js：関係図の描画
- Wikidata（SPARQL）：影響関係のデータ（「影響を受けた（P737）」）
- Wikipedia：アーティストの説明文

## 手元で動かす

```bash
npm install
```

```bash
npm run dev
```

ブラウザで http://localhost:3000 を開く。

## ファイル構成

| 場所 | 役割 |
|---|---|
| `app/page.tsx` | トップページ |
| `app/search/page.tsx` | 検索結果ページ |
| `app/artist/[id]/page.tsx` | 関係図ページ（例: `/artist/Q1299`） |
| `app/api/artist/[id]/route.ts` | 図を広げるときにブラウザから呼ばれる API |
| `components/ArtistExplorer.tsx` | 関係図ページの本体（選択・広げる処理、詳細パネル） |
| `components/InfluenceGraph.tsx` | Cytoscape.js で図を描く部品 |
| `lib/wikidata.ts` | Wikidata / Wikipedia からデータを取る処理 |
| `app/globals.css` | 見た目（色などの設定） |

## 公開するとき

環境変数 `WIKIMEDIA_USER_AGENT` に、サイト名と連絡先を入れた値を設定する（Wikimedia のルール）。
例: `MusicConnection/1.0 (https://あなたのサイトのURL)`
