import { produitDeLaBoutique } from "@/lib/vague/fiche";
import { routeFiche } from "@/lib/vague/route-fiche";

/** Produit publié de la boutique (format du kit) : prix, options et stock réels. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return routeFiche(request, async (t) => (await produitDeLaBoutique(t, id)).produit);
}
