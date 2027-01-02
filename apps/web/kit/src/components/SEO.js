import { useEffect } from "react";

/** Titre de la page. À compléter selon votre référencement. */
export default function SEO({ title }) {
  useEffect(() => { document.title = title; }, [title]);
  return null;
}
