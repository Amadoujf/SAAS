import { NextResponse, type NextRequest } from "next/server";
import { resolveDashboardTenant } from "@/lib/orders/dashboard-pipeline";
import { JOURS_TABLEAU, tableauDeBord } from "@/lib/vague/tableau";

export const dynamic = "force-dynamic";

/** Chiffres du tableau de bord « Vague ». Session obligatoire, permission
 *  `orders.view` vérifiée côté serveur, isolation par RLS (`withTenant`). */
export async function GET(request: NextRequest) {
  const contexte = await resolveDashboardTenant("orders.view");
  if (!contexte) return NextResponse.json({ detail: "Accès refusé." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const demande = Number(request.nextUrl.searchParams.get("jours"));
  const jours = (JOURS_TABLEAU as readonly number[]).includes(demande) ? demande : 30;
  const donnees = await tableauDeBord(contexte.tenantId, jours);
  return NextResponse.json(donnees, { headers: { "Cache-Control": "private, no-store" } });
}
