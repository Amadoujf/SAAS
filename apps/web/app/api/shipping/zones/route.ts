import { zonesDeLivraison } from "@/lib/vague/fiche";
import { routeFiche } from "@/lib/vague/route-fiche";

/** Zones de livraison actives de la boutique. */
export async function GET(request: Request) {
  return routeFiche(request, (t) => zonesDeLivraison(t));
}
