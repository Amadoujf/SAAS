import { Bell, Calendar, ClipboardCheck } from "lucide-react";
import BoutonPanier from "../../design/composants/BoutonPanier";
import { cn } from "../../lib/utils";

/** Le bouton principal de la fiche, le même dans la carte et dans la barre du téléphone. action.type : panier, prevenir, epuise, visite, prix-rendu.
 *  « epuise » : article épuisé et alertes non proposées par la boutique (aucune promesse de rappel). */
export default function Action({ action, barre, className }) {
  const classe = cn("y-bouton y-bouton--achat y-focus", barre ? "flex-1 !px-3" : "y-bouton--grand y-bouton--large", className);
  const repere = (id) => (barre ? undefined : id);
  if (action.type === "panier") return <BoutonPanier {...action.panier} libelle={action.surCommande ? "Commander ce produit" : "Ajouter au panier"} fait={barre ? "Ajouté" : undefined} className={classe} data-testid={repere("add-to-cart-btn")} />;
  if (action.type === "prix-rendu") return <a href={action.lien} target="_blank" rel="noopener noreferrer" className={classe} data-testid={repere("vehicle-quote-btn")}><ClipboardCheck aria-hidden="true" />{barre ? "Prix rendu à Dakar" : "Obtenir le prix rendu à Dakar"}</a>;
  if (action.type === "visite") return <button type="button" onClick={action.visiter} className={classe} data-testid={repere(action.vehicule ? "vehicle-visit-btn" : "appointment-btn")}><Calendar aria-hidden="true" />{action.vehicule || barre ? "Faire une visite" : "Prendre rendez-vous pour une visite"}</button>;
  if (action.type === "epuise") return <button type="button" disabled className={cn(classe, "y-bouton--principal opacity-60")} data-testid={repere("sold-out-btn")}>Épuisé</button>;
  return <button type="button" onClick={action.prevenir} className={cn(classe, "y-bouton--principal")} data-testid={repere("notify-stock-btn")}><Bell aria-hidden="true" />{barre ? "Prévenez-moi" : "Prévenez-moi quand disponible"}</button>;
}
