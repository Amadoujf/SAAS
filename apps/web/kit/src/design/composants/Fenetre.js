import { useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

/** À la fermeture, le clavier revient là où il était, même sans bouton déclencheur connu de Radix. */
export function useRetourFocus() {
  const avant = useRef(null);
  return {
    onOpenAutoFocus: () => { avant.current = document.activeElement; },
    onCloseAutoFocus: (e) => { e.preventDefault(); avant.current?.focus?.({ preventScroll: true }); },
  };
}

/** Fenêtre : monte du bas sur téléphone, au centre sur grand écran. Radix gère focus, Échap et lecteurs d'écran. */
export function Fenetre({ declencheur, titre, description, large, pied, children, ...reste }) {
  const focus = useRetourFocus();
  return (
    <Dialog.Root {...reste}>
      {declencheur && <Dialog.Trigger asChild>{declencheur}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="y-voile" />
        <Dialog.Content className={large ? "y-fenetre y-fenetre--large" : "y-fenetre"} {...(description ? {} : { "aria-describedby": undefined })} {...focus}>
          <Dialog.Title className="titre-3 pr-12">{titre}</Dialog.Title>
          {description && <Dialog.Description className="mt-2 text-texte-doux">{description}</Dialog.Description>}
          <div className="mt-5">{children}</div>
          {pied && <div className="y-fenetre-pied">{pied}</div>}
          <Dialog.Close className="y-focus absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-commande" aria-label="Fermer"><X className="h-5 w-5" aria-hidden="true" /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export const FermerFenetre = Dialog.Close;
