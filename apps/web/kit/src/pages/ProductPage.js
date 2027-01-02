import { useEffect, useMemo, useRef, useState } from "react";
import { boutique } from "../data/boutique";
import { Link, useParams } from "../lib/routeur";
import axios from "axios";
import { Car, ChevronRight, CreditCard, Heart, MessageCircle, RotateCcw, ShieldCheck, TrendingDown, Truck } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "../contexts/CartContext";
import { useWishlist } from "../contexts/WishlistContext";
import { useCurrency } from "../components/CurrencySelector";
import { Quantite } from "../design/composants/Champs";
import { reclamer } from "../design/envol";
import { useTheme } from "../design/theme";
import { style, variables } from "../data/vague";
import { calculateDiscount, cn, formatPrice as enFrancs, generateOrderMessage, generateWhatsAppLink, getCategoryName, getImageUrl, getSalePrice, PLACEHOLDER_IMAGE } from "../lib/utils";
import { choisirVariante, nomCapacite, nomCouleur, variantesDe } from "../lib/options";
import Analytics from "../lib/analytics";
import AppointmentModal from "../components/AppointmentModal";
import DeliveryEstimate from "../components/DeliveryEstimate";
import ProductReviews from "../components/ProductReviews";
import SEO from "../components/SEO";
import ShareButtons from "../components/ShareButtons";
import SimilarProducts from "../components/SimilarProducts";
import Bord from "../components/hero/Bord";
import { STYLE_DE } from "../components/hero/SuiteVague";
import Action from "../components/fiche/Action";
import Alerte from "../components/fiche/Alertes";
import Caracteristiques, { lireCaracteristiques } from "../components/fiche/Caracteristiques";
import Galerie from "../components/fiche/Galerie";
import Options from "../components/fiche/Options";
import { useEnteteScene, useGrandEcran } from "../components/fiche/useEnteteScene";
import "../components/hero/vague.css";
import "../components/fiche/fiche.css";

const API_URL = process.env.REACT_APP_BACKEND_URL;
// Numéro et nom : ceux de la boutique (réglages Y-COM), voir data/boutique.js.
const QUANTITE_MAX = 99; // pour un article sur commande, sans stock compté

const contient = (texte, ...mots) => mots.some((m) => (texte || "").toLowerCase().includes(m));
const estVehicule = (p) => contient(p.category, "auto", "vehicule") || contient(p.subcategory, "voiture", "auto");
const estSurRendezVous = (p) => ["automobile", "automobiles", "immobilier"].includes((p.category || "").toLowerCase());
// Articles volumineux : délai et mise en place particuliers.
const estVolumineux = (p) => p.is_on_order || contient(p.subcategory, "salon") || ["decoration", "electromenager", "meuble", "mobilier"].includes((p.category || "").toLowerCase());

function Fil({ produit }) {
  return (
    <nav aria-label="Fil d'Ariane" className="f-fil note">
      <ol>
        <li><Link to="/" className="y-focus">Accueil</Link><ChevronRight aria-hidden="true" /></li>
        <li><Link to={`/category/${produit.category}`} className="y-focus">{getCategoryName(produit.category)}</Link><ChevronRight aria-hidden="true" /></li>
        <li aria-current="page" className="truncate">{produit.name}</li>
      </ol>
    </nav>
  );
}

function Stock({ stock, produit, vehicule }) {
  const [classe, texte] = produit.is_on_order ? ["text-texte", "Disponible sur commande"]
    : stock <= 0 ? ["text-erreur", "Rupture de stock"]
      : vehicule ? ["text-succes", `${stock} véhicule${stock > 1 ? "s" : ""} disponible${stock > 1 ? "s" : ""}`]
        : stock <= 5 ? ["text-attention", `Stock limité : plus que ${stock}`] : ["text-succes", `En stock (${stock} disponibles)`];
  return <p className={cn("f-stock", classe)} role="status" data-testid="product-stock"><i aria-hidden="true" />{texte}</p>;
}

const Ligne = ({ icone: Icone, titre, children }) => <li><Icone aria-hidden="true" /><div><strong>{titre}</strong>{children}</div></li>;

/** Livraison, paiement, retours : ce qu'il faut savoir avant de commander. Les frais viennent du serveur. */
function Assurances({ produit, quantite, volumineux }) {
  return (
    <ul className="f-assurances">
      {/* Conditions réelles de la boutique (réglages Y-COM) : rien n'est promis sans être configuré. */}
      <Ligne icone={Truck} titre="Livraison">
        <p>{produit.is_on_order ? `Article sur commande${produit.order_delivery_days ? ` : environ ${produit.order_delivery_days} jours` : ""}, puis livraison.`
          : boutique().livraison.length ? boutique().livraison.join(" · ") : "Délais et frais confirmés à la commande."}</p>
        <div className="mt-2"><DeliveryEstimate items={[{ product_id: produit.product_id, quantity: quantite }]} /></div>
      </Ligne>
      {boutique().paiements.length > 0 && <Ligne icone={CreditCard} titre="Paiement"><p>{boutique().paiements.join(", ")}.</p></Ligne>}
      {!volumineux && boutique().retours && <Ligne icone={RotateCcw} titre="Retours"><p>{boutique().retours} <Link to="/conditions-generales" className="underline">Conditions</Link></p></Ligne>}
    </ul>
  );
}

function InfosVehicule({ dedouane }) {
  return (
    <ul className="f-assurances">
      <Ligne icone={Truck} titre={dedouane ? "Disponibilité et remise" : "Import"}><p>{dedouane ? "Véhicule dédouané, disponible à Dakar. Remise sur rendez-vous, après vérification et essai." : "Recherche, achat et acheminement depuis la Chine : délai estimé de 45 à 60 jours."}</p></Ligne>
      {!dedouane && <Ligne icone={ShieldCheck} titre="Dédouanement et remise"><p>Frais calculés séparément selon le véhicule, avec accompagnement pour les formalités et les plaques. Remise à Dakar une fois dédouané.</p></Ligne>}
      <Ligne icone={Car} titre="Un autre véhicule ?"><p><Link to="/demande-vehicule" className="underline">Faire une demande d’import</Link></p></Ligne>
    </ul>
  );
}

function Fiche({ produit }) {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist, loading: favoriEnCours } = useWishlist();
  const { formatPrice } = useCurrency();
  const { sombre } = useTheme();
  const grand = useGrandEcran();
  const [choix, setChoix] = useState(() => ({
    variante: choisirVariante(produit),
    couleur: produit.colors?.length === 1 ? produit.colors[0] : null, // un seul choix possible : déjà fait
    taille: produit.sizes?.length === 1 ? produit.sizes[0] : null,
  }));
  const [voulue, setVoulue] = useState(1);
  const [fenetre, setFenetre] = useState(null); // stock, prix, visite
  const [barre, setBarre] = useState(false);
  const principal = useRef(null);

  const cle = STYLE_DE[produit.category] || produit.scene_style || "tech";
  useEnteteScene(style(cle).encre);
  const { variante } = choix;
  const avecOptions = variantesDe(produit).length > 0;
  const prix = variante ? variante.price || produit.price : getSalePrice(produit);
  const stock = (variante ? variante.stock : produit.stock) || 0;
  const barreAncien = produit.original_price || (prix < produit.price && !variante ? produit.price : 0);
  const remise = calculateDiscount(barreAncien, prix);
  const max = produit.is_on_order ? QUANTITE_MAX : Math.max(1, Math.min(stock, QUANTITE_MAX));
  const quantite = Math.min(voulue, max); // l'option choisie peut avoir moins de stock
  const vehicule = estVehicule(produit); const rendezVous = vehicule || estSurRendezVous(produit);
  const dedouane = produit.vehicle_specs?.customs_status === "dedouane";
  const volumineux = estVolumineux(produit);
  const favori = isInWishlist(produit.product_id);
  const photos = useMemo(() => {
    const nettes = new Set(produit.detourables);
    const l = [...new Set([...(produit.images || []), ...variantesDe(produit).map((v) => v.image)].filter(Boolean))];
    return (l.length ? l : [PLACEHOLDER_IMAGE]).map((src) => ({ src, detoure: nettes.has(src) }));
  }, [produit]);
  const caracteristiques = useMemo(() => lireCaracteristiques(produit), [produit]);

  // Téléphone : la barre d'achat apparaît dès que le bouton de la fiche n'est plus à l'écran.
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setBarre(!e.isIntersecting), { threshold: 0.6 });
    o.observe(principal.current);
    return () => o.disconnect();
  }, []);

  const ajouter = () => {
    const manque = (nom, quoi) => { toast.error(`Veuillez sélectionner ${nom}`); reclamer(`[data-options=${quoi}]`); return false; };
    if (avecOptions) return addToCart(produit.product_id, quantite, { variant_id: variante.id }, { discret: true });
    if (produit.colors?.length && !choix.couleur) return manque("une couleur", "couleur");
    if (produit.sizes?.length && !choix.taille) return manque("une taille", "taille");
    return addToCart(produit.product_id, quantite, { color: choix.couleur, size: choix.taille }, { discret: true });
  };
  const option = [nomCapacite(variante?.capacity), nomCouleur(variante?.color || choix.couleur), choix.taille && `Taille ${choix.taille}`].filter(Boolean).join(", ");
  const lien = `${window.location.origin}/product/${produit.product_id}`;
  const messageWhatsApp = vehicule ? `Bonjour ${boutique().nom}, je suis intéressé par le véhicule *${produit.name}* (${enFrancs(prix)}). Pouvez-vous me renseigner ?`
    : generateOrderMessage([{ name: option ? `${produit.name}, ${option}` : produit.name, price: prix, quantity: quantite }], prix * quantite, null);
  const action = vehicule && !dedouane ? { type: "prix-rendu", lien: generateWhatsAppLink(boutique().whatsapp, `Bonjour ${boutique().nom},\n\nJe souhaite obtenir le *prix rendu à Dakar* (dédouanement et transport inclus) pour ce véhicule :\n\n• Véhicule : ${produit.name}\n• Prix affiché : ${enFrancs(prix)} (hors dédouanement)\n• Lien : ${lien}\n\nMerci de me communiquer le montant exact.`) }
    : rendezVous ? { type: "visite", vehicule, visiter: () => setFenetre("visite") }
      : !produit.is_on_order && stock <= 0 ? (boutique().alertes ? { type: "prevenir", prevenir: () => setFenetre("stock") } : { type: "epuise" })
        : { type: "panier", surCommande: produit.is_on_order, panier: { ajouter, source: "[data-photo-principale] img", article: { nom: produit.name, image: variante?.image || photos[0].src, quantite } } };
  const notePrix = vehicule && (dedouane ? "Prix du véhicule, dédouané" : "Prix du véhicule, hors dédouanement");
  const fond = sombre ? "#050d24" : "#f4f8fc";

  return (
    <>
      <section className="f-scene" style={variables(cle)}>
        <div className="f-grille">
          <div className="f-gauche">
            <Fil produit={produit} />
            <Galerie photos={photos} nom={produit.name} anneau={style(cle).anneau} voulue={variante?.image} />
          </div>
          <div className="f-carte">
            {!grand && <Bord couleur={fond} reflet={style(cle).reflet} />}
            <div className="relative grid gap-5">
              <header className="grid gap-3">
                {(produit.brand || produit.is_new) && (
                  <p className="flex flex-wrap items-center gap-2">
                    {produit.brand && <span className="note font-semibold text-texte-doux">{produit.brand}</span>}
                    {produit.is_new && <span className="f-etiquette">Nouveau</span>}
                  </p>
                )}
                <h1 className="f-nom" data-testid="product-name">{produit.name}</h1>
                {produit.short_description && <p className="text-texte-doux">{produit.short_description}</p>}
                <div>
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="f-prix" data-testid="product-price" aria-live="polite">{formatPrice(prix)}</span>
                    {barreAncien > prix && <s className="text-texte-doux"><span className="sr-only">Ancien prix : </span>{formatPrice(barreAncien)}</s>}
                    {remise > 0 && <span className="f-etiquette f-etiquette--promo">-{remise} %</span>}
                  </p>
                  {notePrix && <p className="note mt-1 font-medium text-texte-doux">{notePrix}</p>}
                </div>
                <Stock stock={stock} produit={produit} vehicule={vehicule} />
              </header>

              <Options produit={produit} choix={choix} onChoix={(c) => setChoix((x) => ({ ...x, ...c }))} />

              <div className="f-achat">
                {action.type === "panier" && <Quantite valeur={quantite} max={max} onChange={setVoulue} />}
                <div ref={principal} className="min-w-0 flex-1"><Action action={action} /></div>
              </div>

              <div className="f-secondaires">
                <button type="button" onClick={() => toggleWishlist(produit.product_id)} disabled={favoriEnCours} aria-pressed={favori} className="y-focus" data-testid="wishlist-btn"><Heart className={favori ? "fill-current text-erreur" : undefined} aria-hidden="true" />{favori ? "Dans vos favoris" : "Favoris"}</button>
                {boutique().whatsapp && <a href={generateWhatsAppLink(boutique().whatsapp, messageWhatsApp)} target="_blank" rel="noopener noreferrer" className="y-focus" data-testid={vehicule ? "vehicle-whatsapp-btn" : "whatsapp-order-btn"}><MessageCircle aria-hidden="true" />{rendezVous ? "WhatsApp" : "Commander par WhatsApp"}</a>}
                {!rendezVous && action.type === "panier" && boutique().alertes && <button type="button" onClick={() => setFenetre("prix")} className="y-focus" data-testid="price-alert-btn"><TrendingDown aria-hidden="true" />Alerte prix</button>}
                <ShareButtons product={produit} />
              </div>

              {vehicule ? <InfosVehicule dedouane={dedouane} /> : !rendezVous && <Assurances produit={produit} quantite={quantite} volumineux={volumineux} />}
            </div>
          </div>
        </div>
      </section>

      <div className="v-suite f-suite">
        {grand && <Bord couleur={fond} reflet={style(cle).reflet} />}
        <div className="f-details y-largeur">
          {produit.description && <section aria-labelledby="titre-description"><h2 id="titre-description" className="v-grand f-grand">Description</h2><p className="mt-5 max-w-[68ch] whitespace-pre-line text-texte-doux">{produit.description}</p></section>}
          {caracteristiques.length > 0 && <section aria-labelledby="titre-specs"><h2 id="titre-specs" className="v-grand f-grand">Caractéristiques</h2><Caracteristiques liste={caracteristiques} icones={produit.specs_banner_enabled !== false} /></section>}
        </div>
        <SimilarProducts productId={produit.product_id} />
        <div className="y-largeur pb-16"><ProductReviews productId={produit.product_id} /></div>
      </div>

      {!grand && (
        <div className="f-barre fixed bottom-0 inset-x-0" data-montree={barre ? "" : undefined} inert={barre ? undefined : ""} data-testid="fiche-barre">
          <p className="min-w-0 flex-1"><span className="note block truncate text-texte-doux">{option || produit.name}</span><strong className="block truncate text-lg leading-tight">{formatPrice(prix)}</strong></p>
          <Action action={action} barre />
        </div>
      )}

      {(fenetre === "stock" || fenetre === "prix") && <Alerte type={fenetre} produit={produit} prix={prix} onFermer={() => setFenetre(null)} />}
      <AppointmentModal isOpen={fenetre === "visite"} onClose={() => setFenetre(null)} product={produit} appointmentType={produit.category === "automobile" ? "automobile" : "general"} />
    </>
  );
}

export default function ProductPage() {
  const { productId } = useParams();
  const [etat, setEtat] = useState({});
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    const arret = new AbortController();
    setEtat({});
    const avance = window.__produit; window.__produit = null; // déjà demandé par index.html : repris une fois
    const demander = () => axios.get(`${API_URL}/api/products/${productId}`, { signal: arret.signal }).then((r) => r.data);
    (avance?.id === productId ? avance.demande.then((d) => d || demander()) : demander())
      .then((data) => { if (arret.signal.aborted) return; setEtat({ produit: data }); Analytics.viewProduct(data); })
      .catch((e) => { if (!arret.signal.aborted) setEtat({ erreur: e.response?.status === 404 ? "absent" : "panne" }); });
    return () => arret.abort();
  }, [productId, essai]);
  const { produit, erreur } = etat;

  if (erreur) {
    return (
      <main className="y-page y-largeur grid min-h-[70vh] place-content-center justify-items-center gap-4 text-center" data-testid="product-page">
        <SEO title="Produit non disponible" noIndex />
        <h1 className="titre-2">{erreur === "absent" ? "Produit non trouvé" : "Cette page ne s'est pas chargée"}</h1>
        <p className="text-texte-doux">{erreur === "absent" ? "Il a peut-être été retiré de la vente." : "Vérifiez votre connexion, puis réessayez."}</p>
        {erreur === "absent" ? <Link to="/produits" className="y-bouton y-bouton--principal y-focus">Voir toute la boutique</Link>
          : <button type="button" className="y-bouton y-bouton--principal y-focus" onClick={() => setEssai(essai + 1)}>Réessayer</button>}
      </main>
    );
  }
  if (!produit) {
    return (
      <main className="y-page f-page" data-testid="product-loading" aria-busy="true">
        <p className="sr-only" role="status">Chargement du produit…</p>
        <div className="f-grille f-grille--attente" aria-hidden="true"><div className="y-squelette f-attente" /><div className="grid content-start gap-4"><div className="y-squelette h-8 w-3/4" /><div className="y-squelette h-10 w-1/2" /><div className="y-squelette h-40" /></div></div>
      </main>
    );
  }
  return (
    <main className="y-page f-page" data-testid="product-page">
      <SEO title={produit.name} description={produit.short_description || produit.description?.slice(0, 160)} image={getImageUrl(produit.images?.[0])} url={`/product/${produit.product_id}`} type="product" product={produit} />
      <Fiche key={produit.product_id} produit={produit} />
    </main>
  );
}
