"use client";

/**
 * Site d'une boutique au modèle « Vague » : reprend l'application du kit (anciennement
 * App.jsx + main.jsx), sans routeur propre : Next.js choisit la page (`page`).
 * Les feuilles du kit sont importées ici, dans l'ordre du kit : elles ne se chargent que
 * sur les boutiques « Vague » et ne touchent jamais les autres sites.
 */
import "./design/design.css";
import "./index.css";
import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "sonner";
import { CartProvider } from "./contexts/CartContext";
import { WishlistProvider } from "./contexts/WishlistContext";
import { CurrencyProvider } from "./components/CurrencySelector";
import CartDrawer from "./components/CartDrawer";
import HeroVague from "./components/hero/HeroVague";
import { Selection } from "./components/hero/SuiteVague";
import { useHero } from "./components/hero/useHero";
import CarrouselUnivers from "./components/CarrouselUnivers";
import EnTete from "./EnTete";
import { definirBoutique } from "./data/boutique";

const Fiche = lazy(() => import("./pages/ProductPage"));

function Accueil() {
  const hero = useHero();
  return <main className="v-page"><HeroVague donnees={hero} /><Selection produits={hero.selection} scenes={hero.scenes} /><CarrouselUnivers /></main>;
}

export default function VagueSite({ page = "accueil", boutique }) {
  // Avant le premier rendu : les composants lisent le nom, le logo et le WhatsApp.
  definirBoutique(boutique);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [page]);
  return (
    <CurrencyProvider>
      <CartProvider>
        <WishlistProvider>
          <EnTete />
          <Suspense fallback={<div className="min-h-screen" />}>
            {page === "fiche" ? <Fiche /> : <Accueil />}
          </Suspense>
          <CartDrawer />
          <Toaster position="top-center" richColors />
        </WishlistProvider>
      </CartProvider>
    </CurrencyProvider>
  );
}
