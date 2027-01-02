import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "../lib/routeur";
import axios from "axios";
import { toast } from "sonner";
import Analytics from "../lib/analytics";

const CartContext = createContext(null);

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Generate or get cart session ID from localStorage
const getCartSessionId = () => {
  let sessionId = localStorage.getItem("cart_session");
  if (!sessionId) {
    sessionId = `cart_${Math.random().toString(36).substr(2, 12)}`;
    localStorage.setItem("cart_session", sessionId);
  }
  return sessionId;
};

// Create axios instance with cart session header
const cartApi = axios.create({
  baseURL: API_URL,
});

// Add cart session header to all requests
cartApi.interceptors.request.use((config) => {
  config.headers["X-Cart-Session"] = getCartSessionId();
  return config;
});

export function CartProvider({ children }) {
  const navigate = useNavigate();
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch cart
  const fetchCart = useCallback(async () => {
    try {
      const response = await cartApi.get("/api/cart");
      setCart(response.data);
    } catch (error) {
      console.error("Error fetching cart:", error);
    }
  }, []);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  // Add to cart. options : { variant_id, color, size, gift_box }.
  // Le prix n'est jamais envoyé : le serveur le relit dans le catalogue.
  const addToCart = async (productId, quantity = 1, options = {}, { discret = false } = {}) => {
    const { variant_id, color, size, gift_box } = options || {};
    setLoading(true);
    try {
      const response = await cartApi.post("/api/cart/add", {
        product_id: productId, quantity, variant_id, color, size, gift_box,
      });
      await fetchCart();
      const addedItem = response.data?.item || { product_id: productId, price: 0, name: "" };
      Analytics.addToCart(addedItem, quantity);
      // discret : le bouton et le mini-panier montrent déjà l'ajout (voir design/composants/BoutonPanier).
      if (!discret) { toast.success("Produit ajouté au panier"); setIsOpen(true); }
      return true;
    } catch (error) {
      const data = error.response?.data;
      if (data?.code === "variant_required") {
        toast.info(data.detail);
        navigate(`/product/${productId}`);
      } else {
        toast.error(typeof data?.detail === "string" ? data.detail : "Erreur lors de l'ajout au panier");
      }
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Update cart item quantity
  const updateQuantity = async (item, quantity) => {
    setLoading(true);
    try {
      await cartApi.put("/api/cart/update", { product_id: item.product_id, line_key: item.line_key, quantity });
      await fetchCart();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erreur lors de la mise à jour");
    } finally {
      setLoading(false);
    }
  };

  // Remove from cart
  const removeFromCart = async (item, { discret = false } = {}) => {
    setLoading(true);
    try {
      await cartApi.delete(`/api/cart/remove/${encodeURIComponent(item.product_id)}`, {
        params: { line_key: item.line_key },
      });
      // Track remove from cart
      Analytics.removeFromCart(item, item.quantity);
      await fetchCart();
      if (!discret) toast.success("Produit retiré du panier");
      return true;
    } catch (error) {
      toast.error("Erreur lors de la suppression");
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Restore items into the cart (reprise de panier abandonné)
  const restoreItems = async (items = []) => {
    setLoading(true);
    let restored = 0;
    try {
      for (const it of items) {
        const pid = it.product_id || it.productId || it.id;
        if (!pid) continue;
        try {
          await cartApi.post("/api/cart/add", {
            product_id: pid, quantity: it.quantity || 1,
            variant_id: it.variant_id, color: it.color, size: it.size, gift_box: it.gift_box,
          });
          restored += 1;
        } catch (_) {
          /* produit indisponible : on l'ignore */
        }
      }
      await fetchCart();
    } finally {
      setLoading(false);
    }
    return restored;
  };

  // Clear cart
  const clearCart = async () => {
    setLoading(true);
    try {
      await cartApi.delete("/api/cart/clear");
      setCart({ items: [], total: 0 });
    } catch (error) {
      toast.error("Erreur lors du vidage du panier");
    } finally {
      setLoading(false);
    }
  };

  // Get cart count
  const cartCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  const value = {
    cart,
    loading,
    isOpen,
    setIsOpen,
    addToCart,
    updateQuantity,
    removeFromCart,
    restoreItems,
    clearCart,
    fetchCart,
    cartCount,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
