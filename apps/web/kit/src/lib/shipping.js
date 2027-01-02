// Frais de livraison : tout vient du serveur (GET /api/shipping/zones), jamais d'un prix écrit ici.
import { useEffect, useState } from "react";
import axios from "axios";
import { formatPrice, getFromStorage, setToStorage } from "./utils";

const API_URL = process.env.REACT_APP_BACKEND_URL;
const AREA_KEY = "delivery_area";

let request = null;
export function fetchTariffs() {
  request = request || axios.get(`${API_URL}/api/shipping/zones`).then((r) => r.data);
  return request.catch((error) => {
    request = null; // un nouvel affichage réessaiera
    throw error;
  });
}

// { tariffs, failed } : failed = le serveur n'a pas répondu, on n'invente pas de montant.
export function useTariffs() {
  const [state, setState] = useState({ tariffs: null, failed: false });
  useEffect(() => {
    let active = true;
    fetchTariffs()
      .then((tariffs) => active && setState({ tariffs, failed: false }))
      .catch(() => active && setState({ tariffs: null, failed: true }));
    return () => { active = false; };
  }, []);
  return state;
}

// Quartier choisi par le client : repris du panier à la commande.
export const getDeliveryArea = () => getFromStorage(AREA_KEY, "") || "";
export const saveDeliveryArea = (area) => setToStorage(AREA_KEY, area);

const range = (fees) => {
  const [min, max] = [Math.min(...fees), Math.max(...fees)];
  return min === max ? formatPrice(min) : `${formatPrice(min)} à ${formatPrice(max)}`;
};

// Réponse courte de la FAQ, construite avec les tarifs du serveur.
export function tariffSummary(tariffs) {
  const others = tariffs.categories
    .map((c) => `${c.label.toLowerCase()} : ${range(Object.values(c.fees))}`)
    .join(" ; ");
  return (
    `Les frais dépendent de votre quartier et du type de produit. ` +
    `Téléphones, TV et petits articles : ${range(tariffs.standard.map((t) => t.fee))}. ` +
    `Autres produits, ${others}. ${tariffs.rule} ` +
    `Le montant exact s'affiche dans le panier et avant la validation de la commande.`
  );
}
