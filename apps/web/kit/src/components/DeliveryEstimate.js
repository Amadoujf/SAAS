import { useEffect, useState } from "react";
import { Link } from "../lib/routeur";
import axios from "axios";
import { Truck } from "lucide-react";
import { useCurrency } from "./CurrencySelector";
import { useTariffs, getDeliveryArea, saveDeliveryArea } from "../lib/shipping";

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Frais de livraison réels pour ces articles, calculés par le serveur comme à la commande. onQuote : reçoit le devis, pour un total.
export default function DeliveryEstimate({ items, onNavigate, onQuote }) {
  const { formatPrice } = useCurrency();
  const { tariffs, failed } = useTariffs();
  const [area, setArea] = useState(getDeliveryArea);
  const [quote, setQuote] = useState(null);
  const itemsKey = items.map((i) => `${i.product_id}:${i.quantity}`).join(",");

  useEffect(() => {
    setQuote(null);
    if (!area || !itemsKey) return undefined;
    let active = true;
    axios
      .post(`${API_URL}/api/shipping/quote`, {
        items: items.map(({ product_id, quantity }) => ({ product_id, quantity })),
        neighborhood: area,
        city: area,
      })
      .then(({ data }) => active && setQuote(data))
      .catch(() => active && setQuote({ error: true }));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area, itemsKey]);

  useEffect(() => { onQuote?.(quote); }, [quote, onQuote]);

  const choose = (value) => {
    setArea(value);
    saveDeliveryArea(value);
  };

  return (
    <div className="space-y-2 text-[0.9375rem]" data-testid="delivery-estimate">
      {tariffs && (
        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 flex-shrink-0 text-texte-doux" aria-hidden="true" />
          <select
            value={area}
            onChange={(e) => choose(e.target.value)}
            aria-label="Quartier ou ville de livraison"
            className="y-saisie y-focus min-w-0 flex-1"
          >
            <option value="">Choisir mon quartier ou ma ville</option>
            {tariffs.zones.map((zone) => (
              <optgroup key={zone.id} label={zone.label}>
                {zone.neighborhoods.map((n) => <option key={n} value={n}>{n}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      )}
      <p className="text-texte-doux" aria-live="polite">
        {failed || quote?.error ? (
          "Frais de livraison indisponibles pour le moment. Ils seront affichés avant la validation."
        ) : quote?.no_delivery ? (
          quote.message
        ) : quote ? (
          <>Livraison : <strong className="text-texte" data-testid="delivery-fee">{formatPrice(quote.delivery_fee)}</strong></>
        ) : area ? (
          "Calcul des frais…"
        ) : (
          "Les frais de livraison dépendent de votre quartier."
        )}{" "}
        <Link to="/livraison" onClick={onNavigate} className="underline">Voir tous les tarifs</Link>
      </p>
    </div>
  );
}
