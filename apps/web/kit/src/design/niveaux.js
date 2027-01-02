import { useSyncExternalStore } from "react";

/**
 * Trois niveaux de qualité : leger, standard, ultra.
 * Choisi d'après l'appareil, modifiable par le client. Au moindre doute : leger.
 * Résultat posé sur <html data-niveau="…" data-mouvement="normal|reduit"> pour que le CSS s'y adapte seul.
 */
export const NIVEAUX = ["leger", "standard", "ultra"];
const CLE = "kit-niveau";
const LOGICIEL = /swiftshader|llvmpipe|software|basic render/i;

// Fonction pure (testée) : relevé de l'appareil -> niveau et raison lisible par le client.
export function choisirNiveau(a) {
  if (a.mouvementReduit) return ["leger", "votre appareil demande de réduire les animations"];
  if (a.economie) return ["leger", "votre économiseur de données est activé"];
  if (a.reseau && a.reseau !== "4g") return ["leger", "votre connexion est lente"];
  // Safari ne donne jamais la mémoire ; un iPhone ou un Mac à 4 cœurs suit sans peine.
  if (!a.memoire && a.apple && a.coeurs >= 4) return ["standard", "votre appareil le permet sans ralentir"];
  if (!a.memoire || !a.coeurs) return ["leger", "votre navigateur n'indique pas la puissance de l'appareil"];
  if (a.memoire < 4 || a.coeurs < 4 || (a.mobile && a.memoire < 8)) {
    return ["leger", "c'est le plus rapide sur votre appareil"];
  }
  // Jamais d'Ultra automatique sur téléphone : batterie et données d'abord.
  if (!a.mobile && a.memoire >= 8 && a.coeurs >= 8 && a.carteGraphique?.()) {
    return ["ultra", "votre appareil est assez puissant"];
  }
  return ["standard", "votre appareil le permet sans ralentir"];
}

function carteGraphique() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const nom = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(nom) && !LOGICIEL.test(nom);
  } catch {
    return false;
  }
}

const media = (q) => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(q) : null);
const reduit = media("(prefers-reduced-motion: reduce)");

function releverAppareil() {
  const n = navigator;
  return {
    mouvementReduit: Boolean(reduit?.matches),
    economie: Boolean(n.connection?.saveData || media("(prefers-reduced-data: reduce)")?.matches),
    reseau: n.connection?.effectiveType,
    memoire: n.deviceMemory,
    coeurs: n.hardwareConcurrency,
    apple: /apple/i.test(n.vendor || ""),
    mobile: Boolean(media("(pointer: coarse)")?.matches),
    carteGraphique,
  };
}

let choix = "auto";
let abaisse = null; // niveau imposé pour la visite quand l'affichage ralentit
let etat = null;
const abonnes = new Set();

function calculer() {
  const [auto, raison] = choisirNiveau(releverAppareil());
  const mouvementReduit = Boolean(reduit?.matches);
  // Le client peut monter en qualité, mais la demande « réduire les animations » coupe toujours le mouvement.
  const niveau = mouvementReduit ? "leger" : choix !== "auto" ? choix : abaisse || auto;
  etat = {
    choix,
    niveau,
    raison: abaisse && !mouvementReduit ? "l'affichage ralentissait, il a été allégé" : raison,
    mouvementReduit,
  };
  document.documentElement.dataset.niveau = niveau;
  document.documentElement.dataset.mouvement = mouvementReduit ? "reduit" : "normal";
}

function changer() {
  calculer();
  abonnes.forEach((f) => f());
}

function lire() {
  if (!etat) {
    try {
      // Lien de démonstration : ?niveau=ultra (gardé comme un choix du client)
      const demande = new URLSearchParams(window.location.search).get("niveau");
      if (NIVEAUX.includes(demande)) localStorage.setItem(CLE, demande);
      const garde = localStorage.getItem(CLE);
      if (NIVEAUX.includes(garde)) choix = garde;
    } catch { /* stockage bloqué : on reste en automatique */ }
    calculer();
    reduit?.addEventListener?.("change", changer);
  }
  return etat;
}

export function choisir(valeur) {
  choix = NIVEAUX.includes(valeur) ? valeur : "auto";
  try {
    if (choix === "auto") localStorage.removeItem(CLE);
    else localStorage.setItem(CLE, choix);
  } catch { /* sans stockage, le choix vaut pour la visite */ }
  changer();
}

// Appelé par une scène lourde quand elle n'atteint pas la fluidité attendue. Ne contredit jamais un choix du client.
export function alleger() {
  if (choix !== "auto" || etat.niveau === "leger") return;
  abaisse = etat.niveau === "ultra" ? "standard" : "leger";
  changer();
}

const abonner = (f) => {
  abonnes.add(f);
  return () => abonnes.delete(f);
};

export const useNiveau = () => useSyncExternalStore(abonner, lire);
