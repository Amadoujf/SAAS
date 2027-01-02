import { avisDuProduit } from "@/lib/vague/fiche";
import { routeFiche } from "@/lib/vague/route-fiche";

/** Avis approuvés d'un produit de la boutique. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string[] }> }) {
  const { id } = await params;
  return routeFiche(request, (t) => avisDuProduit(t, id[0] ?? ""));
}
