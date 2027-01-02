"use client";

import "./design/design.css";
import "./index.css";
import { Globe, Package, ShoppingCart, Truck, Users, Wallet, LayoutGrid } from "lucide-react";
import CoqueVerre from "./components/Admin/verre/CoqueVerre";
import { definirBoutique } from "./data/boutique";

/** Pages de Y-COM proposées dans le menu du tableau « Vague » (ouvertes en pleine page). */
const MENU = [
  { nom: "Boutique", liens: [
    { id: "orders", label: "Commandes", icon: ShoppingCart, href: "/dashboard/commandes" },
    { id: "products", label: "Produits", icon: Package, href: "/dashboard/produits" },
    { id: "customers", label: "Clients", icon: Users, href: "/dashboard/clients" },
    { id: "delivery", label: "Livraison", icon: Truck, href: "/dashboard/livraison" },
    { id: "payments", label: "Paiements", icon: Wallet, href: "/dashboard/paiements" },
  ] },
  { nom: "Site", liens: [
    { id: "site", label: "Mon site", icon: Globe, href: "/dashboard/mon-site" },
    { id: "classique", label: "Tableau de bord complet", icon: LayoutGrid, href: "/dashboard" },
  ] },
];
const ACTIONS = { nouveauProduit: () => window.location.assign("/dashboard/produits/nouveau") };

/**
 * Tableau de bord « Vague » : la coque du kit posée au-dessus de la page (elle couvre
 * l'habillage du dashboard Y-COM). Les chiffres viennent de /api/dashboard/tableau.
 */
export default function TableauVague({ page, user, boutique, sortir }) {
  definirBoutique(boutique);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 80 }}>
      <CoqueVerre page={page} menu={MENU} user={user} sortir={() => sortir()} actions={ACTIONS} />
    </div>
  );
}
