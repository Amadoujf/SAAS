/** Fonds derrière le verre : huit couleurs par thème (feuilles pliées dessinées par le shader). */
export const FONDS = [
  { id: "marque", nom: "Bleu Y-COM", sombre: ["#050d24", "#0c1b48", "#1b4a9c", "#62a7ea", "#14306f", "#1f62b5", "#7fc0f5", "#081433"], clair: ["#eef5fc", "#c3ddf6", "#93c3f0", "#dcecfb", "#aed2f5", "#cfe3f8", "#ffffff", "#f4f8fc"] },
  { id: "lagune", nom: "Lagune", sombre: ["#02161c", "#04485a", "#0896a6", "#3fe0c5", "#0f7fd0", "#1c49c8", "#38c8e8", "#062c4a"], clair: ["#dcf5f2", "#a4e6df", "#74d8d4", "#c4f5dc", "#9fd8fa", "#a9c4fb", "#b6f0f5", "#dcecfb"] },
  { id: "braise", nom: "Téranga", sombre: ["#1a0610", "#6b1230", "#cf3046", "#f0702c", "#e89a3c", "#d23a74", "#7a2bc4", "#2a0d3e"], clair: ["#fff0e4", "#ffd0b0", "#ffb08c", "#ffe0a0", "#fff0c4", "#ffb8c8", "#e2c0f8", "#fbe4ee"] },
  { id: "graphite", nom: "Graphite", sombre: ["#08090c", "#1d222c", "#465062", "#8f9db3", "#2b3547", "#5d6f8c", "#a9b6c9", "#141922"], clair: ["#eef1f5", "#cfd7e2", "#b2bfd0", "#e6ebf2", "#c2ccda", "#d6deea", "#a9b8cc", "#f2f5f9"] },
  { id: "nuit", nom: "Indigo", sombre: ["#070716", "#1b1650", "#3f33a8", "#8f7cf0", "#2a2372", "#5a4fd0", "#b0a4ff", "#0e0b2c"], clair: ["#efeffc", "#d3d0f7", "#b3acf0", "#e4e2fb", "#c4bff5", "#dad7f9", "#c9dcfb", "#f5f5fd"] },
  { id: "sable", nom: "Sable", sombre: ["#14100a", "#33271a", "#6b5136", "#c39b6a", "#463523", "#8a6a47", "#dcbb8e", "#1f1810"], clair: ["#faf5ee", "#efdfca", "#e2c7a4", "#f5eadb", "#e9d3b6", "#f2e4d1", "#dbe6ee", "#fcf9f4"] },
];
const CLE = "kit-admin-fond";
export const lireFond = () => { try { return FONDS.find((f) => f.id === localStorage.getItem(CLE)) || FONDS[0]; } catch { return FONDS[0]; } };
export const garderFond = (id) => { try { localStorage.setItem(CLE, id); } catch { /* vaut pour la visite */ } };
export const degrade = (f, sombre) => `linear-gradient(135deg, ${f[sombre ? "sombre" : "clair"].slice(1, 7).join(", ")})`;
