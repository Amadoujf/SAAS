/** Options d'un produit (capacité et couleur) : noms affichés et choix. Le prix et le stock viennent de l'option elle-même. */
const CAPACITES = { "64go": "64 Go", "128go": "128 Go", "256go": "256 Go", "512go": "512 Go", "1to": "1 To" };
export const COULEURS = {
  noir: ["Noir", "#1a1a1a"], blanc: ["Blanc", "#ffffff"], gris: ["Gris", "#808080"], argent: ["Argent", "#c0c0c0"], or: ["Or", "#e6c35c"],
  rose: ["Rose", "#ffc0cb"], bleu: ["Bleu", "#0066cc"], bleu_ciel: ["Bleu ciel", "#87ceeb"], rouge: ["Rouge", "#dc2626"], vert: ["Vert", "#22c55e"], violet: ["Violet", "#8b5cf6"],
  titane_noir: ["Titane noir", "#3d3d3d"], titane_naturel: ["Titane naturel", "#c4b8a8"], titane_blanc: ["Titane blanc", "#f5f5f0"], titane_bleu: ["Titane bleu", "#5a7d9a"],
};
export const nomCapacite = (c) => CAPACITES[c] || c;
export const nomCouleur = (c) => COULEURS[c]?.[0] || c;
export const teinte = (c) => COULEURS[c]?.[1] || COULEURS[String(c).toLowerCase()]?.[1];

const uniques = (l) => [...new Set(l.filter(Boolean))];
export const variantesDe = (p) => (p?.has_variants && p.variants) || [];
export const capacitesDe = (p) => uniques(variantesDe(p).map((v) => v.capacity));
export const couleursDe = (p, capacite) => uniques(variantesDe(p).filter((v) => !capacite || v.capacity === capacite).map((v) => v.color));
const enStock = (p, v) => p.is_on_order || v.stock > 0;

/** L'option voulue. Si la couleur n'existe pas dans cette capacité, ou y est épuisée : la première disponible. */
export function choisirVariante(p, capacite, couleur) {
  const possibles = variantesDe(p).filter((v) => !capacite || v.capacity === capacite);
  const exacte = possibles.find((v) => v.color === couleur);
  return (exacte && enStock(p, exacte) && exacte) || possibles.find((v) => enStock(p, v)) || exacte || possibles[0] || null;
}
export const couleurEpuisee = (p, capacite, couleur) => !variantesDe(p).some((v) => (!capacite || v.capacity === capacite) && v.color === couleur && enStock(p, v));
