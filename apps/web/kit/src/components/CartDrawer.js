import { useEffect, useState } from "react";
import { Link } from "../lib/routeur";
import { AlertCircle, ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "../contexts/CartContext";
import { Quantite } from "../design/composants/Champs";
import { getItemOptions, PLACEHOLDER_IMAGE, vignette } from "../lib/utils";
import { useCurrency } from "./CurrencySelector";
import DeliveryEstimate from "./DeliveryEstimate";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "./ui/sheet";

const cleDe = (x) => x.line_key || x.product_id;

/** Ce qui empêche de commander cette ligne. Stock et messages : ceux du serveur. */
export function souci(x) {
  if (x.unavailable) return x.message || "Cet article n'est plus disponible.";
  if (x.stock <= 0) return "Cet article est épuisé.";
  if (x.quantity > x.stock) return `Il n'en reste que ${x.stock}.`;
  return "";
}

function Article({ x, fermer, retirer }) {
  const { updateQuantity, loading } = useCart();
  const { formatPrice } = useCurrency();
  const lien = x.gift_box ? "/coffret-cadeau" : `/product/${x.product_id}`;
  const probleme = souci(x);
  const perdu = x.unavailable || x.stock <= 0;
  return (
    <li className="flex gap-4 border-b border-trait py-5 last:border-0" data-testid={`cart-item-${x.product_id}`}>
      <Link to={lien} onClick={fermer} tabIndex={-1} aria-hidden="true" className="h-24 w-24 shrink-0 overflow-hidden rounded-[1.125rem] bg-white p-1.5 ring-1 ring-trait">
        <img src={x.image ? vignette(x.image, 240) : PLACEHOLDER_IMAGE} alt="" width="96" height="96" className={`h-full w-full object-contain ${perdu ? "opacity-45 grayscale" : ""}`} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = PLACEHOLDER_IMAGE; }} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <Link to={lien} onClick={fermer} className="y-focus line-clamp-2 min-w-0 flex-1 font-semibold hover:underline">{x.name}</Link>
          <button type="button" onClick={() => retirer(x)} disabled={loading} className="y-focus -mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-commande text-texte-doux hover:text-erreur" aria-label={`Retirer ${x.name}`} data-testid={`remove-item-${x.product_id}`}><Trash2 className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        {getItemOptions(x) && <p className="note line-clamp-2 text-texte-doux">{getItemOptions(x)}</p>}
        {probleme && <p className="note mt-1 flex gap-1.5 font-medium text-erreur"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{probleme}</p>}
        {perdu ? <button type="button" onClick={() => retirer(x)} disabled={loading} className="y-bouton y-bouton--contour y-focus mt-2 !min-h-11">Retirer du panier</button> : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {probleme ? <button type="button" onClick={() => updateQuantity(x, x.stock)} disabled={loading} className="y-bouton y-bouton--contour y-focus !min-h-11">Mettre {x.stock}</button>
              : <Quantite valeur={x.quantity} max={x.stock} onChange={(n) => !loading && updateQuantity(x, n)} />}
            {!probleme && <p className="text-right"><strong className="whitespace-nowrap">{formatPrice(x.price * x.quantity)}</strong>{x.quantity > 1 && <span className="note block whitespace-nowrap text-texte-doux">{formatPrice(x.price)} l’unité</span>}</p>}
          </div>
        )}
      </div>
    </li>
  );
}

export default function CartDrawer() {
  const { cart, cartCount, isOpen, setIsOpen, removeFromCart, restoreItems, fetchCart, loading } = useCart();
  const { formatPrice } = useCurrency();
  const [retire, setRetire] = useState(null);
  const [devis, setDevis] = useState(null);
  const [rate, setRate] = useState(false);
  const fermer = () => setIsOpen(false);
  // À l'ouverture : prix et stocks du moment.
  useEffect(() => { if (isOpen) { setRetire(null); setRate(false); fetchCart(); } }, [isOpen, fetchCart]);

  const retirer = async (x) => { setRate(false); if (await removeFromCart(x, { discret: true })) setRetire(x); };
  const annuler = async () => { setRate((await restoreItems([retire])) === 0); setRetire(null); };
  const bons = cart.items.filter((x) => !x.unavailable && x.stock > 0);
  const aCorriger = cart.items.filter(souci).length;
  const frais = devis && !devis.error && !devis.no_delivery ? devis.delivery_fee : null;

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent className="y-page flex w-full flex-col gap-0 !bg-surface p-0 sm:max-w-lg" aria-describedby={undefined}>
        <SheetHeader className="border-b border-trait px-5 py-4 pr-16 text-left">
          <SheetTitle className="titre-3 flex min-h-11 items-center gap-2">Votre panier{cartCount > 0 && <span className="note font-normal text-texte-doux">{cartCount} article{cartCount > 1 ? "s" : ""}</span>}</SheetTitle>
        </SheetHeader>

        <div role="status">
          {retire && <p className="flex items-center justify-between gap-3 bg-creux px-5 py-1.5"><span className="note min-w-0 truncate">{retire.name} : retiré du panier</span><button type="button" onClick={annuler} disabled={loading} className="y-focus min-h-11 shrink-0 font-semibold underline" data-testid="cart-undo">Annuler</button></p>}
          {rate && <p className="note bg-creux px-5 py-3 font-medium text-erreur">Cet article n’a pas pu être remis : il n’est plus disponible.</p>}
        </div>

        {cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <ShoppingBag className="h-12 w-12 text-texte-doux" aria-hidden="true" />
            <p className="titre-3">Votre panier est vide</p>
            <p className="text-texte-doux">Choisissez un produit, il vous attendra ici.</p>
            <Link to="/produits" onClick={fermer} className="y-bouton y-bouton--principal y-focus mt-2">Voir la boutique</Link>
          </div>
        ) : (
          <>
            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5" aria-label="Articles du panier" aria-busy={loading}>
              {cart.items.map((x) => <Article key={cleDe(x)} x={x} fermer={fermer} retirer={retirer} />)}
            </ul>
            <div className="grid gap-3 border-t border-trait px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_30px_-18px_rgb(12_27_72/.4)]">
              {bons.length > 0 && <DeliveryEstimate items={bons} onNavigate={fermer} onQuote={setDevis} />}
              <dl className="grid gap-1">
                {frais !== null && <div className="note flex justify-between text-texte-doux"><dt>Articles</dt><dd>{formatPrice(cart.total)}</dd></div>}
                <div className="flex items-baseline justify-between gap-3"><dt className="font-semibold">{frais !== null ? "Total avec livraison" : "Total hors livraison"}</dt><dd className="prix-1 whitespace-nowrap" data-testid="cart-total" aria-live="polite">{formatPrice(cart.total + (frais || 0))}</dd></div>
              </dl>
              {aCorriger > 0 ? <p className="note flex gap-2 font-medium text-erreur" role="alert" data-testid="cart-blocked"><AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />{aCorriger > 1 ? `${aCorriger} articles sont à corriger` : "Un article est à corriger"} avant de commander.</p>
                : <Link to="/checkout" onClick={fermer} className="y-bouton y-bouton--achat y-bouton--grand y-bouton--large y-focus" data-testid="checkout-btn">Commander<ArrowRight aria-hidden="true" /></Link>}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
