import { useSyncExternalStore } from "react";

/** Mode clair ou sombre : réglage du téléphone par défaut, puis choix du client, gardé d'une visite à l'autre. */
const CLE = "kit-theme";
const abonnes = new Set();
let sombre = null;

function appliquer(valeur) {
  sombre = valeur;
  document.documentElement.classList.toggle("dark", valeur);
}

function lire() {
  if (sombre === null) {
    let garde = null;
    try { garde = localStorage.getItem(CLE); } catch { /* stockage bloqué */ }
    appliquer(garde ? garde === "sombre" : Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches));
  }
  return sombre;
}

export function choisirTheme(valeur) {
  appliquer(valeur);
  try { localStorage.setItem(CLE, valeur ? "sombre" : "clair"); } catch { /* vaut pour la visite */ }
  abonnes.forEach((f) => f());
}

const abonner = (f) => {
  abonnes.add(f);
  return () => abonnes.delete(f);
};

export function useTheme() {
  const estSombre = useSyncExternalStore(abonner, lire);
  return { sombre: estSombre, basculer: () => choisirTheme(!estSombre) };
}
