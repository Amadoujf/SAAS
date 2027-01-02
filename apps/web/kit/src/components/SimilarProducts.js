import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { CarteProduit, Fleches, STYLE_DE } from "./hero/SuiteVague";

const API_URL = process.env.REACT_APP_BACKEND_URL;

/** « Vous aimerez aussi » : les mêmes cartes que l'accueil. Absent s'il n'y a rien à proposer. */
export default function SimilarProducts({ productId }) {
  const [produits, setProduits] = useState([]);
  const rail = useRef(null);
  useEffect(() => {
    const arret = new AbortController();
    setProduits([]);
    axios.get(`${API_URL}/api/products/${productId}/similar?limit=8`, { signal: arret.signal })
      .then(({ data }) => setProduits(data.filter((p) => p.images?.[0]))).catch(() => { /* la fiche reste complète sans cette rangée */ });
    return () => arret.abort();
  }, [productId]);
  if (!produits.length) return null;
  return (
    <section aria-labelledby="titre-similaires" className="f-similaires" data-testid="similar-products">
      <div className="v-tete">
        <h2 id="titre-similaires" className="v-grand f-grand">Vous aimerez aussi</h2>
        <Fleches rail={rail} nombre={produits.length} />
      </div>
      <ul ref={rail} className="v-rail" aria-label="Produits similaires">{produits.map((p) => <CarteProduit key={p.product_id} p={p} styleDe={STYLE_DE} />)}</ul>
    </section>
  );
}
