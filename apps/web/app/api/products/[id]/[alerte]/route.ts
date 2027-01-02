import { ProductAlertError, subscribeProductAlert, withTenant } from "@yamacommerce/database";
import { isSameOriginRequest } from "@/lib/domains/same-origin";
import { alertesProposees, limiterFrequence } from "@/lib/catalog/product-alerts";
import { boutiqueDeLaRequete } from "@/lib/vague/produits";
import { erreur, ok } from "@/lib/vague/reponse";

const TYPES = { "notify-stock": "stock", "price-alert": "price" } as const;

/** Adresse publique de la boutique (hôte déjà résolu vers CE tenant), pour le lien de l'e-mail. */
function origineDuSite(request: Request): string {
  const host = (request.headers.get("x-forwarded-host")?.split(",")[0] ?? request.headers.get("host") ?? "").trim();
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) || /\.localhost(:\d+)?$/.test(host);
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "http" || local ? "http" : "https";
  return `${proto}://${host}`;
}

/**
 * Alertes « retour en stock » et « baisse de prix » d'une fiche produit.
 * Prix et stock relus en base ; e-mail envoyé par le journal des notifications, une
 * seule fois, avec lien de désinscription. Proposées seulement si l'envoi d'e-mails
 * est configuré sur le serveur.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; alerte: string }> }) {
  const { id, alerte } = await params;
  const type = TYPES[alerte as keyof typeof TYPES];
  if (!type) return erreur(404, "Route inconnue.");
  if (!isSameOriginRequest(request as never)) return erreur(403, "Origine refusée.");
  if (!alertesProposees()) return erreur(501, "Les alertes ne sont pas proposées par cette boutique.");
  const boutique = await boutiqueDeLaRequete(request);
  if (!boutique) return erreur(404, "Boutique introuvable.");
  const corps = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corps || typeof corps !== "object") return erreur(400, "Requête invalide.");

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnu";
  const rate = await limiterFrequence(`product-alert:${boutique.tenantId}:${ip}`, 10, 60 * 60_000);
  if (!rate.allowed) return erreur(429, "Trop de demandes. Réessayez plus tard.");

  try {
    const r = await withTenant(boutique.tenantId, (tx) =>
      subscribeProductAlert(tx, boutique.tenantId, { productSlug: id, type, email: corps.email, targetPrice: corps.target_price, siteOrigin: origineDuSite(request) }),
    );
    const message = r.alreadySubscribed
      ? "Vous avez déjà une alerte pour ce produit."
      : type === "stock"
        ? "Vous recevrez un e-mail dès que le produit sera disponible."
        : r.targetPrice
          ? `Vous recevrez un e-mail si le prix descend à ${new Intl.NumberFormat("fr-FR").format(r.targetPrice)} FCFA ou moins.`
          : "Vous recevrez un e-mail si le prix baisse.";
    return ok({ already_subscribed: r.alreadySubscribed, message });
  } catch (e) {
    if (e instanceof ProductAlertError) return erreur(e.status, e.message);
    throw e;
  }
}
