"use client";
// Cytoscape.js で関係図を描く部品。
// 受け取った nodes / edges を図に反映し、ノードがクリックされたら onSelect を呼ぶ。
import { useEffect, useRef } from "react";
import cytoscape, { type Core, type StylesheetJson } from "cytoscape";

export type GraphNode = {
  id: string;
  label: string;
  parent?: string; // どのノードを広げたときに追加されたか（配置に使う）
  side?: "in" | "out"; // parent から見て「影響を受けた側」か「与えた側」か
};
export type GraphEdge = { source: string; target: string }; // source が target に影響を与えた

type Props = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  expandedIds: string[];
  selectedId: string;
  loadingId: string | null;
  show: { in: boolean; out: boolean };
  onToggle: (side: "in" | "out") => void;
  onSelect: (id: string) => void;
};

const ORANGE = "#F2A65A";
const BLUE = "#6CA8FF";

function buildStyle(fontFamily: string): StylesheetJson {
  return [
    {
      selector: "node",
      style: {
        "background-color": "#181C28",
        "border-width": 2.5,
        "border-color": "#4A5268",
        width: 34,
        height: 34,
        label: "data(label)",
        color: "#E8EAF0",
        "font-family": fontFamily,
        "font-size": 13,
        "text-valign": "bottom",
        "text-margin-y": 6,
        "text-wrap": "wrap",
        "text-max-width": "140px",
        "text-outline-color": "#131722",
        "text-outline-width": 3,
      },
    },
    { selector: "node.expanded", style: { width: 44, height: 44, "background-color": "#2A3042" } },
    { selector: "node.in", style: { "border-color": ORANGE } },
    { selector: "node.out", style: { "border-color": BLUE } },
    {
      selector: "node.selected",
      style: {
        "background-color": "#F5F6FA",
        "border-color": "#F5F6FA",
        width: 64,
        height: 64,
        "font-size": 16,
        "font-weight": "bold",
      },
    },
    { selector: "node.loading", style: { "border-style": "dashed", "border-color": "#F5F6FA" } },
    {
      selector: "edge",
      style: {
        width: 1.5,
        "line-color": "#3A4258",
        "target-arrow-shape": "triangle",
        "target-arrow-color": "#3A4258",
        "curve-style": "bezier",
      },
    },
    { selector: "edge.in", style: { width: 2.5, "line-color": ORANGE, "target-arrow-color": ORANGE } },
    { selector: "edge.out", style: { width: 2.5, "line-color": BLUE, "target-arrow-color": BLUE } },
    { selector: ".hidden", style: { display: "none" } },
  ];
}

type Point = { x: number; y: number };

/** center を中心に、angle の向きへ扇形（中心角 span）にノードを並べる */
function placeOnArc(positions: Map<string, Point>, ids: string[], center: Point, angle: number, span: number) {
  const n = ids.length;
  if (n === 0) return;
  const step = Math.min(0.35, span / Math.max(n - 1, 1)); // ノード同士の角度の間隔
  const radius = Math.max(230, 62 / step); // 人数が多いほど半径を大きくして重なりを防ぐ
  ids.forEach((id, i) => {
    const a = angle + (i - (n - 1) / 2) * step;
    positions.set(id, { x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) });
  });
}

/**
 * 新しく追加するノードの位置を決める。
 * - 最初のアーティスト: 左に「影響を受けた」、右に「影響を与えた」を並べる
 * - あとから広げたアーティスト: 図の外側に向かって扇形に並べ、既存の図と重なりにくくする
 */
function placeNewNodes(cy: Core, newNodes: GraphNode[]) {
  const positions = new Map<string, Point>();
  const byParent = new Map<string, GraphNode[]>();
  for (const node of newNodes) {
    if (!node.parent) positions.set(node.id, { x: 0, y: 0 });
    else byParent.set(node.parent, [...(byParent.get(node.parent) ?? []), node]);
  }
  const existing = cy.nodes();
  const centroid = existing.empty()
    ? { x: 0, y: 0 }
    : {
        x: existing.toArray().reduce((s, n) => s + n.position().x, 0) / existing.length,
        y: existing.toArray().reduce((s, n) => s + n.position().y, 0) / existing.length,
      };

  for (const [parentId, group] of byParent) {
    const parentNode = cy.getElementById(parentId);
    const center = parentNode.nonempty() ? parentNode.position() : positions.get(parentId) ?? { x: 0, y: 0 };
    const ins = group.filter((n) => n.side === "in").map((n) => n.id);
    const outs = group.filter((n) => n.side === "out").map((n) => n.id);

    if (parentNode.empty()) {
      placeOnArc(positions, ins, center, Math.PI, (Math.PI * 2) / 3); // 左
      placeOnArc(positions, outs, center, 0, (Math.PI * 2) / 3); // 右
    } else {
      // 図の重心から parent へ向かう方向 = 外側
      const outward = Math.atan2(center.y - centroid.y, center.x - centroid.x);
      const ids = [...ins, ...outs];
      placeOnArc(positions, ids, center, outward, (Math.PI * 5) / 6);
    }
  }
  return positions;
}

export default function InfluenceGraph(props: Props) {
  const { nodes, edges, expandedIds, selectedId, loadingId, show, onToggle, onSelect } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // 1) 最初の1回だけ Cytoscape を準備する
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const cy = cytoscape({
      container,
      style: buildStyle(getComputedStyle(document.body).fontFamily),
      minZoom: 0.15,
      maxZoom: 3,
    });
    cy.on("tap", "node", (event) => onSelectRef.current(event.target.id()));
    cy.on("mouseover", "node", () => (container.style.cursor = "pointer"));
    cy.on("mouseout", "node", () => (container.style.cursor = "default"));
    cyRef.current = cy;
    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  // 2) ノード・矢印が増えたら図に追加する
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const isFirst = cy.nodes().empty();
    const newNodes = nodes.filter((n) => cy.getElementById(n.id).empty());
    const positions = placeNewNodes(cy, newNodes);

    cy.batch(() => {
      const nodeIds = new Set(nodes.map((n) => n.id));
      cy.nodes().filter((n) => !nodeIds.has(n.id())).remove();
      cy.add(newNodes.map((n) => ({ group: "nodes" as const, data: { id: n.id, label: n.label }, position: positions.get(n.id) })));
      for (const e of edges) {
        const id = `${e.source}->${e.target}`;
        if (cy.getElementById(id).empty()) cy.add({ group: "edges", data: { id, source: e.source, target: e.target } });
      }
    });

    if (isFirst) {
      cy.fit(undefined, 40);
    } else if (newNodes.length > 0) {
      const focus = cy.getElementById(selectedId).closedNeighborhood();
      cy.animate({ fit: { eles: focus, padding: 50 } }, { duration: 500 });
    }
  }, [nodes, edges, selectedId]);

  // 3) 選択中のアーティストに合わせて色分け・表示切り替えをする
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass("selected in out hidden loading expanded");
      for (const id of expandedIds) cy.getElementById(id).addClass("expanded");
      const selected = cy.getElementById(selectedId);
      selected.addClass("selected");
      const inEdges = selected.incomers("edge"); // 選択中の人が「影響を受けた」矢印
      const outEdges = selected.outgoers("edge"); // 選択中の人が「影響を与えた」矢印
      inEdges.addClass("in");
      inEdges.sources().addClass("in");
      outEdges.addClass("out");
      outEdges.targets().addClass("out");
      if (!show.in) {
        inEdges.addClass("hidden");
        inEdges.sources().difference(outEdges.targets()).difference(selected).addClass("hidden");
      }
      if (!show.out) {
        outEdges.addClass("hidden");
        outEdges.targets().difference(inEdges.sources()).difference(selected).addClass("hidden");
      }
      cy.nodes(".hidden").connectedEdges().addClass("hidden");
      if (loadingId) cy.getElementById(loadingId).addClass("loading");
    });
  }, [nodes, edges, expandedIds, selectedId, loadingId, show]);

  const zoomBy = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.animate(
      { zoom: { level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } },
      { duration: 200 },
    );
  };
  const fitAll = () => {
    const cy = cyRef.current;
    cy?.animate({ fit: { eles: cy.elements(":visible"), padding: 40 } }, { duration: 400 });
  };

  return (
    <section aria-label="関係図" className="graph-card">
      <div className="toolbar">
        <div className="toolbar-group" role="group" aria-label="表示する関係">
          <button type="button" className="toggle in" aria-pressed={show.in} onClick={() => onToggle("in")}>
            <span className="dot" aria-hidden="true" />
            影響を受けた
          </button>
          <button type="button" className="toggle out" aria-pressed={show.out} onClick={() => onToggle("out")}>
            <span className="dot" aria-hidden="true" />
            影響を与えた
          </button>
        </div>
        <div className="toolbar-group">
          <button type="button" className="icon-btn big" aria-label="縮小" onClick={() => zoomBy(0.8)}>
            −
          </button>
          <button type="button" className="icon-btn big" aria-label="拡大" onClick={() => zoomBy(1.25)}>
            ＋
          </button>
          <button type="button" className="icon-btn" onClick={fitAll}>
            全体を表示
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        className="graph-canvas"
        role="img"
        aria-label="影響関係の図。同じ内容は右側（または下）の一覧からも選べます。"
      />
      <div className="legend">
        <span>
          オレンジの矢印：選択中のアーティストが<b className="in">影響を受けた</b>
        </span>
        <span>
          青の矢印：選択中のアーティストが<b className="out">影響を与えた</b>
        </span>
        <span>アーティストをクリックすると、その人のつながりが追加されます（スクロールで拡大・縮小、ドラッグで移動）</span>
      </div>
    </section>
  );
}
