import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Champ } from "../../design/composants/Champs";
import { Fenetre } from "../../design/composants/Fenetre";
import { formatPrice } from "../../lib/utils";

const API = process.env.REACT_APP_BACKEND_URL;

/** « Prévenez-moi » (retour en stock) et « Alerte baisse de prix ». Le message affiché est celui du serveur. */
export default function Alerte({ type, produit, prix, onFermer }) {
  const stock = type === "stock";
  const [email, setEmail] = useState("");
  const [cible, setCible] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const repere = stock ? "notify" : "price-alert";
  const envoyer = async (e) => {
    e.preventDefault();
    setEnvoi(true);
    const pid = produit.product_id;
    try {
      const { data } = await axios.post(`${API}/api/products/${pid}/${stock ? "notify-stock" : "price-alert"}`, { email, product_id: pid, ...(stock ? {} : { target_price: cible ? parseInt(cible, 10) : null }) });
      const deja = data.already_subscribed;
      (deja ? toast.info : toast.success)(stock ? (deja ? "Vous êtes déjà inscrit pour ce produit" : "Vous serez notifié dès que le produit sera disponible !") : data.message);
      onFermer();
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Une erreur est survenue. Veuillez réessayer.");
    } finally { setEnvoi(false); }
  };
  return (
    <Fenetre open onOpenChange={(o) => !o && onFermer()} titre={stock ? "Prévenez-moi" : "Alerte baisse de prix"}
      description={stock ? `Un e-mail vous prévient dès que « ${produit.name} » est de nouveau disponible.` : `Un e-mail vous prévient quand « ${produit.name} » baisse de prix.`}>
      <form onSubmit={envoyer} className="grid gap-4">
        <Champ libelle="Votre e-mail" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="votre@email.com" data-testid={`${repere}-email-input`} />
        {!stock && <Champ libelle="Prix souhaité, en FCFA" facultatif type="number" inputMode="numeric" min={1} max={prix - 1} value={cible} onChange={(e) => setCible(e.target.value)} aide={`Prix actuel : ${formatPrice(prix)}. Laissez vide pour toute baisse.`} data-testid="price-alert-target-input" />}
        <button type="submit" disabled={envoi} className="y-bouton y-bouton--principal y-bouton--large y-focus" data-testid={`${repere}-submit-btn`}>{envoi ? "Envoi…" : stock ? "Me prévenir" : "Créer l'alerte"}</button>
      </form>
    </Fenetre>
  );
}
