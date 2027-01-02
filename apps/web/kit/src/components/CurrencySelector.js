import { useState, useEffect, createContext, useContext } from "react";
import { ChevronDown } from "lucide-react";
import axios from "axios";
import { cn } from "../lib/utils";

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Currency Context
const CurrencyContext = createContext(null);

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error("useCurrency must be used within CurrencyProvider");
  }
  return context;
};

// Available currencies
const CURRENCIES = [
  { code: "XOF", name: "Franc CFA", symbol: "FCFA", flag: "🇸🇳" },
  { code: "EUR", name: "Euro", symbol: "€", flag: "🇪🇺" },
  { code: "USD", name: "Dollar US", symbol: "$", flag: "🇺🇸" },
];

// Currency Provider
export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(() => {
    return localStorage.getItem("currency") || "XOF";
  });
  const [rates, setRates] = useState({ XOF: 1, EUR: 0.00152, USD: 0.00165 });
  const [loading, setLoading] = useState(false);

  // Fetch rates on mount
  useEffect(() => {
    const fetchRates = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/currency/rates`);
        setRates(res.data.rates);
      } catch (e) {
        console.error("Failed to fetch rates:", e);
      }
    };
    fetchRates();
  }, []);

  // Save currency preference
  useEffect(() => {
    localStorage.setItem("currency", currency);
  }, [currency]);

  // Convert price from XOF to selected currency
  const convertPrice = (priceInXOF) => {
    const rate = rates[currency] || 1;
    return priceInXOF * rate;
  };

  // Format price with currency symbol
  const formatPrice = (priceInXOF, options = {}) => {
    const converted = convertPrice(priceInXOF);
    const currencyInfo = CURRENCIES.find(c => c.code === currency);
    
    if (currency === "XOF") {
      return `${Math.round(converted).toLocaleString("fr-FR")} FCFA`;
    } else if (currency === "EUR") {
      return `${converted.toFixed(2).replace(".", ",")} €`;
    } else if (currency === "USD") {
      return `$${converted.toFixed(2)}`;
    }
    
    return `${converted.toFixed(2)} ${currencyInfo?.symbol || currency}`;
  };

  return (
    <CurrencyContext.Provider value={{
      currency,
      setCurrency,
      currencies: CURRENCIES,
      rates,
      convertPrice,
      formatPrice,
      loading
    }}>
      {children}
    </CurrencyContext.Provider>
  );
}

// Currency Selector Component
export function CurrencySelector({ className }) {
  const { currency, setCurrency, currencies } = useCurrency();
  

  // Liste native : clavier, lecteur d'écran et sélecteur du téléphone fonctionnent sans code en plus.
  return (
    <label className={cn("relative inline-flex", className)}>
      <span className="sr-only">Devise d’affichage</span>
      <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="y-focus min-h-11 cursor-pointer appearance-none rounded-commande bg-transparent py-2 pl-3 pr-8 font-medium text-texte [&>option]:bg-surface">
        {currencies.map((c) => <option key={c.code} value={c.code}>{c.symbol === "FCFA" ? "FCFA" : `${c.code} ${c.symbol}`}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
    </label>
  );
}

export default CurrencySelector;
