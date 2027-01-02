import { cancelProductAlert, withTenant } from "@yamacommerce/database";
import { isSameOriginRequest } from "@/lib/domains/same-origin";
import { resolveActiveTenant } from "@/lib/rendering/resolve-public-site";

const JETON = /^[\w-]{16,64}$/;
const retour = (etat: "fait" | "inconnu") => new Response(null, { status: 303, headers: { location: `/alertes/desabonner?etat=${etat}`, "cache-control": "no-store" } });

/** Désinscription d'une alerte stock / prix (bouton de la page /alertes/desabonner).
 *  Formulaire HTML classique : fonctionne aussi sans JavaScript. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request as never)) return new Response("Origine refusée.", { status: 403 });
  const active = await resolveActiveTenant(request.headers.get("host") ?? "");
  if (active.status !== "ok") return new Response("Boutique introuvable.", { status: 404 });
  const t = String((await request.formData().catch(() => null))?.get("t") ?? "");
  if (!JETON.test(t)) return retour("inconnu");
  const trouve = await withTenant(active.tenantId, (tx) => cancelProductAlert(tx, active.tenantId, t));
  return retour(trouve ? "fait" : "inconnu");
}
