"use client";

import dynamic from "next/dynamic";

/** La coque du tableau lit `window` dès son ouverture : rendu dans le navigateur seulement. */
const TableauVague = dynamic(() => import("./TableauVague"), {
  ssr: false,
  loading: () => <div aria-busy="true" style={{ position: "fixed", inset: 0, zIndex: 80, background: "#eef5fc" }} />,
});

export default function TableauClient(props) {
  return <TableauVague {...props} />;
}
