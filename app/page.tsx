import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SearchForm from "@/components/SearchForm";

// トップページに出す例（Wikidata の ID と表示名）
const EXAMPLES = [
  { id: "Q1299", label: "ビートルズ" },
  { id: "Q392", label: "ボブ・ディラン" },
  { id: "Q303", label: "エルヴィス・プレスリー" },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="container hero">
          <div className="hero-text">
            <p className="eyebrow">音楽の影響関係マップ</p>
            <h1>
              好きな音楽の、
              <br />
              ルーツと未来をたどろう。
            </h1>
            <p className="lead">
              アーティスト同士の「影響を受けた・与えた」つながりを図で表示します。クリックするたびに図が広がり、まだ知らない音楽に出会えます。
            </p>
            <SearchForm />
            <ul className="chips" aria-label="例">
              <li className="muted" style={{ fontSize: 14 }}>
                例：
              </li>
              {EXAMPLES.map((ex) => (
                <li key={ex.id}>
                  <Link href={`/artist/${ex.id}`} className="chip">
                    {ex.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="hero-art">
            <HeroArt />
          </div>
        </section>

        <section id="how" className="how">
          <div className="container how-inner">
            <h2>使い方</h2>
            <ol className="steps">
              <li className="card">
                <span className="step-num">STEP 1</span>
                <h3>アーティストを探す</h3>
                <p>好きなアーティストの名前を入力します。</p>
              </li>
              <li className="card">
                <span className="step-num">STEP 2</span>
                <h3>つながりを見る</h3>
                <p>影響を受けたアーティストがオレンジ、影響を与えたアーティストが青の矢印で表示されます。</p>
              </li>
              <li className="card">
                <span className="step-num">STEP 3</span>
                <h3>たどって広げる</h3>
                <p>気になるアーティストをクリックすると、その人のつながりが図に追加されます。</p>
              </li>
            </ol>
          </div>
        </section>
      </main>
    </>
  );
}

/** トップの飾りの図（意味は持たないので読み上げ対象外） */
function HeroArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 420 380" style={{ width: "100%", maxWidth: 440, height: "auto" }}>
      <g stroke="#F2A65A" strokeWidth="2" opacity="0.8">
        <path d="M70 80 L190 175" />
        <path d="M60 250 L188 200" />
        <path d="M150 330 L200 220" />
      </g>
      <g stroke="#6CA8FF" strokeWidth="2" opacity="0.8">
        <path d="M230 175 L340 70" />
        <path d="M235 195 L370 220" />
        <path d="M225 220 L300 330" />
      </g>
      <g stroke="#3A4258" strokeWidth="1.5">
        <path d="M70 80 L30 30" />
        <path d="M340 70 L395 40" />
        <path d="M300 330 L380 350" />
        <path d="M60 250 L20 300" />
      </g>
      <circle cx="210" cy="195" r="34" fill="#F5F6FA" />
      <g fill="#181C28" stroke="#F2A65A" strokeWidth="2.5">
        <circle cx="70" cy="80" r="18" />
        <circle cx="60" cy="250" r="18" />
        <circle cx="150" cy="330" r="18" />
      </g>
      <g fill="#181C28" stroke="#6CA8FF" strokeWidth="2.5">
        <circle cx="340" cy="70" r="18" />
        <circle cx="370" cy="220" r="18" />
        <circle cx="300" cy="330" r="18" />
      </g>
      <g fill="#2A3042">
        <circle cx="30" cy="30" r="8" />
        <circle cx="395" cy="40" r="8" />
        <circle cx="380" cy="350" r="8" />
        <circle cx="20" cy="300" r="8" />
      </g>
    </svg>
  );
}
