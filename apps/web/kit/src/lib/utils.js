import { nomCapacite, nomCouleur } from "./options";
import { boutique } from "../data/boutique";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Format price in FCFA
export function formatPrice(price) {
  if (price === null || price === undefined) return "";
  return new Intl.NumberFormat("fr-SN", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price) + " FCFA";
}

// Truncate text
export function truncateText(text, maxLength) {
  if (!text) return "";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

// Get category display name
export function getCategoryName(categoryId) {
  const categories = {
    electronique: "Électronique",
    electromenager: "Électroménager",
    decoration: "Décoration & Mobilier",
    beaute: "Beauté & Bien-être",
    automobile: "Automobile",
  };
  return categories[categoryId] || categoryId || "";
}

// Calculate discount percentage
export function calculateDiscount(originalPrice, currentPrice) {
  if (!originalPrice || originalPrice <= currentPrice) return 0;
  return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
}

// Format date
export function formatDate(dateString) {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("fr-SN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return "";
  }
}

// Format date with time
export function formatDateTime(dateString) {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("fr-SN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

// Get order status display
export function getOrderStatusDisplay(status) {
  const statuses = {
    pending: { label: "En attente", class: "status-pending" },
    awaiting_payment: { label: "En attente de paiement", class: "status-pending" },
    payment_failed: { label: "Paiement non abouti", class: "status-cancelled" },
    pending_review: { label: "À confirmer", class: "status-pending" },
    confirmed: { label: "Confirmée", class: "status-processing" },
    in_transit: { label: "En livraison", class: "status-shipped" },
    out_for_delivery: { label: "En livraison", class: "status-shipped" },
    expired: { label: "Expirée (non payée)", class: "status-cancelled" },
    processing: { label: "En traitement", class: "status-processing" },
    shipped: { label: "Expédié", class: "status-shipped" },
    delivered: { label: "Livré", class: "status-delivered" },
    cancelled: { label: "Annulé", class: "status-cancelled" },
  };
  return statuses[status] || { label: status, class: "" };
}

// Get payment status display
export function getPaymentStatusDisplay(status) {
  const statuses = {
    pending: { label: "En attente", class: "status-pending" },
    paid: { label: "Payé", class: "status-delivered" },
    failed: { label: "Échoué", class: "status-cancelled" },
    awaiting_payment: { label: "En attente", class: "status-pending" },
    cancelled: { label: "Annulé", class: "status-cancelled" },
    expired: { label: "Expiré", class: "status-cancelled" },
    cod_pending: { label: "À la livraison", class: "status-pending" },
    refund_required: { label: "À rembourser", class: "status-cancelled" },
  };
  return statuses[status] || { label: status, class: "" };
}

// Local storage helpers
export function getFromStorage(key, defaultValue = null) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

export function setToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

// Validate email
export function isValidEmail(email) {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Validate phone (Senegal format)
export function isValidPhone(phone) {
  if (!phone) return false;
  const phoneRegex = /^(\+221|221)?[7][0-9]{8}$/;
  return phoneRegex.test(phone.replace(/\s/g, ""));
}

// Generate WhatsApp link for order
export function generateWhatsAppLink(phone, message) {
  if (!phone) return "";
  const encodedMessage = encodeURIComponent(message || "");
  const cleanPhone = phone.replace(/\s/g, "").replace(/^\+/, "");
  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

// Generate order message for WhatsApp
export function generateOrderMessage(items, total, shipping) {
  let message = `🛒 *Nouvelle Commande - ${boutique().nom}*\n\n`;
  message += "*Produits:*\n";
  
  if (Array.isArray(items)) {
    items.forEach((item, index) => {
      message += `${index + 1}. ${item.name || "Produit"} x${item.quantity || 1} - ${formatPrice((item.price || 0) * (item.quantity || 1))}\n`;
    });
  }
  
  message += `\n*Total:* ${formatPrice(total)}\n\n`;
  
  if (shipping) {
    message += "*Livraison:*\n";
    message += `Nom: ${shipping.full_name || ""}\n`;
    message += `Téléphone: ${shipping.phone || ""}\n`;
    message += `Adresse: ${shipping.address || ""}\n`;
    message += `Ville: ${shipping.city || ""}\n`;
    message += `Région: ${shipping.region || ""}\n`;
    if (shipping.notes) message += `Notes: ${shipping.notes}\n`;
  }
  
  return message;
}

// ============================================
// IMAGE URL HANDLING - SIMPLIFIED AND ROBUST
// ============================================

// Placeholder image (SVG data URI - always works, shows "Image non disponible")
export const PLACEHOLDER_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect fill='%23f5f5f7' width='400' height='400'/%3E%3Crect x='140' y='140' width='120' height='90' rx='8' fill='none' stroke='%23ccc' stroke-width='3'/%3E%3Ccircle cx='165' cy='165' r='12' fill='%23ccc'/%3E%3Cpath d='M150 215 L185 180 L220 215 L245 190' fill='none' stroke='%23ccc' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ctext fill='%23999' font-family='system-ui,sans-serif' font-size='14' x='50%25' y='75%25' text-anchor='middle'%3EImage non disponible%3C/text%3E%3C/svg%3E";

// Get the base URL for API calls
function getBaseUrl() {
  // Use environment variable if available
  if (process.env.REACT_APP_BACKEND_URL) {
    return process.env.REACT_APP_BACKEND_URL.replace(/\/$/, "");
  }
  // Fallback to current origin
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "";
}

/**
 * Convert any image URL to a working URL
 * Handles: external URLs, relative URLs, uploaded files
 */
export function getImageUrl(imageUrl, fallback = PLACEHOLDER_IMAGE) {
  // No URL provided - return fallback
  if (!imageUrl || typeof imageUrl !== "string") {
    return fallback;
  }

  const trimmedUrl = imageUrl.trim();
  
  // Empty string - return fallback
  if (!trimmedUrl) {
    return fallback;
  }

  // Already a complete URL (http/https) - return as-is
  if (trimmedUrl.startsWith("http://") || trimmedUrl.startsWith("https://")) {
    return trimmedUrl;
  }

  // Data URI - return as-is
  if (trimmedUrl.startsWith("data:")) {
    return trimmedUrl;
  }

  const baseUrl = getBaseUrl();

  // Relative URL starting with /api/ - prepend base URL
  if (trimmedUrl.startsWith("/api/")) {
    return `${baseUrl}${trimmedUrl}`;
  }

  // Legacy upload path without the /api prefix - route it through the backend
  // (nginx returns index.html for /uploads/... -> blank <img>)
  if (trimmedUrl.startsWith("/uploads/")) {
    return `${baseUrl}/api${trimmedUrl}`;
  }

  // Relative URL starting with / - return as-is (local asset)
  if (trimmedUrl.startsWith("/")) {
    return trimmedUrl;
  }

  // Just a filename - assume it's an upload
  return `${baseUrl}/api/uploads/${trimmedUrl}`;
}

/** Photo envoyée depuis le back-office, réduite par le serveur (240, 480 ou 800 px). Les autres adresses ne changent pas. */
export function vignette(imageUrl, largeur) {
  const url = getImageUrl(imageUrl);
  return url.includes("/api/uploads/") ? `${url}${url.includes("?") ? "&" : "?"}w=${largeur}` : url;
}

/**
 * Get array of resolved image URLs
 */
export function getImageUrls(images, fallback = PLACEHOLDER_IMAGE) {
  if (!images || !Array.isArray(images) || images.length === 0) {
    return [fallback];
  }
  return images.map(img => getImageUrl(img, fallback));
}

// Prix affiché = prix facturé : même règle que le serveur (order_service.flash_active).
export function getSalePrice(product) {
  return getPriceRange(product).min;
}

// Prix réellement payés. Produit à options : du moins cher au plus cher, sans vente flash
// (le serveur l'ignore pour ces produits, chaque option a son prix).
export function getPriceRange(product) {
  if (!product) return { min: 0, max: 0 };
  const base = product.price || 0;
  if (product.has_variants && product.variants?.length > 0) {
    const prices = product.variants.map((v) => v.price || base);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }
  if (product.has_variants && !product.variants) {
    return { min: product.price_min ?? base, max: product.price_max ?? base };
  }
  const price = isFlashActive(product) ? product.flash_sale_price : base;
  return { min: price, max: price };
}

export function isFlashActive(product) {
  return Boolean(
    product.is_flash_sale &&
    product.flash_sale_price > 0 &&
    product.flash_sale_end &&
    new Date(product.flash_sale_end) > new Date() &&
    !(product.has_variants && (!product.variants || product.variants.length > 0))
  );
}

// « 185 000 FCFA », ou « Dès 300 000 FCFA » quand le prix dépend de l'option.
export function getPriceLabel(product, format = formatPrice) {
  const { min, max } = getPriceRange(product);
  return max > min ? `Dès ${format(min)}` : format(min);
}

// Option choisie, pour le panier et les commandes ("" pour les anciennes commandes).
export function getItemOptions(item) {
  if (item.gift_box) {
    return [item.gift_box.wrapping, ...(item.gift_box.items || []).map((i) => i.name)].filter(Boolean).join(" · ");
  }
  return [[nomCapacite(item.variant?.capacity), nomCouleur(item.variant?.color)].filter(Boolean).join(" · ") || item.variant?.label || item.color, item.size && `Taille ${item.size}`].filter(Boolean).join(" · ");
}
