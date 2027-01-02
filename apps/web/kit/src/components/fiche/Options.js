import { Choix } from "../../design/composants/Champs";
import { useCurrency } from "../CurrencySelector";
import { capacitesDe, choisirVariante, couleurEpuisee, couleursDe, nomCapacite, nomCouleur, teinte, variantesDe } from "../../lib/options";

const Couleur = ({ c }) => <>{teinte(c) && <i className="f-teinte" style={{ background: teinte(c) }} aria-hidden="true" />}{nomCouleur(c)}</>;
const titre = (nom, valeur) => <>{nom}{valeur && <span className="font-normal text-texte-doux"> : {valeur}</span>}</>;

/** Couleur, capacité, taille. choix : { variante, couleur, taille }. Prix, stock et photo suivent aussitôt. */
export default function Options({ produit, choix, onChoix }) {
  const { formatPrice } = useCurrency();
  const { variante } = choix;
  if (variantesDe(produit).length) {
    const capacites = capacitesDe(produit); const couleurs = couleursDe(produit, variante?.capacity);
    return (
      <div data-options="variante" className="grid gap-5">
        {capacites.length > 0 && <Choix libelle={titre(produit.option_label || "Capacité", nomCapacite(variante?.capacity))} valeur={variante?.capacity} className="f-options"
          onChange={(c) => onChoix({ variante: choisirVariante(produit, c, variante?.color) })}
          options={capacites.map((c) => ({ valeur: c, libelle: <><b>{nomCapacite(c)}</b><small>{formatPrice(choisirVariante(produit, c, variante?.color).price || produit.price)}</small></> }))} />}
        {couleurs.length > 0 && <Choix libelle={titre("Couleur", nomCouleur(variante?.color))} valeur={variante?.color} className="f-options"
          onChange={(c) => onChoix({ variante: choisirVariante(produit, variante?.capacity, c) })}
          options={couleurs.map((c) => ({ valeur: c, libelle: <Couleur c={c} />, indisponible: couleurEpuisee(produit, variante?.capacity, c) }))} />}
      </div>
    );
  }
  const { colors = [], sizes = [] } = produit;
  return (
    <>
      {colors?.length > 0 && <div data-options="couleur"><Choix libelle={titre("Couleur", choix.couleur && nomCouleur(choix.couleur))} valeur={choix.couleur} onChange={(couleur) => onChoix({ couleur })} className="f-options" options={colors.map((c) => ({ valeur: c, libelle: <Couleur c={c} /> }))} /></div>}
      {sizes?.length > 0 && <div data-options="taille"><Choix libelle={titre("Taille", choix.taille)} valeur={choix.taille} onChange={(taille) => onChoix({ taille })} className="f-options" options={sizes.map((s) => ({ valeur: s, libelle: s }))} /></div>}
    </>
  );
}
