/**
 * Informations de la boutique affichée (Y-COM : une boutique par adresse). Fournies par
 * le serveur à l'ouverture (VagueSite) et lues par les composants du kit à la place des
 * valeurs fixes d'origine (« Ma Marque », numéro 000000000, example.com).
 * Aucun secret : ce sont des informations publiques du site.
 */
let actuelle = { nom: "Y-COM", logo: null, whatsapp: "", telephone: "", site: "" };

export function definirBoutique(infos) {
  actuelle = { ...actuelle, ...Object.fromEntries(Object.entries(infos || {}).filter(([, v]) => v != null)) };
}

export const boutique = () => actuelle;
