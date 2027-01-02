import { devisLivraison } from "@/lib/vague/fiche";
import { routeFiche } from "@/lib/vague/route-fiche";

/** Frais de livraison d'articles vers une zone, calculés comme au paiement. */
export async function POST(request: Request) {
  return routeFiche(request, devisLivraison, { modifie: true });
}
