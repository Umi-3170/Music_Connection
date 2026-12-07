import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ArtistExplorer from "@/components/ArtistExplorer";
import { getArtist } from "@/lib/wikidata";

export async function generateMetadata(props: PageProps<"/artist/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const artist = await getArtist(id).catch(() => null);
  return { title: artist ? `${artist.label} の影響関係` : "関係図" };
}

export default function ArtistPage(props: PageProps<"/artist/[id]">) {
  return (
    <>
      <SiteHeader showSearch />
      <main className="container-wide explorer-main">
        <Suspense fallback={<p className="muted">Wikidata からデータを取得しています…</p>}>
          <Explorer params={props.params} />
        </Suspense>
      </main>
    </>
  );
}

async function Explorer({ params }: { params: PageProps<"/artist/[id]">["params"] }) {
  const { id } = await params;
  const artist = await getArtist(id);
  if (!artist) notFound();
  // key を付けると、別のアーティストのページに移ったときに図が作り直される
  return <ArtistExplorer key={artist.id} initial={artist} />;
}
