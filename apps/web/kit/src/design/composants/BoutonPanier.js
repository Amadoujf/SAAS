import { useEffect, useRef, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { cn, getImageUrl } from "../../lib/utils";
import { envoler, impact, liberer, montrerAjout, mouvementReduit, retenir, secouer, trouverPhoto } from "../envol";
import "../envol.css";

/**
 * Bouton « Ajouter au panier » de tout le site.
 * `ajouter` fait l'ajout et rend vrai quand le serveur l'a confirmé : c'est seulement là que le produit s'envole.
 * `source` : sélecteur de la photo à faire voler (par défaut, la plus proche). `images` : pour un lot ou un coffret.
 */
export default function BoutonPanier({ ajouter, article, source, images, onEnvol, libelle = "Ajouter au panier", attente = "Ajout…", fait = "Ajouté au panier", icone = <ShoppingBag aria-hidden="true" />, className, children, ...props }) {
  const [etat, setEtat] = useState("repos");
  const occupe = useRef(false); // deux clics dans la même image : un seul envoi
  const minuterie = useRef(0);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  const cliquer = async (e) => {
    if (occupe.current) return;
    occupe.current = true;
    clearTimeout(minuterie.current);
    const bouton = e.currentTarget;
    if (!mouvementReduit()) bouton.animate({ scale: [1, 0.96, 1] }, { duration: 280, easing: "ease-out" });
    retenir(); setEtat("envoi"); montrerAjout(null);
    let recu = false;
    try { recu = await ajouter(); } catch { recu = false; }
    if (!recu) { occupe.current = false; liberer(); setEtat("repos"); secouer(bouton, 8); return; }
    const photos = images?.length ? images.map((i) => trouverPhoto(bouton, ".y-aucune-photo", getImageUrl(i))) : [trouverPhoto(bouton, source, article?.image && getImageUrl(article.image))];
    envoler(photos, (dernier) => {
      impact();
      if (!dernier) return;
      liberer(); occupe.current = false; setEtat("ajoute");
      minuterie.current = setTimeout(() => setEtat("repos"), 1800);
      if (article) setTimeout(() => montrerAjout(article), 380);
    });
    onEnvol?.();
  };

  return (
    <button type="button" {...props} className={cn("y-bp", className)} data-etat={etat} aria-busy={etat === "envoi" || undefined} onClick={cliquer}>
      <span className="y-bp-vue" data-vue="repos">{icone}{libelle && <span>{libelle}</span>}</span>
      <span className="y-bp-vue" data-vue="envoi"><span className="y-bp-sac">{icone}</span>{attente && <span>{attente}</span>}</span>
      <span className="y-bp-vue" data-vue="ajoute"><span className="y-bp-coche"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>{fait && <span>{fait}</span>}</span>
      {children}
    </button>
  );
}
