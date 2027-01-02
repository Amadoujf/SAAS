import { useLayoutEffect, useRef } from "react";
import { Link } from "./lib/routeur";
import { Moon, ShoppingBag, Sun } from "lucide-react";
import { boutique } from "./data/boutique";
import { useCart } from "./contexts/CartContext";
import { useEnvol } from "./design/envol";
import { useTheme } from "./design/theme";
import MiniPanier from "./components/MiniPanier";

const rond = "y-focus relative grid h-11 w-11 shrink-0 place-items-center rounded-commande";

/** En-tête minimal. À garder dans le vôtre : la classe y-barre, la variable --y-haut et data-testid="nav-cart-btn" (le sac où tombe le produit). */
export default function EnTete() {
  const barre = useRef(null);
  const { cartCount, setIsOpen } = useCart();
  const { ajout, retenu } = useEnvol();
  const { sombre, basculer } = useTheme();
  const vu = useRef(0);
  if (!retenu) vu.current = cartCount; // le nombre change quand le produit tombe dans le sac, pas avant
  useLayoutEffect(() => {
    const mesurer = () => document.documentElement.style.setProperty("--y-haut", `${barre.current.offsetHeight}px`);
    const o = new ResizeObserver(mesurer); o.observe(barre.current); mesurer();
    return () => o.disconnect();
  }, []);
  return (
    <div className="sticky top-0 z-50">
      <header ref={barre} className="y-verre y-barre relative border-b text-texte">
        <div className="y-largeur flex h-16 items-center gap-1 lg:h-[4.5rem]">
          <Link to="/" className="y-focus mr-auto flex min-h-11 items-center" data-testid="nav-logo">
            {/* Logo de la boutique, sinon son nom (lisible en clair comme en sombre), sinon Y-COM. */}
            {boutique().logo ? (
              <img src={boutique().logo} alt={`${boutique().nom}, accueil`} className="h-8 w-auto lg:h-10" />
            ) : boutique().nom ? (
              <span className="titre-3 max-w-[60vw] truncate">{boutique().nom}<span className="sr-only">, accueil</span></span>
            ) : (
              <img src="/assets/logo.svg" alt="Y-COM, accueil" width="320" height="83" className="h-8 w-auto lg:h-10" />
            )}
          </Link>
          <button type="button" className={rond} onClick={basculer} aria-label={sombre ? "Mode clair" : "Mode sombre"}>{sombre ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</button>
          <button type="button" className={rond} onClick={() => setIsOpen(true)} data-testid="nav-cart-btn"><ShoppingBag aria-hidden="true" /><span className="sr-only">Panier</span>{vu.current > 0 && <span className="y-pastille"><span key={vu.current} className="y-pastille-chiffre">{vu.current}</span></span>}</button>
        </div>
      </header>
      {ajout && <MiniPanier key={ajout.cle} ajout={ajout} />}
    </div>
  );
}
