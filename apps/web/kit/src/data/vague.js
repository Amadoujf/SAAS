import { vignette } from "../lib/utils";
import { boutique } from "./boutique";

/** Accueil « vague » : couleurs, images et places de la maquette. Textes, ordre et produits viennent du serveur (/api/hero). */
const IMG = "/assets/vague/";
export const image = (nom) => `${IMG}${nom}.webp`;

// centre, bord, lettres, ombre des lettres, texte, bouton, texte du bouton, liquide, reflet du liquide
const s = (nom, anneau, c) => ({ nom, anneau, centre: c[0], bord: c[1], lettres: c[2], ombre: c[3], encre: c[4], bouton: c[5], surBouton: c[6], liquide: c[7], reflet: c[8] });
// Teintes de la charte Y-COM (bleu roi, ambre, émeraude, violet, sable, bleu nuit).
// Contraste du texte (encre) sur le centre et le bord de la scène : 4,5:1 au moins.
export const STYLES = {
  tech: s("Bleu roi", "tech", ["#2C5BDB", "#0C3DBA", "#AFC1F1", "#0A2F93", "#FFFFFF", "#FFFFFF", "#0C3DBA", "#1F4FD0", "#C9D5F5"]),
  cuisine: s("Ambre", "cuisine", ["#F59E0B", "#E08A06", "#FDE3A7", "#C26A08", "#1F1300", "#1F1300", "#FFFFFF", "#E08A06", "#FFE7B0"]),
  deco: s("Émeraude", "deco", ["#10B981", "#0FA773", "#A6F0D3", "#08875E", "#04261A", "#04261A", "#FFFFFF", "#0EA371", "#C4F5E2"]),
  beaute: s("Violet", "beaute", ["#5E62CE", "#3C3FA6", "#D4D5F7", "#4A4DBD", "#FFFFFF", "#FFFFFF", "#3C3FA6", "#5054C4", "#DADBFA"]),
  auto: s("Sable", "auto", ["#DED1BE", "#B8A07C", "#F7F2EA", "#B89F7A", "#0E2452", "#0E2452", "#F7F2EA", "#C8B394", "#FBF7F0"]),
  immo: s("Bleu nuit", "tech", ["#0E2452", "#091430", "#8FA9EE", "#162F68", "#F7F2EA", "#F7F2EA", "#0E2452", "#243F80", "#C9D5F5"]),
};
export const style = (cle) => STYLES[cle] || STYLES.tech;
export const variables = (cle) => { const c = style(cle); return { "--centre": c.centre, "--bord": c.bord, "--lettres": c.lettres, "--ombre": c.ombre, "--encre": c.encre, "--bouton": c.bouton, "--sur-bouton": c.surBouton }; };

// Objets flottants autour du produit : [image, gauche %, haut %, largeur vmin, flou, rotation]. Ajoutez ici un montage par scène : { id: { objet: [image, largeur, hauteur, "104%"], ry, rs, bits } }.
export const MONTAGES = {};
const AUTRE = { ry: "12%", rs: 1, bits: [["plus", 12, 20, 15, 0, -14], ["plus", 80, 16, 13, 0, 24], ["plus", 5, 54, 10, 3, 0], ["plus", 91, 50, 15, 3, 40]] };
export const montage = (id) => MONTAGES[id] || AUTRE;

export const photoProduit = (p, largeur) => vignette(p.image, largeur) + (p.detoure ? "&detour=true" : "");

/** Ce que montre une scène. Le premier produit choisi dans l'admin prend le centre, les suivants les places flottantes. */
export function visuels(scene) {
  const m = montage(scene.id);
  const [premier, ...autres] = scene.produits || [];
  const plus = `p-${style(scene.style).anneau}`;
  const bits = m.bits.map(([nom, x, y, l, flou, tour], i) => {
    const p = autres[i];
    const base = { x, y, l, flou, tour };
    return p ? { ...base, l: Math.max(l, 16), flou: 0, src: photoProduit(p, 480), photo: !p.detoure } : { ...base, src: image(nom === "plus" ? plus : nom) };
  });
  const objet = premier ? { src: photoProduit(premier, 800), haut: premier.detoure ? "104%" : "88%", photo: !premier.detoure, nom: premier.nom }
    : m.objet ? { src: image(m.objet[0]), largeur: m.objet[1], hauteur: m.objet[2], haut: m.objet[3] } : null;
  return { vue: Boolean(m.vue) && !premier, objet, bits, ry: m.ry || AUTRE.ry, rs: m.rs || 1, anneau: style(scene.style).anneau };
}

// Numéro WhatsApp de la boutique (réglages de l'entreprise dans Y-COM, voir data/boutique.js).
export const lienWhatsApp = (message) => `https://wa.me/${boutique().whatsapp}?text=${encodeURIComponent(message)}`;

// Scènes montrées avant la réponse du serveur, et s'il ne répond pas (les vraies viennent
// des catégories et produits de la boutique, voir app/api/hero).
const depart = (id, mot, titre, description, note, bouton, st) => ({ id, mot, titre, description, note, bouton, style: st, message: "", cible: "page", lien: "/catalogue", produits: [], choisis: [] });
export const OUVERTURE = {
  duree: 6, automatique: true, animations: { vague: "normale", flottement: true }, selection: null,
  scenes: [
    depart("bleu", "NOUVEAU", "Nouveautés", "Les dernières arrivées de la boutique.", "", "Découvrir", "tech"),
    depart("orange", "MAISON", "Maison", "Des objets choisis pour le quotidien.", "", "Découvrir", "cuisine"),
    depart("vert", "STYLE", "Style", "Une sélection pour chaque envie.", "", "Découvrir", "deco"),
    depart("rose", "BEAUTÉ", "Beauté", "Prendre soin de soi.", "", "Découvrir", "beaute"),
    depart("jaune", "OFFRES", "Offres", "Les bonnes affaires du moment.", "", "Découvrir", "auto"),
  ],
};
