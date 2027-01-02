import { similaires } from "@/lib/vague/fiche";
import { routeFiche } from "@/lib/vague/route-fiche";

/** Produits en stock de la même catégorie, puis les autres (huit au plus). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return routeFiche(request, (t) => similaires(t, id));
}
