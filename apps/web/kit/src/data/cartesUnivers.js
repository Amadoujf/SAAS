import { Package } from "lucide-react";
import { getImageUrl } from "../lib/utils";
import { OUVERTURE, visuels } from "./vague";

/** Cartes du carrousel. La liste vient du serveur (/api/univers) : [{ id, nom, texte, lien, image, total }]. */
export const SECOURS = OUVERTURE.scenes.map((s) => ({ id: s.id, nom: s.titre, texte: s.description, lien: s.lien, total: 0 }));

export function carte(u) {
  const scene = OUVERTURE.scenes.find((s) => s.id === u.id) || { id: u.id, style: "tech", mot: (u.nom || "").split(" ")[0].toUpperCase() };
  const v = visuels({ ...scene, produits: [] });
  if (u.image) v.objet = { src: getImageUrl(u.image), haut: "84%", photo: false };
  return { texte: "", icone: Package, ...u, mot: scene.mot, style: scene.style, visuels: v };
}

/** Distance la plus courte sur l'anneau : de -n/2 à n/2. */
export function ecart(i, centre, n) {
  const d = (((i - centre) % n) + n) % n;
  return d > n / 2 ? d - n : d;
}
