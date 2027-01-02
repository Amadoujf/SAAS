/**
 * Calcul pur des chiffres du tableau de bord « Vague » (aucun accès base ici :
 * testable seul). Le format de sortie est celui que lit le kit
 * (`kit/src/components/Admin/verre/vues.js`, exemple `demo/tableau.json`).
 *
 * Définitions (alignées sur le tableau de bord Y-COM) :
 * - une vente = une commande dans un statut de revenu (payée, confirmée … livrée) ;
 * - « en attente » = NEW ou AWAITING_PAYMENT ; « non abouti » = annulée ou remboursée ;
 * - jours calés sur l'UTC (heure de Dakar).
 * Aucune valeur n'est inventée : sans donnée, on renvoie 0, une liste vide ou null.
 */

export const JOURS_TABLEAU = [7, 30, 90, 365] as const;
export type Jours = (typeof JOURS_TABLEAU)[number];

const REVENU = new Set(["PAID", "CONFIRMED", "PREPARING", "READY", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"]);
const ATTENTE = new Set(["NEW", "AWAITING_PAYMENT"]);
const PERDU = new Set(["CANCELED", "REFUNDED"]);
const JOUR = 86_400_000;
const SEMAINE = 7 * JOUR;
const MOYEN: Record<string, string> = { manual_wave: "wave", manual_orange_money: "orange_money", cod: "cod", online: "en_ligne" };

export type CommandeT = {
  createdAt: Date; status: string; paymentStatus: string; paymentMethod: string;
  total: number; subtotal: number; shippingTotal: number; discountTotal: number; customerId: string;
  zoneId: string | null; adresseId: string | null;
  articles: { quantite: number; total: number; produitId: string; nom: string }[];
};
export type DonneesTableau = {
  commandes: CommandeT[];
  comptes: number;
  inscrits: Date[];
  premiers: { client: string; premier: Date; nombre: number }[];
  zones: { id: string; region: string; commune: string | null; name: string | null }[];
  adresses: { id: string; region: string; commune: string | null }[];
  produits: { id: string; nom: string; prix: number; rayon: string | null; image: string | null }[];
  stocks: { produitId: string; dispo: number; seuil: number }[];
  avis: { productId: string; rating: number }[];
  aPreparer: number;
  enAttente: number;
  recentes: { id: string; createdAt: Date; status: string; paymentStatus: string; paymentMethod: string; total: number; client: string; nom: string; image: string | null; articles: number }[];
};

const jourUtc = (t: number) => t - (t % JOUR);
const evolution = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);
const somme = (l: number[]) => l.reduce((s, v) => s + v, 0);
const court = (t: number, opts: Intl.DateTimeFormatOptions) => new Date(t).toLocaleDateString("fr-FR", { ...opts, timeZone: "UTC" });
const moisDe = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();

function paiementKit(o: { status: string; paymentStatus: string; paymentMethod: string }) {
  if (o.paymentStatus === "PAID") return "paid";
  if (o.paymentStatus === "FAILED") return "failed";
  if (o.status === "AWAITING_PAYMENT") return "pending";
  if (o.paymentMethod === "cod") return "cod_pending";
  return "pending";
}
function statutKit(s: string) {
  if (s === "DELIVERED") return "delivered";
  if (PERDU.has(s)) return "cancelled";
  if (s === "SHIPPED" || s === "OUT_FOR_DELIVERY") return "shipped";
  return "processing";
}
function parNom<T>(liste: T[], cle: (x: T) => string, ca: (x: T) => number, nombre: (x: T) => number = () => 1) {
  const m = new Map<string, { nom: string; ca: number; nombre: number }>();
  for (const x of liste) {
    const k = cle(x); const e = m.get(k) ?? { nom: k, ca: 0, nombre: 0 };
    e.ca += ca(x); e.nombre += nombre(x); m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.ca - a.ca || b.nombre - a.nombre);
}

export function calculerTableau(d: DonneesTableau, jours: number, now = new Date()) {
  const maintenant = now.getTime();
  const aujourdhui = jourUtc(maintenant);
  const pas = jours <= 30 ? 1 : jours <= 90 ? 7 : 30;
  const n = Math.ceil(jours / pas);
  const debut = aujourdhui + JOUR - n * pas * JOUR; // la dernière case finit ce soir
  const avant = debut - n * pas * JOUR;
  const caseDe = (t: number, origine = debut) => Math.floor((t - origine) / (pas * JOUR));
  const vide = () => Array.from({ length: n }, () => 0);

  const dans = (o: CommandeT, de: number, a = maintenant + 1) => { const t = o.createdAt.getTime(); return t >= de && t < a; };
  const periode = d.commandes.filter((o) => dans(o, debut));
  const precedente = d.commandes.filter((o) => dans(o, avant, debut));
  const ventes = periode.filter((o) => REVENU.has(o.status));
  const ventesAvant = precedente.filter((o) => REVENU.has(o.status));

  const serie = (liste: CommandeT[], val: (o: CommandeT) => number, origine = debut) => {
    const s = vide();
    for (const o of liste) { const k = caseDe(o.createdAt.getTime(), origine); if (k >= 0 && k < n) s[k] = (s[k] ?? 0) + val(o); }
    return s;
  };
  const ca = somme(ventes.map((o) => o.total)); const caAvant = somme(ventesAvant.map((o) => o.total));
  const serieCa = serie(ventes, (o) => o.total); const serieNb = serie(ventes, () => 1);
  const inscrits = d.inscrits.map((t) => t.getTime());
  const serieInscrits = vide(); for (const t of inscrits) { const k = caseDe(t); if (k >= 0 && k < n) serieInscrits[k] = (serieInscrits[k] ?? 0) + 1; }
  const nbInscrits = inscrits.filter((t) => t >= debut).length; const nbInscritsAvant = inscrits.filter((t) => t >= avant && t < debut).length;
  const panier = ventes.length ? Math.round(ca / ventes.length) : 0; const panierAvant = ventesAvant.length ? Math.round(caAvant / ventesAvant.length) : 0;

  // ---- aujourd'hui
  const duJour = ventes.filter((o) => o.createdAt.getTime() >= aujourdhui);
  const heures = Array.from({ length: 24 }, () => 0);
  for (const o of duJour) { const h = o.createdAt.getUTCHours(); heures[h] = (heures[h] ?? 0) + o.total; }

  // ---- où
  const zone = new Map(d.zones.map((z) => [z.id, z])); const adresse = new Map(d.adresses.map((a) => [a.id, a]));
  const lieu = (o: CommandeT) => {
    const z = o.zoneId ? zone.get(o.zoneId) : undefined; const a = !z && o.adresseId ? adresse.get(o.adresseId) : undefined;
    const region = z?.region || a?.region || "Non précisée";
    return { region, ville: z?.commune || z?.name || a?.commune || region };
  };

  // ---- finances
  const payees = ventes.filter((o) => o.paymentStatus === "PAID"); const aLivraison = ventes.filter((o) => o.paymentStatus !== "PAID");
  const attente = periode.filter((o) => ATTENTE.has(o.status)); const perdu = periode.filter((o) => PERDU.has(o.status));
  const finSemaine = aujourdhui + JOUR;
  const semaines = Array.from({ length: 8 }, (_, k) => {
    const de = finSemaine - (8 - k) * SEMAINE; const a = de + SEMAINE;
    const s = d.commandes.filter((o) => REVENU.has(o.status) && dans(o, de, a));
    return [somme(s.filter((o) => o.paymentStatus === "PAID").map((o) => o.total)), somme(s.filter((o) => o.paymentStatus !== "PAID").map((o) => o.total))];
  });
  const nomsSemaines = (nb: number) => Array.from({ length: nb }, (_, k) => court(finSemaine - (nb - k) * SEMAINE, { day: "numeric", month: "short" }));
  const unites = somme(ventes.flatMap((o) => o.articles.map((a) => a.quantite)));
  const acheteurs = new Set(ventes.map((o) => o.customerId));

  // ---- clients
  const premier = new Map(d.premiers.map((p) => [p.client, p.premier.getTime()]));
  const nouveaux = [...acheteurs].filter((c) => (premier.get(c) ?? debut) >= debut).length;
  const serieAcheteurs = Array.from({ length: n }, (_, k) => new Set(ventes.filter((o) => caseDe(o.createdAt.getTime()) === k).map((o) => o.customerId)).size);
  const inscritsSemaine = Array.from({ length: 12 }, (_, k) => { const de = finSemaine - (12 - k) * SEMAINE; return inscrits.filter((t) => t >= de && t < de + SEMAINE).length; });
  const moisCourant = moisDe(now);
  const moisAchats = new Map<string, Set<number>>();
  for (const o of d.commandes) if (REVENU.has(o.status)) { const s = moisAchats.get(o.customerId) ?? new Set<number>(); s.add(moisDe(o.createdAt)); moisAchats.set(o.customerId, s); }
  const cohortes = Array.from({ length: 6 }, (_, m) => {
    const mois = moisCourant - 5 + m;
    const membres = d.premiers.filter((p) => moisDe(p.premier) === mois).map((p) => p.client);
    const date = Date.UTC(Math.floor(mois / 12), mois % 12, 1);
    const nom = `${court(date, { month: "short" })} ${String(Math.floor(mois / 12) % 100).padStart(2, "0")}`;
    const cases = Array.from({ length: 6 - m }, (_, k) => (membres.length ? Math.round((membres.filter((c) => moisAchats.get(c)?.has(mois + k)).length / membres.length) * 100) : null));
    return { nom, clients: membres.length, cases };
  });

  // ---- produits
  const stock = new Map<string, { dispo: number; seuil: number }>();
  for (const s of d.stocks) { const e = stock.get(s.produitId) ?? { dispo: 0, seuil: 0 }; e.dispo += s.dispo; e.seuil = Math.max(e.seuil, s.seuil); stock.set(s.produitId, e); }
  const etats = d.produits.map((p) => ({ p, s: stock.get(p.id) }));
  const rupture = etats.filter((e) => e.s && e.s.dispo <= 0); const bas = etats.filter((e) => e.s && e.s.dispo > 0 && e.s.dispo <= e.s.seuil);
  const notes = new Map<string, number[]>(); for (const a of d.avis) notes.set(a.productId, [...(notes.get(a.productId) ?? []), a.rating]);
  const produit = new Map(d.produits.map((p) => [p.id, p]));
  const lignes = ventes.flatMap((o) => o.articles);
  const classement = parNom(lignes, (a) => a.produitId, (a) => a.total, (a) => a.quantite).sort((a, b) => b.nombre - a.nombre || b.ca - a.ca);
  const ventesMois = d.commandes.filter((o) => REVENU.has(o.status));
  const meilleurs = classement.slice(0, 4).map((x) => {
    const p = produit.get(x.nom); const s = stock.get(x.nom); const r = notes.get(x.nom) ?? [];
    return {
      id: x.nom, nom: p?.nom ?? lignes.find((a) => a.produitId === x.nom)?.nom ?? "Produit", image: p?.image ?? null, rayon: p ? p.rayon ?? "autres" : null,
      prix: p?.prix ?? null, stock: s ? s.dispo : null, vendus: x.nombre, ca: x.ca,
      serie: Array.from({ length: 6 }, (_, k) => somme(ventesMois.filter((o) => moisDe(o.createdAt) === moisCourant - 5 + k).flatMap((o) => o.articles.filter((a) => a.produitId === x.nom).map((a) => a.quantite)))),
      note: r.length ? Math.round((somme(r) / r.length) * 10) / 10 : null, avis: r.length,
    };
  });
  const etoiles = [5, 4, 3, 2, 1].map((e) => d.avis.filter((a) => a.rating === e).length);

  const aTraiter = [
    { id: "commandes", texte: "commande(s) à préparer", nombre: d.aPreparer, lien: "/admin/orders" },
    { id: "rupture", texte: "produit(s) en rupture", nombre: rupture.length, lien: "/admin/products" },
    { id: "stock", texte: "produit(s) presque épuisé(s)", nombre: bas.length, lien: "/admin/products" },
  ].filter((a) => a.nombre > 0);

  return {
    jours, pas, date: new Date(aujourdhui).toISOString().slice(0, 10),
    libelles: Array.from({ length: n }, (_, k) => court(debut + k * pas * JOUR, pas === 30 ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" })),
    kpi: {
      ca: { valeur: ca, evolution: evolution(ca, caAvant), serie: serieCa },
      commandes: { valeur: ventes.length, evolution: evolution(ventes.length, ventesAvant.length), serie: serieNb },
      inscrits: { valeur: nbInscrits, evolution: evolution(nbInscrits, nbInscritsAvant), serie: serieInscrits },
      panier: { valeur: panier, evolution: evolution(panier, panierAvant), serie: serieCa.map((v, k) => (serieNb[k] ? Math.round(v / serieNb[k]) : 0)) },
    },
    ca_avant: serie(ventesAvant, (o) => o.total, avant),
    aujourdhui: {
      ca: somme(duJour.map((o) => o.total)), commandes: duJour.length, inscrits: inscrits.filter((t) => t >= aujourdhui).length,
      moyenne: Math.round(ca / (n * pas)), heures, heure: now.getUTCHours(), en_attente: d.enAttente,
    },
    recentes: d.recentes.map((o) => ({ id: o.id, client: o.client, total: o.total, paiement: paiementKit(o), statut: statutKit(o.status), quand: o.createdAt.toISOString(), nom: o.nom, image: o.image, articles: o.articles })),
    regions: parNom(ventes, (o) => lieu(o).region, (o) => o.total),
    villes: parNom(ventes, (o) => lieu(o).ville, (o) => o.total).slice(0, 6),
    paiements: parNom(ventes, (o) => MOYEN[o.paymentMethod] ?? o.paymentMethod, (o) => o.total),
    rayons: parNom(lignes, (a) => produit.get(a.produitId)?.rayon ?? "autres", (a) => a.total, (a) => a.quantite),
    finances: {
      encaisse: { valeur: somme(payees.map((o) => o.total)), evolution: evolution(somme(payees.map((o) => o.total)), somme(ventesAvant.filter((o) => o.paymentStatus === "PAID").map((o) => o.total))), serie: serie(payees, (o) => o.total) },
      a_encaisser: { valeur: somme(aLivraison.map((o) => o.total)), evolution: evolution(somme(aLivraison.map((o) => o.total)), somme(ventesAvant.filter((o) => o.paymentStatus !== "PAID").map((o) => o.total))), serie: serie(aLivraison, (o) => o.total) },
      attente: { valeur: somme(attente.map((o) => o.total)), evolution: null, serie: serie(attente, (o) => o.total), nombre: attente.length },
      perdu: { valeur: somme(perdu.map((o) => o.total)), evolution: null, serie: serie(perdu, (o) => o.total), nombre: perdu.length },
      ca_precedent: caAvant,
      semaines, noms_semaines: nomsSemaines(8),
      produits: somme(ventes.map((o) => o.subtotal)), livraison: somme(ventes.map((o) => o.shippingTotal)), remises: somme(ventes.map((o) => o.discountTotal)),
      articles_par_commande: ventes.length ? Math.round((unites / ventes.length) * 10) / 10 : null,
      ca_par_client: acheteurs.size ? Math.round(ca / acheteurs.size) : null,
      aboutis: ventes.length + perdu.length ? Math.round((ventes.length / (ventes.length + perdu.length)) * 100) : null,
    },
    clients: {
      comptes: d.comptes, acheteurs: acheteurs.size, anciens: acheteurs.size - nouveaux, nouveaux, acheteurs_serie: serieAcheteurs,
      fidelite: d.premiers.length ? Math.round((d.premiers.filter((p) => p.nombre > 1).length / d.premiers.length) * 1000) / 10 : 0,
      semaines: inscritsSemaine, noms_semaines: nomsSemaines(12), cohortes,
    },
    produits: {
      total: d.produits.length, meilleurs,
      mois: Array.from({ length: 6 }, (_, k) => { const m = moisCourant - 5 + k; return court(Date.UTC(Math.floor(m / 12), m % 12, 1), { month: "short" }); }),
      vendus: unites,
      bas: bas.sort((a, b) => (a.s?.dispo ?? 0) - (b.s?.dispo ?? 0)).slice(0, 6).map((e) => ({ id: e.p.id, nom: e.p.nom, image: e.p.image, stock: e.s?.dispo ?? 0 })),
      nb_bas: bas.length, nb_rupture: rupture.length, nb_ok: d.produits.length - bas.length - rupture.length,
      avis: { nombre: d.avis.length, moyenne: d.avis.length ? Math.round((somme(d.avis.map((a) => a.rating)) / d.avis.length) * 100) / 100 : 0, etoiles },
    },
    a_traiter: aTraiter,
  };
}
