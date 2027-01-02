import { prisma } from "@yamacommerce/database";

export const dynamic = "force-dynamic";

/** Santé du service pour la surveillance (heartbeat) : application ET base joignables.
 *  Aucune information interne dans la réponse. */
export async function GET() {
  try {
    await Promise.race([prisma.$queryRaw`SELECT 1`, new Promise((_, reject) => setTimeout(() => reject(new Error("délai")), 3000))]);
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
