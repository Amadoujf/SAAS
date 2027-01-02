/** Où se pose chaque vitre. Bureau : la grille du modèle, étirée à l'écran. Tablette : deux colonnes. Mobile : une. */
const G = 14;
/** Rangée(s) du modèle : x et largeur en parts de 1160, y et hauteur en parts de la hauteur libre. */
const quatre = (h) => [0, 1, 2, 3].map((i) => ({ x: i * 293.5, w: 279.5, y: 0, h }));
const MODELE = {
  accueil: { tuile: 118, haut: 306, bas: 246, cartes: [...quatre("tuile"), { x: 0, w: 740, r: 1 }, { x: 754, w: 406, r: 1 }, { x: 0, w: 520, r: 2 }, { x: 534, w: 300, r: 2 }, { x: 848, w: 312, r: 2 }] },
  clients: { tuile: 118, haut: 326, bas: 226, cartes: [...quatre("tuile"), { x: 0, w: 740, r: 1 }, { x: 754, w: 406, r: 1 }, { x: 0, w: 452, r: 2 }, { x: 466, w: 286, r: 2 }, { x: 766, w: 394, r: 2 }] },
  produits: { tuile: 352, haut: 332, cartes: [...quatre("tuile"), { x: 0, w: 540, r: 1 }, { x: 554, w: 330, r: 1 }, { x: 898, w: 262, r: 1 }] },
};
const PETIT = { // moitié (deux par ligne) et hauteur, dans l'ordre des vitres ; `ordre` : ordre de lecture
  accueil: { t: [1, 116], h: [[0, 300], [0, 306], [0, 262], [0, 250], [0, 262]] },
  clients: { t: [1, 116], h: [[0, 340], [0, 330], [0, 230], [0, 206], [0, 226]] },
  finances: { t: [1, 176], h: [[0, 350], [0, 306], [0, 262], [0, 300]], ordre: [4, 0, 1, 2, 3, 6, 7, 5] },
  produits: { t: [0, 356], h: [[0, 320], [0, 316], [0, 270]] },
};

export function plan(vue, L, H) {
  if (vue === "feuille") return { hauteur: H, vitres: [{ x: 0, y: 0, w: L, h: H }] };
  if (L >= 900) {
    const k = L / 1160; const place = Math.max(608, H);
    if (vue === "finances") {
      const h1 = Math.round((place - G) * 0.57); const t = (h1 - G) / 2; const bas = { y: h1 + G, h: place - h1 - G }; const w = 166 * k; const x2 = L - w; const x1 = x2 - G - w;
      const l1 = (L - 2 * G) * 0.33; const l3 = (L - 2 * G) * 0.31; const l2 = L - 2 * G - l1 - l3;
      return { hauteur: place, vitres: [[x1, 0], [x2, 0], [x1, t + G], [x2, t + G]].map(([x, y]) => ({ x, y, w, h: t })).concat([{ x: 0, y: 0, w: x1 - G, h: h1 }, { x: l1 + l2 + 2 * G, w: l3, ...bas }, { x: 0, w: l1, ...bas }, { x: l1 + G, w: l2, ...bas }]) };
    }
    const m = MODELE[vue]; const fixe = m.bas ? m.tuile : Math.round((place - G) * 0.515); const reste = place - fixe - (m.bas ? 2 : 1) * G; const h1 = m.bas ? Math.round((reste * m.haut) / (m.haut + m.bas)) : reste;
    // les gouttières restent à 14 px : seules les vitres s'étirent
    const rang = (cs) => { const libre = L - (cs.length - 1) * G; const total = cs.reduce((s, c) => s + c.w, 0); let x = 0; return cs.map((c) => { const w = (libre * c.w) / total; const r = { x, w }; x += w + G; return r; }); };
    const r = [m.cartes.slice(0, 4), m.cartes.filter((c) => c.r === 1), m.cartes.filter((c) => c.r === 2)];
    const y = [0, fixe + G, fixe + h1 + 2 * G]; const h = [fixe, h1, place - fixe - h1 - 2 * G];
    return { hauteur: place, vitres: r.flatMap((cs, i) => rang(cs).map((c) => ({ ...c, y: y[i], h: h[i] }))) };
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
