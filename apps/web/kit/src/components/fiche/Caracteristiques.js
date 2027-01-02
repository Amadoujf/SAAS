import {
  Calendar,
  Gauge,
  Fuel,
  Cog,
  Battery,
  Palette,
  HardDrive,
  Cpu,
  Smartphone,
  Thermometer,
  Wind,
  Zap,
  Shield,
  Tv,
  Monitor,
  Wifi,
  Square,
  Car,
  Home,
  Ruler,
  Bluetooth,
  Camera,
  DoorOpen,
  Cable,
  Snowflake,
  Weight,
  Volume2,
  Gauge as Speed,
  Layers,
  Sun,
  Box as BoxIcon,
} from "lucide-react";

// Icon mapping for different characteristics
const ICON_MAP = {
  // Vehicles
  annee: Calendar,
  année: Calendar,
  year: Calendar,
  kilometrage: Gauge,
  kilométrage: Gauge,
  km: Gauge,
  carburant: Fuel,
  fuel: Fuel,
  transmission: Cog,
  gearbox: Cog,
  // Phones
  stockage: HardDrive,
  storage: HardDrive,
  capacité: HardDrive,
  memoire: Cpu,
  mémoire: Cpu,
  ram: Cpu,
  batterie: Battery,
  battery: Battery,
  etat: Shield,
  état: Shield,
  condition: Shield,
  couleur: Palette,
  color: Palette,
  // Climatiseur
  puissance: Zap,
  power: Zap,
  surface: Square,
  refroidissement: Wind,
  cooling: Wind,
  economie: Zap,
  économie: Zap,
  garantie: Shield,
  warranty: Shield,
  // TV
  dimensions: Ruler,
  taille: Monitor,
  size: Monitor,
  resolution: Tv,
  résolution: Tv,
  smart: Wifi,
  android: Smartphone,
  connectivite: Wifi,
  connectivité: Wifi,
  // Default
  default: Zap,
};

// Get icon component for a characteristic
const getIconForSpec = (key) => {
  const normalizedKey = key.toLowerCase().replace(/[_\s]/g, "");
  for (const [iconKey, IconComponent] of Object.entries(ICON_MAP)) {
    if (normalizedKey.includes(iconKey)) {
      return IconComponent;
    }
  }
  return ICON_MAP.default;
};

// Named icon lookup (valeurs renvoyées par l'IA / stockées dans specs_meta.icon)
const NAME_ICON = {
  places: Car,
  materiau: Square,
  wifi: Wifi,
  bluetooth: Bluetooth,
  btu: Snowflake,
  camera: Camera,
  toit_ouvrant: Sun,
  quatre_roues: Car,
  portes: DoorOpen,
  capacite: BoxIcon,
  ecran: Monitor,
  hdmi: Cable,
  usb: Cable,
  orthopedique: Layers,
  fermete: Layers,
  epaisseur: Ruler,
  inverter: Zap,
  nofrost: Snowflake,
  poids: Weight,
  vitesse: Speed,
  audio: Volume2,
  android: Smartphone,
  default: ICON_MAP.default,
};
const iconByName = (name) => {
  if (!name) return null;
  if (NAME_ICON[name]) return NAME_ICON[name];
  for (const [k, C] of Object.entries(ICON_MAP)) {
    if (name.includes(k)) return C;
  }
  return null;
};

const NOMS = {
  screen_size: "Taille d'écran", resolution: "Résolution", smart_tv: "Smart TV", android_tv: "Android TV", google_tv: "Google TV", wifi: "Wi-Fi", hdmi_ports: "Ports HDMI", usb_ports: "Ports USB",
  warranty: "Garantie", surface: "Surface recommandée", dimension: "Dimensions", epaisseur: "Épaisseur", fermete: "Fermeté", matiere: "Matière", storage: "Stockage", color: "Couleur", display: "Écran",
  annee: "Année", kilometrage: "Kilométrage", etat: "État", modele: "Modèle", salles_bain: "Salles de bain", netflix: "Netflix", youtube: "YouTube",
};
const nom = (cle) => NOMS[cle] || cle.replace(/_/g, " ").trim().replace(/^./, (l) => l.toUpperCase());
const VEHICULE = ["marque", "modele", "annee", "kilometrage", "carburant", "transmission", "puissance", "etat", "places", "couleur"];

/** Liste unique des caractéristiques. L'admin peut renommer, ordonner ou masquer une ligne (specs_meta). */
export function lireCaracteristiques(p) {
  const v = p.vehicle_specs || {};
  const liste = p.category === "automobile" ? VEHICULE.filter((c) => v[c]).map((c, i) => ({ cle: c, nom: nom(c), valeur: v[c], ordre: i - 100 })) : [];
  Object.entries(p.specs || {}).forEach(([cle, valeur]) => {
    const meta = p.specs_meta?.[cle] || {};
    if (valeur === "" || valeur == null || valeur === false || cle.startsWith("_") || meta.hidden || typeof valeur === "object" || liste.some((x) => x.cle === cle)) return;
    liste.push({ cle, nom: meta.label || nom(cle), icone: meta.icon, valeur: valeur === true ? "Oui" : cle === "screen_size" && /^[\d.,\s]+$/.test(valeur) ? `${valeur}"` : String(valeur), ordre: meta.order ?? 999 });
  });
  return liste.sort((a, b) => a.ordre - b.ordre);
}

/** Avec icônes quand l'admin a laissé la mise en avant active, en simple liste sinon. */
export default function Caracteristiques({ liste, icones }) {
  return (
    <dl className="f-specs" data-icones={icones ? "" : undefined} data-testid="visual-specs-section">
      {liste.map((x) => {
        const Icone = iconByName(x.icone) || getIconForSpec(x.cle);
        return <div key={x.cle} data-testid={`spec-${x.cle}`}>{icones && <Icone aria-hidden="true" />}<dt>{x.nom}</dt><dd>{x.valeur}</dd></div>;
      })}
    </dl>
  );
}
