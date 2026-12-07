// 関係図で別のアーティストをクリックしたときに、ブラウザから呼ばれる API
// 例: GET /api/artist/Q1299
import { getArtist, isWikidataId } from "@/lib/wikidata";

export async function GET(_request: Request, ctx: RouteContext<"/api/artist/[id]">) {
  const { id } = await ctx.params;
  if (!isWikidataId(id)) {
    return Response.json({ error: "invalid id" }, { status: 400 });
  }
  try {
    const artist = await getArtist(id);
    if (!artist) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json(artist);
  } catch {
    return Response.json({ error: "upstream error" }, { status: 502 });
  }
}
