"use client";
// 関係図ページの本体。どのアーティストを選んでいるか・どこまで広げたかを管理し、
// 図（InfluenceGraph）と詳細パネル（ArtistPanel）に渡す。
import { useMemo, useState } from "react";
import Link from "next/link";
import type { ArtistDetail, ArtistSummary } from "@/lib/wikidata";
import InfluenceGraph, { type GraphEdge, type GraphNode } from "./InfluenceGraph";

const GRAPH_LIMIT = 12; // 1人あたり、図に出す人数（左右それぞれ）。多すぎると見づらいため
const LIST_LIMIT = 20; // パネルの一覧に最初から出す人数

export default function ArtistExplorer({ initial }: { initial: ArtistDetail }) {
  const [details, setDetails] = useState<Record<string, ArtistDetail>>({ [initial.id]: initial });
  const [expanded, setExpanded] = useState<string[]>([initial.id]); // つながりを広げたアーティスト
  const [extra, setExtra] = useState<string[]>([]); // 一覧から選ばれて、上限を超えて図に追加した人
  const [selectedId, setSelectedId] = useState(initial.id);
  const [history, setHistory] = useState<string[]>([initial.id]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [show, setShow] = useState({ in: true, out: true });

  // これまでに取得した全員の名前などを ID で引けるようにする
  const known = useMemo(() => {
    const map = new Map<string, ArtistSummary>();
    for (const d of Object.values(details)) {
      for (const a of [...d.influencedBy, ...d.influenced]) if (!map.has(a.id)) map.set(a.id, a);
    }
    for (const d of Object.values(details)) map.set(d.id, d);
    return map;
  }, [details]);

  // 図に出すノードと矢印を組み立てる
  const graph = useMemo(() => {
    const nodes = new Map<string, GraphNode>();
    const edges = new Map<string, GraphEdge>();
    const extraSet = new Set(extra);
    const addEdge = (source: string, target: string) => edges.set(`${source}->${target}`, { source, target });

    for (const id of expanded) {
      const d = details[id];
      if (!d) continue;
      if (!nodes.has(id)) nodes.set(id, { id, label: d.label });
      const pick = (list: ArtistSummary[]) => list.filter((a, i) => i < GRAPH_LIMIT || extraSet.has(a.id));
      for (const a of pick(d.influencedBy)) {
        if (!nodes.has(a.id)) nodes.set(a.id, { id: a.id, label: a.label, parent: id, side: "in" });
        addEdge(a.id, id);
      }
      for (const a of pick(d.influenced)) {
        if (!nodes.has(a.id)) nodes.set(a.id, { id: a.id, label: a.label, parent: id, side: "out" });
        addEdge(id, a.id);
      }
    }
    // 上限で省いた関係でも、両方のアーティストが図にいるなら矢印は引く
    for (const id of expanded) {
      const d = details[id];
      if (!d) continue;
      for (const a of d.influencedBy) if (nodes.has(a.id)) addEdge(a.id, id);
      for (const a of d.influenced) if (nodes.has(a.id)) addEdge(id, a.id);
    }
    return { nodes: [...nodes.values()], edges: [...edges.values()], nodeIds: new Set(nodes.keys()) };
  }, [details, expanded, extra]);

  /** アーティストを選ぶ。まだデータがなければ取得して、つながりを図に追加する */
  async function select(id: string) {
    setSelectedId(id);
    setErrorId(null);
    setHistory((h) => (h[h.length - 1] === id ? h : [...h.filter((x) => x !== id), id]));
    if (details[id]) {
      setExpanded((e) => (e.includes(id) ? e : [...e, id]));
      return;
    }
    setLoadingId(id);
    try {
      const res = await fetch(`/api/artist/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as ArtistDetail;
      setDetails((prev) => ({ ...prev, [id]: data }));
      setExpanded((e) => (e.includes(id) ? e : [...e, id]));
    } catch {
      setErrorId(id);
    } finally {
      setLoadingId((current) => (current === id ? null : current));
    }
  }

  function selectFromList(id: string) {
    if (!graph.nodeIds.has(id)) setExtra((x) => [...x, id]);
    void select(id);
  }

  const selected = details[selectedId];
  const selectedName = known.get(selectedId)?.label ?? selectedId;

  return (
    <>
      <nav aria-label="たどった履歴">
        <ol className="breadcrumb">
          <li>たどった履歴：</li>
          {history.slice(-8).map((id, i, arr) => (
            <li key={id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {i > 0 && <span aria-hidden="true">›</span>}
              {i === arr.length - 1 ? (
                <span aria-current="true">{known.get(id)?.label ?? id}</span>
              ) : (
                <button type="button" onClick={() => void select(id)}>
                  {known.get(id)?.label ?? id}
                </button>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="explorer">
        <InfluenceGraph
          nodes={graph.nodes}
          edges={graph.edges}
          expandedIds={expanded}
          selectedId={selectedId}
          loadingId={loadingId}
          show={show}
          onToggle={(side) => setShow((s) => ({ ...s, [side]: !s[side] }))}
          onSelect={(id) => void select(id)}
        />

        <aside aria-label="アーティスト詳細" className="panel" aria-busy={loadingId === selectedId}>
          {selected ? (
            <ArtistPanel key={selected.id} artist={selected} isRoot={selected.id === initial.id} onPick={selectFromList} />
          ) : (
            <div className="panel-head">
              <span className="panel-kicker">選択中のアーティスト</span>
              <h1>{selectedName}</h1>
              {errorId === selectedId ? (
                <>
                  <p className="muted">データを取得できませんでした。</p>
                  <button type="button" className="btn-primary" onClick={() => void select(selectedId)}>
                    もう一度試す
                  </button>
                </>
              ) : (
                <p className="muted">読み込み中…</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function ArtistPanel({
  artist,
  isRoot,
  onPick,
}: {
  artist: ArtistDetail;
  isRoot: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <>
      <div className="panel-head">
        <span className="panel-kicker">選択中のアーティスト</span>
        <h1>{artist.label}</h1>
        {artist.enLabel && artist.enLabel !== artist.label && <span className="muted">{artist.enLabel}</span>}
      </div>

      <dl className="facts">
        {artist.period && (
          <>
            <dt>{artist.period.label}</dt>
            <dd>{artist.period.value}</dd>
          </>
        )}
        {artist.origin && (
          <>
            <dt>出身</dt>
            <dd>{artist.origin}</dd>
          </>
        )}
        {artist.genres.length > 0 && (
          <>
            <dt>ジャンル</dt>
            <dd>{artist.genres.slice(0, 6).join("、")}</dd>
          </>
        )}
      </dl>

      {artist.extract ? <p className="extract">{artist.extract}</p> : artist.description && <p className="extract">{artist.description}</p>}

      <div className="links">
        {artist.wikipediaUrl && (
          <a href={artist.wikipediaUrl} target="_blank" rel="noreferrer">
            Wikipedia で詳しく読む ↗
          </a>
        )}
        <a href={artist.wikidataUrl} target="_blank" rel="noreferrer">
          Wikidata ↗
        </a>
      </div>

      <RelationList title="影響を受けた" side="in" list={artist.influencedBy} onPick={onPick} />
      <RelationList title="影響を与えた" side="out" list={artist.influenced} onPick={onPick} />

      {!isRoot && (
        <Link href={`/artist/${artist.id}`} className="btn-primary">
          このアーティストを中心に表示し直す
        </Link>
      )}
    </>
  );
}

function RelationList({
  title,
  side,
  list,
  onPick,
}: {
  title: string;
  side: "in" | "out";
  list: ArtistSummary[];
  onPick: (id: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? list : list.slice(0, LIST_LIMIT);
  return (
    <div className={`rel ${side}`}>
      <h2>
        {title}（{list.length}）
      </h2>
      {list.length === 0 ? (
        <p className="small">Wikidata に登録がありません</p>
      ) : (
        <ul className="rel-list">
          {visible.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => onPick(a.id)} title={a.description ?? undefined}>
                {a.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.length > LIST_LIMIT && (
        <button type="button" className="more-btn" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "閉じる" : `すべて表示（${list.length}件）`}
        </button>
      )}
    </div>
  );
}
