/**
 * Design system Y-COM (modèle de boutique « Vague ») : SEULE source des couleurs, tailles, ombres, durées et courbes.
 *  - tailwind.config.js en tire les variables CSS (--y-…) et les classes (bg-fond, text-texte, shadow-plan-2…)
 *  - moteur.js en tire les réglages des animations
 *  - tokens.test.js vérifie les contrastes
 * Tailwind (3.3 et plus) lit ce module ES directement.
 */

// Palette Y-COM (mêmes valeurs que les variables --yc-* de app/globals.css).
const marque = {
  glacier: "#8FA9EE", // cyan Y-COM : univers immersifs, fonds, lumière
  navy: "#0E2452", // bleu nuit Y-COM : structure, titres, texte
  lemon: "#0C3DBA", // bleu roi Y-COM : actions commerciales importantes uniquement
  blanc: "#FFFFFF", // surfaces
  glace: "#F7F2EA", // papier Y-COM : fonds clairs
  nuit: "#091430", // nuit Y-COM : mode sombre
  argent: "#EEE6D9", // papier profond Y-COM : bordures, séparateurs
};

// Un rôle = une valeur en clair, une valeur en sombre. Les composants ne connaissent que les rôles.
// Contrastes vérifiés (WCAG) : texte 13,5:1, texte doux 6,9:1, achat 8,8:1, contour 3,6:1.
const couleurs = {
  fond: [marque.glace, marque.nuit],
  surface: [marque.blanc, marque.navy],
  creux: ["#EEE6D9", "#0A1638"], // zones en retrait : images, champs désactivés
  texte: [marque.navy, marque.glace],
  "texte-doux": ["#4A536C", "#B7BFD6"],
  trait: [marque.argent, "#22315F"], // séparateurs décoratifs
  contour: ["#7A7F92", "#7C8DB4"], // contour des champs : doit rester visible (3:1)
  structure: [marque.navy, marque.glace], // bouton principal non commercial
  "sur-structure": [marque.blanc, marque.navy],
  achat: [marque.lemon, "#8FA9EE"],
  "achat-survol": ["#082E96", "#B3C4F3"],
  "sur-achat": [marque.blanc, marque.nuit],
  lumiere: [marque.glacier, marque.glacier],
  repere: [marque.navy, marque.glacier], // contour de focus, sélection
  succes: ["#0B6B45", "#6FDBA8"],
  attention: ["#7A4B00", "#F3C26B"],
  erreur: ["#B01E2E", "#FF9AA3"],
};

// Ciel de glace de la scène d'ouverture : la lumière vient de l'horizon.
const scene = [
  `linear-gradient(180deg, ${marque.glace} 0%, #E3E8F6 52%, #AFC1F1 78%, #C9D5F5 100%)`,
  `linear-gradient(180deg, ${marque.nuit} 0%, #0E2452 55%, #243F80 79%, ${marque.navy} 100%)`,
];

const typographie = {
  famille: '"Archivo", "Archivo repli", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  // [taille mobile → grand écran, interligne, graisse, largeur de lettre %, approche]
  styles: {
    "titre-1": ["clamp(2.125rem, 1.35rem + 3.4vw, 4.25rem)", 1.04, 650, 122, "-0.022em"],
    "titre-2": ["clamp(1.625rem, 1.3rem + 1.4vw, 2.5rem)", 1.12, 640, 118, "-0.016em"],
    "titre-3": ["clamp(1.125rem, 1.05rem + 0.35vw, 1.375rem)", 1.28, 620, 112, "-0.006em"],
    corps: ["1rem", 1.6, 400, 100, "0"],
    note: ["0.875rem", 1.5, 400, 100, "0"],
    "prix-1": ["clamp(1.5rem, 1.35rem + 0.7vw, 2rem)", 1.1, 680, 112, "-0.01em"],
    "prix-2": ["clamp(0.9375rem, 0.72rem + 1.1vw, 1.0625rem)", 1.2, 660, 106, "0"],
  },
};

const espacements = {
  section: "clamp(3.5rem, 2.4rem + 4.6vw, 7rem)",
  bord: "clamp(1rem, 0.4rem + 2.6vw, 3rem)",
  largeur: "80rem",
};

const rayons = { commande: "0.75rem", carte: "1.125rem", panneau: "1.75rem" };

// Une seule logique de profondeur : plus un plan est haut, plus l'ombre s'étend et plus il bouge.
const plans = [
  { ombre: ["none", "none"], z: 0, parallaxe: 0 },
  {
    ombre: ["0 1px 2px rgb(12 27 72 / .06), 0 3px 10px rgb(12 27 72 / .05)", "0 1px 2px rgb(0 0 0 / .4)"],
    z: 16,
    parallaxe: 6,
  },
  {
    ombre: ["0 2px 6px rgb(12 27 72 / .06), 0 14px 32px -8px rgb(12 27 72 / .16)", "0 14px 32px -8px rgb(0 0 0 / .6)"],
    z: 36,
    parallaxe: 14,
  },
  {
    ombre: ["0 6px 16px rgb(12 27 72 / .08), 0 34px 70px -18px rgb(12 27 72 / .30)", "0 34px 70px -18px rgb(0 0 0 / .8)"],
    z: 64,
    parallaxe: 26,
  },
];

// Millisecondes. 100–200 pour un retour, 250–450 pour une transition, 3000 au plus pour une célébration.
const durees = { retour: 140, transition: 300, entree: 440, celebration: 2400 };

const courbes = {
  arrivee: [0.16, 1, 0.3, 1], // ce qui entre : rapide, puis se pose
  depart: [0.5, 0, 0.9, 0.4], // ce qui sort
  passage: [0.45, 0, 0.15, 1], // d'un état à l'autre
};

const rvb = (hex) => hex.match(/[0-9a-f]{2}/gi).map((h) => parseInt(h, 16)).join(" ");

const lum = (hex) => {
  const [r, v, b] = hex.match(/[0-9a-f]{2}/gi).map((h) => { const c = parseInt(h, 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
/** Contraste WCAG entre deux couleurs. */
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// mode : 0 = clair, 1 = sombre
function variables(mode) {
  const v = {};
  Object.entries(couleurs).forEach(([nom, paire]) => { v[`--y-${nom}`] = rvb(paire[mode]); });
  plans.forEach((p, i) => { v[`--y-plan-${i}`] = p.ombre[mode]; });
  v["--y-scene"] = scene[mode];
  if (mode === 0) {
    Object.entries(durees).forEach(([nom, ms]) => { v[`--y-${nom}`] = `${ms}ms`; });
    Object.entries(courbes).forEach(([nom, c]) => { v[`--y-${nom}`] = `cubic-bezier(${c.join(",")})`; });
    Object.entries(rayons).forEach(([nom, r]) => { v[`--y-rayon-${nom}`] = r; });
    Object.entries(espacements).forEach(([nom, e]) => { v[`--y-${nom}`] = e; });
  }
  return v;
}

function classesTypo() {
  return Object.fromEntries(
    Object.entries(typographie.styles).map(([nom, [taille, interligne, graisse, largeur, approche]]) => [
      `.${nom}`,
      {
        fontFamily: typographie.famille,
        fontSize: taille,
        lineHeight: String(interligne),
        fontWeight: String(graisse),
        fontStretch: `${largeur}%`,
        letterSpacing: approche,
        ...(nom.startsWith("titre") ? { textWrap: "balance" } : {}),
        ...(nom.startsWith("prix") ? { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" } : {}),
      },
    ])
  );
}

export { marque, couleurs, typographie, espacements, rayons, plans, durees, courbes, variables, classesTypo, contraste };
