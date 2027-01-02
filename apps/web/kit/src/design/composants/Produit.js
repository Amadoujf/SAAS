import { Link } from "../../lib/routeur";
import { ImageOff } from "lucide-react";
import { useState } from "react";
import { cn, getPriceRange, vignette } from "../../lib/utils";
import { ancienPrix } from "../../lib/catalogue";
import { useCurrency } from "../../components/CurrencySelector";

/** Prix du serveur, jamais recalculé ici. Ancien prix : vente flash active, ou prix d'origine saisi par la boutique. */
export function Prix({ produit, option, grand }) {
  const { formatPrice } = useCurrency();
  const { min, max } = getPriceRange(produit);
  const prix = option?.price ?? min;
  const barre = option ? null : ancienPrix(produit);
  if (!(prix > 0)) return <p className={grand ? "prix-1" : "prix-2"}>Prix sur demande</p>;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span>
        {!option && max > min && <span className="note">Dès </span>}
        <span className={grand ? "prix-1" : "prix-2"}>{formatPrice(prix)}</span>
      </span>
      {barre && <span className="note whitespace-nowrap text-texte-doux line-through"><span className="sr-only">Ancien prix : </span>{formatPrice(barre)}</span>}
    </p>
  );
}

/** Disponibilité réelle : un point de couleur ET un texte. */
export function Disponibilite({ stock, surCommande }) {
  const [couleur, texte] = surCommande ? ["bg-lumiere", "Sur commande"]
    : !(stock > 0) ? ["bg-erreur", "Épuisé"]
    : stock <= 5 ? ["bg-attention", stock === 1 ? "Dernier exemplaire" : `Plus que ${stock} en stock`]
    : ["bg-succes", "En stock"];
  return <p className="note flex items-center gap-2 font-medium"><span className={cn("h-2 w-2 rounded-full", couleur)} aria-hidden="true" />{texte}</p>;
}

/** Photo du catalogue : fond blanc, format carré réservé d'avance, version réduite quand le serveur sait la faire. */
export function PhotoProduit({ produit, rang = 0, className, classeImage, eager, tailles = "(max-width: 639px) 50vw, 300px" }) {
  const source = produit.images?.[rang];
  const [ratee, setRatee] = useState(null);
  const absente = !source || ratee === source;
  return (
    <div className={cn("relative aspect-square overflow-hidden", absente ? "bg-creux" : "bg-white", className)}>
      {absente ? (
        <span className="note absolute inset-0 grid place-content-center justify-items-center gap-2 text-texte-doux"><ImageOff className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />Photo à venir</span>
      ) : (
        <img
          src={vignette(source, 480)} alt="" loading={eager ? "eager" : "lazy"} decoding="async"
          srcSet={vignette(source, 480) === vignette(source, 800) ? undefined : [240, 480, 800].map((l) => `${vignette(source, l)} ${l}w`).join(", ")}
          sizes={tailles} className={cn("absolute inset-0 h-full w-full object-contain p-2 sm:p-4", classeImage)} onError={() => setRatee(source)}
        />
      )}
    </div>
  );
}
