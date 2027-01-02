import { ok } from "@/lib/vague/reponse";

/**
 * Devises du sélecteur du kit. Les boutiques Y-COM vendent en FCFA : aucun taux de change
 * n'est inventé (la démonstration du kit affichait des taux fixes). Un seul choix : FCFA.
 */
export async function GET() {
  return ok({ rates: { XOF: 1 } });
}
