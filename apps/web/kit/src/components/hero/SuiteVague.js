import { useRef } from "react";
import { Link } from "../../lib/routeur";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCart } from "../../contexts/CartContext";
import { useNiveau } from "../../design/niveaux";
import { photoProduit, style, variables } from "../../data/vague";
import { ancienPrix } from "../../lib/catalogue";
import { getPriceRange } from "../../lib/utils";
import { useCurrency } from "../CurrencySelector";
import { aDesOptions } from "../ProductCard";
import BoutonPanier from "../../design/composants/BoutonPanier";
import Bord from "./Bord";
import Eclat from "./Eclat";

export const STYLE_DE = { bleu: "tech", orange: "cuisine", vert: "deco", rose: "beaute", jaune: "auto" }; // catégorie -> couleur

export function CarteProduit({ p, styleDe }) {
  const { addToCart } = useCart();
  const { formatPrice } = useCurrency();
  const { min, max } = getPriceRange(p);
  const barre = ancienPrix(p);
  const surRendezVous = ["automobile", "immobilier"].includes(p.category);
  const epuise = !aDesOptions(p) && !p.is_on_order && p.stock <= 0;
  const direct = !aDesOptions(p) && !surRendezVous && !epuise && min > 0;
  const cle = styleDe[p.category] || "tech";
  const objet = { src: photoProduit({ image: p.images[0], detoure: p.detoure }, 480), photo: !p.detoure };

  const pour = <span className="sr-only"> : {p.name}</span>;
  return (
    <li className="v-carte" style={variables(cle)} data-testid={`selection-${p.product_id}`}>
      <figure><Eclat visuels={{ objet, anneau: style(cle).anneau }} /></figure>
      <h3 className="line-clamp-2"><Link to={`/product/${p.product_id}`}>{p.name}</Link></h3>
      <div className="v-carte-pied">
        <p className="v-prix">{barre > 0 && <s><span className="sr-only">Ancien prix : </span>{formatPrice(barre)}</s>}{max > min && "Dès "}{formatPrice(min)}</p>
        {direct ? <BoutonPanier className="v-bouton v-focus" libelle="Ajouter" fait="Ajouté" icone={null} source={`[data-testid="selection-${p.product_id}"] .v-objet img`}
          ajouter={() => addToCart(p.product_id, 1, {}, { discret: true })} article={{ nom: p.name, image: p.images[0] }}>{pour}</BoutonPanier>
          : <Link className="v-bouton v-focus" to={`/product/${p.product_id}`}>{aDesOptions(p) && !surRendezVous ? "Choisir" : "Voir"}{pour}</Link>}
      </div>
    </li>
  );
}

/** Flèches d'une rangée de cartes (souris et clavier ; au doigt, on fait glisser). */
export function Fleches({ rail, nombre }) {
  const { mouvementReduit } = useNiveau();
  if (nombre < 2) return null;
  const glisser = (s) => rail.current.scrollBy({ left: s * (rail.current.firstElementChild.offsetWidth + 18), behavior: mouvementReduit ? "auto" : "smooth" });
  return <div className="v-fleches"><button type="button" className="v-focus" aria-label="Produits précédents" onClick={() => glisser(-1)}><ArrowLeft aria-hidden="true" /></button><button type="button" className="v-focus" aria-label="Produits suivants" onClick={() => glisser(1)}><ArrowRight aria-hidden="true" /></button></div>;
}

/** « Choisissez, on livre. » : vrais produits en stock, prix du serveur. Absente s'il n'y a rien à montrer. */
export function Selection({ produits, scenes }) {
  const rail = useRef(null);
  const styleDe = { ...STYLE_DE, ...Object.fromEntries(scenes.map((x) => [x.id, x.style])) };
  return (
    <section className="v-suite v-choix" aria-labelledby="titre-choix" data-testid="selection">
      <Bord couleur="#ffffff" reflet="#8fc0ee" />
      <div className="v-tete">
        <h2 id="titre-choix" className="v-grand">Choisissez, on livre.</h2>
        <Fleches rail={rail} nombre={produits?.length || 0} />
      </div>
      {produits === null ? <div className="v-rail" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="v-carte y-squelette" style={{ minHeight: "26rem" }} />)}</div>
        : produits?.length ? <ul ref={rail} className="v-rail" aria-label="Sélection de produits">{produits.map((p) => <CarteProduit key={p.product_id} p={p} styleDe={styleDe} />)}</ul>
          : <p className="relative px-[var(--v-g)] pt-6"><Link to="/produits" className="y-bouton y-bouton--principal y-focus">Voir toute la boutique</Link></p>}
    </section>
  );
}
