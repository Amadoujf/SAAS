import { useEffect, useState } from "react";
import axios from "axios";
import { useCart } from "../contexts/CartContext";
import { Bouton } from "../design/composants/Bouton";
import BoutonPanier from "../design/composants/BoutonPanier";
import { Fenetre } from "../design/composants/Fenetre";
import { Disponibilite, PhotoProduit, Prix } from "../design/composants/Produit";
import { disponible } from "../lib/catalogue";
import { cn, getPriceRange } from "../lib/utils";
import { aDesOptions } from "./ProductCard";

/** Aperçu sans quitter la liste. Prix et stock sont relus sur le serveur à l'ouverture. */
export default function ApercuRapide({ product, onFermer }) {
  const { addToCart } = useCart();
  const [p, setP] = useState(product);
  const [rang, setRang] = useState(0);
  useEffect(() => {
    let actif = true;
    axios.get(`${process.env.REACT_APP_BACKEND_URL || ""}/api/products/${product.product_id}`)
      .then((r) => actif && r.data?.product_id && setP(r.data)).catch(() => { /* on garde les informations de la liste */ });
    return () => { actif = false; };
  }, [product.product_id]);

  const photos = (p.images || []).slice(0, 5);
  const acheter = p.category !== "automobile" && disponible(p) && getPriceRange(p).min > 0 && !aDesOptions(p);
  return (
    <Fenetre open onOpenChange={(ouvert) => !ouvert && onFermer()} titre={p.name} large>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-8" data-testid="apercu-rapide">
        <div>
          <PhotoProduit produit={p} rang={rang} eager className="rounded-carte max-sm:aspect-[4/3]" tailles="(max-width: 639px) 100vw, 400px" />
          {photos.length > 1 && (
            <div className="mt-2 flex gap-2" role="group" aria-label="Photos">
              {photos.map((src, i) => (
                <button key={src} type="button" onClick={() => setRang(i)} aria-label={`Photo ${i + 1} sur ${photos.length}`} aria-pressed={i === rang}
                  className={cn("y-focus w-14 overflow-hidden rounded-commande border-2", i === rang ? "border-repere" : "border-trait")}>
                  <PhotoProduit produit={{ images: [src] }} tailles="56px" classeImage="!p-1" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid content-start gap-4">
          <Prix produit={p} grand />
          <Disponibilite stock={p.stock} surCommande={p.is_on_order} />
          {p.short_description && <p>{p.short_description}</p>}
          <div className="grid gap-2.5 pt-1">
            {acheter && <BoutonPanier className="y-bouton y-focus y-bouton--achat y-bouton--large" data-testid="apercu-ajouter" source="[data-testid=apercu-rapide] img"
              ajouter={() => addToCart(p.product_id, 1, {}, { discret: true })} article={{ nom: p.name, image: p.images?.[0] }} onEnvol={onFermer} />}
            <Bouton genre={acheter ? "contour" : "principal"} large vers={`/product/${p.product_id}`} onClick={onFermer}>
              {aDesOptions(p) && disponible(p) ? "Choisir les options" : "Voir la fiche complète"}
            </Bouton>
          </div>
        </div>
      </div>
    </Fenetre>
  );
}
