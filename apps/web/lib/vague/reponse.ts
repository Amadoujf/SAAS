import "server-only";
import { NextResponse } from "next/server";

/** Réponses du serveur « Vague » : même forme que le kit (erreurs `{ detail }`, lues par
 *  ses composants), jamais mises en cache (prix et stock changent). */
export const ok = (data: unknown) => NextResponse.json(data, { headers: { "cache-control": "no-store" } });
export const erreur = (status: number, detail: string) => NextResponse.json({ detail }, { status, headers: { "cache-control": "no-store" } });
