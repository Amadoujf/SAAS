import { erreur } from "@/lib/vague/reponse";

/**
 * Alertes « retour en stock » et « baisse de prix » du kit : pas encore proposées par
 * Y-COM (aucun enregistrement, aucun envoi d'e-mail configuré). Réponse honnête plutôt
 * qu'une confirmation simulée ; la fiche masque d'ailleurs ces boutons.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ alerte: string }> }) {
  const { alerte } = await params;
  if (alerte !== "notify-stock" && alerte !== "price-alert") return erreur(404, "Route inconnue.");
  return erreur(501, "Les alertes ne sont pas encore proposées par cette boutique.");
}
