import { createContext, useContext, useState } from "react";

/** Favoris gardés en mémoire. À brancher sur votre serveur. */
const Contexte = createContext(null);
export function WishlistProvider({ children }) {
  const [ids, setIds] = useState([]);
  const isInWishlist = (id) => ids.includes(id);
  const toggleWishlist = async (id) => setIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return <Contexte.Provider value={{ isInWishlist, toggleWishlist, loading: false, wishlist: { items: [] } }}>{children}</Contexte.Provider>;
}
export const useWishlist = () => useContext(Contexte);
