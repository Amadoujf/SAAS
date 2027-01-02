import { describe, expect, it } from "vitest";
import { calculerTableau, type CommandeT, type DonneesTableau } from "./tableau-calcul";

const NOW = new Date("2027-01-15T14:30:00Z");
const jour = (n: number, h = 10) => new Date(Date.UTC(2027, 0, 15 - n, h));

function commande(p: Partial<CommandeT> & { createdAt: Date }): CommandeT {
  return {
    status: "PAID", paymentStatus: "PAID", paymentMethod: "cod", total: 10_000, subtotal: 9_000, shippingTotal: 1_000, discountTotal: 0,
    customerId: "c1", zoneId: "z1", adresseId: null, articles: [{ quantite: 1, total: 9_000, produitId: "p1", nom: "Lampe" }], ...p,
  };
}
function donnees(commandes: CommandeT[], extra: Partial<DonneesTableau> = {}): DonneesTableau {
  return {
    commandes, comptes: 3, inscrits: [jour(0), jour(2), jour(40)],
    premiers: [{ client: "c1", premier: jour(50), nombre: 3 }, { client: "c2", premier: jour(3), nombre: 1 }],
    zones: [{ id: "z1", region: "Dakar", commune: "Plateau", name: "Dakar" }, { id: "z2", region: "Thiès", commune: null, name: "Thiès" }],
    adresses: [], produits: [{ id: "p1", nom: "Lampe", prix: 9_000, rayon: "Maison", image: null }, { id: "p2", nom: "Vase", prix: 5_000, rayon: null, image: null }],
    stocks: [{ produitId: "p1", dispo: 2, seuil: 5 }, { produitId: "p2", dispo: 0, seuil: 5 }],
    avis: [{ productId: "p1", rating: 5 }, { productId: "p1", rating: 4 }], aPreparer: 2, enAttente: 1, recentes: [], ...extra,
  };
}

describe("calculerTableau", () => {
  it("compte seulement les ventes de la période et compare à la précédente", () => {
    const d = calculerTableau(donnees([
      commande({ createdAt: jour(0) }),
      commande({ createdAt: jour(3), customerId: "c2", zoneId: "z2", paymentStatus: "UNPAID", total: 20_000 }),
      commande({ createdAt: jour(5), status: "CANCELED", total: 99_000 }),
      commande({ createdAt: jour(6), status: "AWAITING_PAYMENT", paymentStatus: "UNPAID", total: 7_000 }),
      commande({ createdAt: jour(40) }), // période précédente
    ]), 30, NOW);
    expect(d.libelles).toHaveLength(30);
    expect(d.kpi.ca.valeur).toBe(30_000);
    expect(d.kpi.commandes.valeur).toBe(2);
    expect(d.kpi.ca.evolution).toBe(200);
    expect(d.kpi.ca.serie.at(-1)).toBe(10_000);
    expect(d.kpi.panier.valeur).toBe(15_000);
    expect(d.finances.encaisse.valeur).toBe(10_000);
    expect(d.finances.a_encaisser.valeur).toBe(20_000);
    expect(d.finances.perdu).toMatchObject({ valeur: 99_000, nombre: 1 });
    expect(d.finances.attente).toMatchObject({ valeur: 7_000, nombre: 1 });
    expect(d.finances.aboutis).toBe(67);
    expect(d.regions.map((r) => r.nom)).toEqual(["Thiès", "Dakar"]);
    expect(d.aujourdhui).toMatchObject({ ca: 10_000, commandes: 1, inscrits: 1, heure: 14 });
    expect(d.aujourdhui.heures[10]).toBe(10_000);
  });

  it("calcule clients, stock et avis sans rien inventer", () => {
    const d = calculerTableau(donnees([commande({ createdAt: jour(1) }), commande({ createdAt: jour(3), customerId: "c2" })]), 7, NOW);
    expect(d.clients).toMatchObject({ comptes: 3, acheteurs: 2, nouveaux: 1, anciens: 1, fidelite: 50 });
    expect(d.kpi.inscrits.valeur).toBe(2);
    expect(d.produits).toMatchObject({ total: 2, nb_rupture: 1, nb_bas: 1, nb_ok: 0, vendus: 2 });
    expect(d.produits.avis).toEqual({ nombre: 2, moyenne: 4.5, etoiles: [1, 1, 0, 0, 0] });
    expect(d.produits.meilleurs[0]).toMatchObject({ id: "p1", vendus: 2, note: 4.5, avis: 2, stock: 2, rayon: "Maison" });
    expect(d.a_traiter.map((a) => a.id)).toEqual(["commandes", "rupture", "stock"]);
  });

  it("renvoie des valeurs vides honnêtes sans commande", () => {
    const d = calculerTableau(donnees([], { premiers: [], avis: [], aPreparer: 0 }), 365, NOW);
    expect(d.pas).toBe(30);
    expect(d.kpi.ca).toMatchObject({ valeur: 0, evolution: null });
    expect(d.finances.articles_par_commande).toBeNull();
    expect(d.finances.aboutis).toBeNull();
    expect(d.recentes).toEqual([]);
    expect(d.clients.cohortes.every((c) => c.cases.every((v) => v === null))).toBe(true);
  });
});
