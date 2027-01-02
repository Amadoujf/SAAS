import { useEffect, useState } from "react";
import { Link, useLocation } from "../lib/routeur";
import { Check, X } from "lucide-react";
import { useCart } from "../contexts/CartContext";
import { montrerAjout } from "../design/envol";
import { getImageUrl } from "../lib/utils";
import { useCurrency } from "./CurrencySelector";

const DUREE = 4000;

/** « Ajouté au panier » : s'ouvre sous le sac quand le produit s'est posé, puis se referme seul. Total : celui du serveur. */
export default function MiniPanier({ ajout }) {
  const { cart, cartCount, setIsOpen } = useCart();
  const { formatPrice } = useCurrency();
  const { pathname } = useLocation();
  const [arret, setArret] = useState(false);
  const [sort, setSort] = useState(false);
  const [page] = useState(pathname);
  useEffect(() => { if (pathname !== page) montrerAjout(null); }, [pathname, page]);
  useEffect(() => {
    if (sort) { const t = setTimeout(() => montrerAjout(null), 180); return () => clearTimeout(t); }
    if (arret) return undefined;
    const t = setTimeout(() => setSort(true), DUREE);
    return () => clearTimeout(t);
  }, [arret, sort]);
  useEffect(() => {
    const touche = (e) => e.key === "Escape" && setSort(true);
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, []);
  return (
    <div className="y-ajout" data-sort={sort ? "" : undefined} data-testid="mini-panier" onPointerEnter={(e) => e.pointerType === "mouse" && setArret(true)} onPointerLeave={() => setArret(false)} onFocus={() => setArret(true)} onBlur={() => setArret(false)}>
      <div className="flex items-center gap-3">
        {ajout.image && <img src={getImageUrl(ajout.image)} alt="" className="y-ajout-photo" onError={(e) => { e.currentTarget.hidden = true; }} />}
        <div className="min-w-0 flex-1" role="status">
          <p className="flex items-center gap-1.5 font-semibold"><Check className="h-4 w-4 shrink-0 text-[#15803d] dark:text-[#4ade80]" strokeWidth={3} aria-hidden="true" />Ajouté au panier</p>
          <p className="note line-clamp-2 text-texte-doux">{ajout.quantite > 1 && `${ajout.quantite} × `}{ajout.nom}</p>
        </div>
        <button type="button" className="y-focus -mr-1 grid h-11 w-11 shrink-0 place-items-center self-start rounded-full" aria-label="Fermer" onClick={() => setSort(true)}><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <p className="mt-3 flex justify-between border-t border-trait pt-3"><span className="text-texte-doux">{cartCount} article{cartCount > 1 ? "s" : ""}</span><strong>{formatPrice(cart.total)}</strong></p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="y-bouton y-bouton--contour y-focus !min-h-11 !px-2" onClick={() => { montrerAjout(null); setIsOpen(true); }} data-testid="mini-panier-voir">Voir le panier</button>
        <Link to="/checkout" className="y-bouton y-bouton--achat y-focus !min-h-11 !px-2" onClick={() => montrerAjout(null)}>Commander</Link>
      </div>
    </div>
  );
}
