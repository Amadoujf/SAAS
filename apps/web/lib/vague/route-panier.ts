import "server-only";
import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/domains/same-origin";
import { getOrCreateVisitorToken } from "@/lib/storefront/visitor-session";
import { boutiqueDeLaRequete } from "./produits";
import { PanierErreur } from "./panier";
import { erreur, ok } from "./reponse";

/** Enveloppe commune des routes du panier « Vague » : boutique de l'adresse, visiteur du
 *  cookie, origine vérifiée pour toute modification, erreurs `{ detail, code }`. */
export async function routePanier(
  request: Request,
  action: (tenantId: string, visiteur: string, corps: Record<string, unknown>) => Promise<unknown>,
  { modifie = true }: { modifie?: boolean } = {},
) {
  if (modifie && !isSameOriginRequest(request as never)) return erreur(403, "Origine refusée.");
  const boutique = await boutiqueDeLaRequete(request);
  if (!boutique) return erreur(404, "Boutique introuvable.");
  const corps = modifie && request.method !== "DELETE" ? await request.json().catch(() => null) : {};
  if (corps === null || typeof corps !== "object") return erreur(400, "Requête invalide.");
  try {
    return ok(await action(boutique.tenantId, await getOrCreateVisitorToken(), corps as Record<string, unknown>));
  } catch (e) {
    if (e instanceof PanierErreur) return NextResponse.json({ detail: e.message, ...(e.code ? { code: e.code } : {}) }, { status: e.status });
    throw e;
  }
}
