"use client";

import dynamic from "next/dynamic";

/**
 * Chargement du site « Vague » dans le navigateur uniquement : le kit lit `window`,
 * `localStorage` et WebGL dès son ouverture. Pendant le chargement, un fond aux couleurs
 * du modèle (aucun saut de mise en page, aucun contenu inventé).
 */
const VagueSite = dynamic(() => import("./VagueSite"), {
  ssr: false,
  loading: () => <div aria-busy="true" style={{ minHeight: "100vh", background: "#F7F2EA" }} />,
});

export default function VagueClient(props) {
  return <VagueSite {...props} />;
}
