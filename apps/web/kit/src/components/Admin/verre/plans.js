/**
 * Où se pose chaque vitre. Mise en page propre à Y-COM (distincte du modèle d'origine) :
 * - bureau, accueil et clientèle : les quatre indicateurs en colonne à gauche, les graphiques à droite ;
 * - bureau, produits : les graphiques en haut, les quatre vedettes en bas ;
 * - bureau, finances : les indicateurs 2 × 2 à gauche, la comparaison à droite ;
 * - tablette : deux colonnes ; téléphone : une.
 * L'ordre des vitres (0-3 indicateurs, puis les cartes) ne change pas : vues.js reste valable.
 */
const G = 14;
/** Proportions des cartes de droite, rangée par rangée (parts relatives). */
const BUREAU = {
  accueil: { haut: 0.56, r1: [62, 38], r2: [44, 26, 30] },
  clients: { haut: 0.6, r1: [64, 36], r2: [38, 24, 38] },
};
const PETIT = { // moitié (deux par ligne) et hauteur, dans l'ordre des vitres ; `ordre` : ordre de lecture
  accueil: { t: [1, 116], h: [[0, 300], [0, 306], [0, 262], [0, 250], [0, 262]], ordre: [0, 1, 2, 3, 5, 4, 6, 7, 8] },
  clients: { t: [1, 116], h: [[0, 340], [0, 330], [0, 230], [0, 206], [0, 226]] },
  finances: { t: [1, 176], h: [[0, 350], [0, 306], [0, 262], [0, 300]], ordre: [0, 1, 2, 3, 4, 5, 6, 7] },
  produits: { t: [0, 356], h: [[0, 320], [0, 316], [0, 270]], ordre: [4, 5, 6, 0, 1, 2, 3] },
};

/** Répartit `parts` sur la largeur `L` à partir de `x0`, gouttières de 14 px. */
const rang = (parts, x0, L) => { const libre = L - (parts.length - 1) * G; const total = parts.reduce((s, p) => s + p, 0); let x = x0; return parts.map((p) => { const w = (libre * p) / total; const r = { x, w }; x += w + G; return r; }); };

export function plan(vue, L, H) {
  if (vue === "feuille") return { hauteur: H, vitres: [{ x: 0, y: 0, w: L, h: H }] };
  if (L >= 900) {
    const place = Math.max(608, H);
    if (vue === "finances") {
      const h1 = Math.round((place - G) * 0.57); const t = (h1 - G) / 2; const w = Math.max(170, L * 0.15); const bas = { y: h1 + G, h: place - h1 - G };
      const tuiles = [[0, 0], [w + G, 0], [0, t + G], [w + G, t + G]].map(([x, y]) => ({ x, y, w, h: t }));
      const grand = { x: 2 * (w + G), y: 0, w: L - 2 * (w + G), h: h1 };
      const [r5, r6, r7] = rang([31, 33, 36], 0, L); // Repères, Rayons, Semaines
      return { hauteur: place, vitres: [...tuiles, grand, { ...r5, ...bas }, { ...r6, ...bas }, { ...r7, ...bas }] };
    }
    if (vue === "produits") {
      const h1 = Math.round((place - G) * 0.46); const bas = place - h1 - G;
      const vedettes = rang([1, 1, 1, 1], 0, L).map((c) => ({ ...c, y: h1 + G, h: bas }));
      const cartes = rang([46, 30, 24], 0, L).map((c) => ({ ...c, y: 0, h: h1 }));
      return { hauteur: place, vitres: [...vedettes, ...cartes] };
    }
    const m = BUREAU[vue]; const col = Math.max(230, L * 0.21); const x0 = col + G; const reste = L - x0;
    const t = (place - 3 * G) / 4; const h1 = Math.round((place - G) * m.haut); const h2 = place - h1 - G;
    const tuiles = [0, 1, 2, 3].map((i) => ({ x: 0, y: i * (t + G), w: col, h: t }));
    return { hauteur: place, vitres: [...tuiles, ...rang(m.r1, x0, reste).map((c) => ({ ...c, y: 0, h: h1 })), ...rang(m.r2, x0, reste).map((c) => ({ ...c, y: h1 + G, h: h2 }))] };
  }
  const g = L < 640 ? 12 : G; const p = PETIT[vue]; const large = L >= 640;
  const tailles = [p.t, p.t, p.t, p.t, ...p.h]; const vitres = []; let y = 0; let gauche = null;
  (p.ordre || tailles.map((_, i) => i)).forEach((i) => {
    const [moitie, h] = tailles[i]; const demi = moitie || (large && (i > 4 || (vue === "produits" && i < 4)));
    if (gauche && (!demi || gauche.h !== h)) { if (demi) { vitres[i] = { x: (L + g) / 2, y: gauche.y, w: (L - g) / 2, h: gauche.h }; y = gauche.y + gauche.h + g; gauche = null; return; } vitres[gauche.i] = { ...vitres[gauche.i], w: L }; y = gauche.y + gauche.h + g; gauche = null; }
    if (!demi) { vitres[i] = { x: 0, y, w: L, h }; y += h + g; return; }
    if (gauche) { vitres[i] = { x: (L + g) / 2, y: gauche.y, w: (L - g) / 2, h }; y = gauche.y + h + g; gauche = null; } else { vitres[i] = { x: 0, y, w: (L - g) / 2, h }; gauche = { i, y, h }; }
  });
  if (gauche) { vitres[gauche.i] = { ...vitres[gauche.i], w: L }; y = gauche.y + gauche.h + g; }
  return { hauteur: y - g, vitres };
}
