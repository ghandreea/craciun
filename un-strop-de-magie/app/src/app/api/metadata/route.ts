import { requireUser } from "@/lib/server/auth";
import { importProduct, MetadataError } from "@/lib/server/metadata";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Small per-instance rate limit: 20 imports per user per minute.
const hits = new Map<string, number[]>();
function limited(userId: string): boolean {
  const now = Date.now();
  const list = (hits.get(userId) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(userId, list);
  return list.length > 20;
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (!user) return Response.json({ error: "not_authenticated" }, { status: 401 });
  if (limited(user.id)) return Response.json({ error: "rate_limited" }, { status: 429 });

  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_url" }, { status: 400 });
  }
  if (typeof body.url !== "string") return Response.json({ error: "invalid_url" }, { status: 400 });

  try {
    const data = await importProduct(body.url);
    if (!data.image) console.warn("metadata import without image", JSON.stringify({ host: new URL(data.url).hostname }));
    return Response.json(data, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const code = e instanceof MetadataError ? e.code : "fetch_failed";
    let host = "";
    try {
      host = new URL(body.url).hostname;
    } catch {}
    // Host and reason only, so failures can be diagnosed in the hosting logs.
    console.warn("metadata import failed", JSON.stringify({ host, code, detail: e instanceof Error ? e.message : String(e) }));
    const status = code === "invalid_url" || code === "blocked_destination" ? 400 : 422;
    return Response.json({ error: code }, { status });
  }
}
