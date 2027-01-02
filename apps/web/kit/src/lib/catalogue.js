import { getPriceRange, isFlashActive } from "./utils";

/**
 * Règles du catalogue : lecture des filtres dans l'adresse, filtrage, tri. Fonctions pures, testées.
 * Le prix filtré et trié est toujours le prix réellement payé (option la moins chère, vente flash).
 */
export const TRANCHES = [
  { id: "0-25000", libelle: "Moins de 25 000 F" },
  { id: "25000-50000", libelle: "25 000 à 50 000 F" },
  { id: "50000-100000", libelle: "50 000 à 100 000 F" },
  { id: "100000-500000", libelle: "100 000 à 500 000 F" },
  { id: "500000-1000000", libelle: "500 000 à 1 million F" },
  { id: "1000000-5000000", libelle: "1 à 5 millions F" },
  { id: "5000000-", libelle: "Plus de 5 millions F" },
];

export const TRIS = [
  { id: "recent", libelle: "Plus récents" },
  { id: "prix-asc", libelle: "Prix croissant" },
  { id: "prix-desc", libelle: "Prix décroissant" },
  { id: "nom", libelle: "Nom de A à Z" },
  { id: "nom-desc", libelle: "Nom de Z à A" },
  { id: "vedette", libelle: "En vedette" },
];

const MULTIPLES = ["marque", "prix", "couleur", "taille"];
const VIDE = { rayon: "", marque: [], prix: [], couleur: [], taille: [], stock: false, promo: false };

// « nomRayon » : ?type=Smartphones dans une catégorie, ?categorie=electronique ailleurs.
export function lireFiltres(params, nomRayon = "type") {
  const f = { ...VIDE, rayon: params.get(nomRayon) || "", stock: params.get("stock") === "1", promo: params.get("promo") === "1" };
  MULTIPLES.forEach((c) => { f[c] = params.getAll(c); });
  return f;
}

/** Nouvelle adresse après un changement. valeur : texte ou booléen ; un choix multiple s'ajoute ou se retire. */
export function changer(params, cle, valeur) {
  const p = new URLSearchParams(params);
  if (MULTIPLES.includes(cle)) {
    const garde = p.getAll(cle);
    p.delete(cle);
    (garde.includes(valeur) ? garde.filter((v) => v !== valeur) : [...garde, valeur]).forEach((v) => p.append(cle, v));
  } else if (!valeur) p.delete(cle);
  else p.set(cle, valeur === true ? "1" : valeur);
  return p;
}

export function effacer(params) {
  const p = new URLSearchParams(params);
  [...MULTIPLES, "stock", "promo"].forEach((c) => p.delete(c));
  return p;
}

export const compterFiltres = (f) =>
  MULTIPLES.reduce((n, c) => n + f[c].length, 0) + (f.stock ? 1 : 0) + (f.promo ? 1 : 0);

export const enPromotion = (p) => Boolean(p.is_promo || isFlashActive(p));
export const disponible = (p) => p.stock > 0 || Boolean(p.is_on_order);

/** Ancien prix à barrer : le prix normal pendant une vente flash, sinon celui saisi par la boutique. */
export function ancienPrix(p) {
  const { max } = getPriceRange(p);
  const avant = Math.max(p.original_price || 0, isFlashActive(p) ? p.price : 0);
  return avant > max ? avant : null;
}

const dansTranche = (p, id) => {
  const [de, a] = id.split("-");
  const { min } = getPriceRange(p);
  return min >= Number(de) && (!a || min < Number(a));
};

const REGLES = {
  marque: (p, choix) => choix.includes(p.brand),
  prix: (p, choix) => choix.some((id) => dansTranche(p, id)),
  couleur: (p, choix) => choix.some((c) => p.colors?.includes(c)),
  taille: (p, choix) => choix.some((t) => p.sizes?.includes(t)),
};

export function filtrer(produits, f, champRayon = "subcategory", sauf) {
  return produits.filter((p) =>
    (!f.rayon || sauf === "rayon" || p[champRayon] === f.rayon) &&
    MULTIPLES.every((c) => c === sauf || !f[c].length || REGLES[c](p, f[c])) &&
    (!f.stock || sauf === "stock" || disponible(p)) &&
    (!f.promo || sauf === "promo" || enPromotion(p)));
}

/** Choix possibles, avec le nombre de produits. Un choix sans produit n'est montré que s'il est déjà coché. */
export function facettes(produits, f, champRayon) {
  const compter = (cle, valeurs) => {
    const n = new Map(f[cle].map((v) => [v, 0]));
    filtrer(produits, f, champRayon, cle).forEach((p) => new Set(valeurs(p)).forEach((v) => v && n.set(v, (n.get(v) || 0) + 1)));
    return n;
  };
  const liste = (n) => [...n].map(([id, total]) => ({ id, libelle: id, total }))
    .sort((a, b) => a.id.localeCompare(b.id, "fr", { numeric: true }));
  const prix = compter("prix", (p) => TRANCHES.filter((t) => dansTranche(p, t.id)).map((t) => t.id));
  return {
    marque: liste(compter("marque", (p) => [p.brand])),
    couleur: liste(compter("couleur", (p) => p.colors || [])),
    taille: liste(compter("taille", (p) => p.sizes || [])),
    prix: TRANCHES.filter((t) => prix.has(t.id)).map((t) => ({ ...t, total: prix.get(t.id) })),
    stock: filtrer(produits, f, champRayon, "stock").filter(disponible).length,
    promo: filtrer(produits, f, champRayon, "promo").filter(enPromotion).length,
  };
}

export function trier(produits, tri) {
  const prix = (p) => getPriceRange(p).min;
  const regles = {
    recent: (a, b) => new Date(b.created_at) - new Date(a.created_at),
    "prix-asc": (a, b) => prix(a) - prix(b),
    "prix-desc": (a, b) => prix(b) - prix(a),
    nom: (a, b) => a.name.localeCompare(b.name, "fr"),
    "nom-desc": (a, b) => b.name.localeCompare(a.name, "fr"),
    vedette: (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
  };
  return regles[tri] ? [...produits].sort(regles[tri]) : produits; // sans tri : ordre du serveur (pertinence)
}
