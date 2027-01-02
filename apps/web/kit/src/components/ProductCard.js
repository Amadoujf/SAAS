import { lazy, Suspense, useState } from "react";
import { boutique } from "../data/boutique";
import { Link } from "../lib/routeur";
import { Calendar, Eye, Heart, MessageCircle, Phone, Star } from "lucide-react";
import { calculateDiscount, cn, getPriceRange, isFlashActive } from "../lib/utils";
import { ancienPrix, disponible } from "../lib/catalogue";
import { useCart } from "../contexts/CartContext";
import { useWishlist } from "../contexts/WishlistContext";
import { Relief } from "../design/moteur";
import { useNiveau } from "../design/niveaux";
import { Bouton } from "../design/composants/Bouton";
import BoutonPanier from "../design/composants/BoutonPanier";
import { Disponibilite, PhotoProduit, Prix } from "../design/composants/Produit";

const ApercuRapide = lazy(() => import("./ApercuRapide"));
// Numéros de la boutique (réglages Y-COM), voir data/boutique.js.

export const aDesOptions = (p) => Boolean(p.has_variants || p.colors?.length > 1 || p.sizes?.length > 1);

function Etiquettes({ product }) {
  const remise = calculateDiscount(ancienPrix(product), getPriceRange(product).max);
  const [texte, classe] = isFlashActive(product) ? [`Vente flash${remise ? ` -${remise} %` : ""}`, "bg-achat text-sur-achat"]
    : remise ? [`-${remise} %`, "bg-achat text-sur-achat"]
    : product.is_new ? ["Nouveau", "bg-structure text-sur-structure"] : [];
  return texte ? <span className={cn("pointer-events-none absolute left-2.5 top-2.5 z-20 rounded-commande px-2.5 py-1 text-[.8125rem] font-semibold", classe)}>{texte}</span> : null;
}

function ActionsAutomobile({ product, large }) {
  const texte = large ? undefined : "max-sm:hidden";
  const bouton = "min-w-11 flex-1 !px-2 !min-h-11";
  return (
    <div className="flex gap-1.5">
      {boutique().whatsapp && (<a href={`https://wa.me/${boutique().whatsapp}?text=${encodeURIComponent(`Bonjour, je suis intéressé par : ${product.name}`)}`} target="_blank" rel="noopener noreferrer"
        className={cn("y-bouton y-bouton--principal y-focus", bouton)} aria-label={`WhatsApp : ${product.name}`} data-testid={`whatsapp-btn-${product.product_id}`}>
        <MessageCircle aria-hidden="true" /><span className={texte}>WhatsApp</span>
      </a>)}
      <Link to={`/product/${product.product_id}`} className={cn("y-bouton y-bouton--contour y-focus", bouton)} aria-label={`Demander une visite : ${product.name}`} data-testid={`visit-btn-${product.product_id}`}>
        <Calendar aria-hidden="true" /><span className={texte}>Visite</span>
      </Link>
      {boutique().telephone && (<a href={`tel:${boutique().telephone}`} className="y-bouton y-bouton--contour y-focus !min-h-11 min-w-11 !px-2" aria-label="Appeler la boutique" data-testid={`call-btn-${product.product_id}`}><Phone aria-hidden="true" /></a>)}
    </div>
  );
}

/** Ajoute au panier après confirmation du serveur ; un produit à options renvoie vers sa fiche. */
function ActionPanier({ product }) {
  const { addToCart } = useCart();
  const props = { genre: "contour", large: true, className: "!min-h-11 !px-2", "data-testid": `add-to-cart-btn-${product.product_id}` };
  const pour = <span className="sr-only"> : {product.name}</span>;
  if (!disponible(product)) return <Bouton {...props} disabled>Épuisé{pour}</Bouton>;
  if (aDesOptions(product) || !(getPriceRange(product).min > 0)) return <Bouton {...props} vers={`/product/${product.product_id}`}>{aDesOptions(product) ? "Choisir" : "Voir"}{pour}</Bouton>;
  return (
    <BoutonPanier className="y-bouton y-focus y-bouton--contour y-bouton--large !min-h-11 !px-2" data-testid={props["data-testid"]} libelle="Ajouter" fait="Ajouté"
      ajouter={() => addToCart(product.product_id, 1, {}, { discret: true })} article={{ nom: product.name, image: product.images?.[0] }}>{pour}</BoutonPanier>
  );
}

/** Carte produit du site. Le lien couvre la carte ; favori, aperçu et panier restent au-dessus. */
export default function ProductCard({ product, prioritaire = false, large }) {
  const { isInWishlist, toggleWishlist, loading } = useWishlist();
  const { niveau } = useNiveau();
  const [approche, setApproche] = useState(false); // la seconde photo n'est téléchargée qu'au survol
  const [apercu, setApercu] = useState(false);
  const favori = isInWishlist(product.product_id);
  const auto = product.category === "automobile";
  const rond = "y-focus absolute right-1.5 z-20 grid h-11 w-11 place-items-center rounded-full bg-surface/90 text-texte shadow-plan-1 transition-transform duration-retour active:scale-90";

  return (
    <>
      <Relief
        angle={niveau === "leger" ? 0 : 9} className="h-full" data-testid={`product-card-${product.product_id}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && setApproche(true)}
      >
        <article className="group relative flex h-full flex-col overflow-hidden rounded-carte border border-trait bg-surface text-texte shadow-plan-1 transition-shadow duration-transition hover:shadow-plan-2">
          <div className="relative">
            <PhotoProduit produit={product} eager={prioritaire} className={auto ? "aspect-[4/3]" : undefined} classeImage={auto ? "object-cover !p-0" : undefined} />
            {approche && product.images?.[1] && (
              <PhotoProduit produit={product} rang={1} eager className="!absolute inset-0 !aspect-auto h-full opacity-0 transition-opacity duration-transition group-hover:opacity-100" classeImage={auto ? "object-cover !p-0" : undefined} />
            )}
          </div>
          <Etiquettes product={product} />
          <button type="button" className={cn(rond, "top-1.5")} disabled={loading} aria-pressed={favori} aria-label={`Favori : ${product.name}`}
            onClick={() => toggleWishlist(product.product_id)} data-testid={`wishlist-btn-${product.product_id}`}>
            <Heart className={cn("h-5 w-5", favori && "fill-current text-erreur")} aria-hidden="true" />
          </button>
          <button type="button" className={cn(rond, "top-14 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100")}
            aria-label={`Aperçu rapide : ${product.name}`} onClick={() => setApercu(true)} data-testid={`apercu-btn-${product.product_id}`}>
            <Eye className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
            <h3 className="note line-clamp-2 min-h-[2.625rem] font-medium">
              <Link to={`/product/${product.product_id}`} className="outline-none after:absolute after:inset-0 after:z-10 after:rounded-carte focus-visible:after:outline focus-visible:after:outline-[3px] focus-visible:after:-outline-offset-4 focus-visible:after:outline-repere">{product.name}</Link>
            </h3>
            {product.avg_rating > 0 && product.reviews_count > 0 && (
              <p className="note flex items-center gap-1 text-texte-doux"><Star className="h-4 w-4 fill-current" aria-hidden="true" /><span className="sr-only">Note : </span>{product.avg_rating.toFixed(1).replace(".", ",")} ({product.reviews_count} avis)</p>
            )}
            <Prix produit={product} />
            <Disponibilite stock={product.stock} surCommande={product.is_on_order} />
            {product.is_on_order && product.order_delivery_days > 0 && <p className="note text-texte-doux">Délai annoncé : {product.order_delivery_days} jours</p>}
            <div className="relative z-20 mt-auto pt-1">{auto ? <ActionsAutomobile product={product} large={large} /> : <ActionPanier product={product} />}</div>
          </div>
        </article>
      </Relief>
      {apercu && <Suspense fallback={null}><ApercuRapide product={product} onFermer={() => setApercu(false)} /></Suspense>}
    </>
  );
}
