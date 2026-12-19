// Logos des établissements : src/logos.json dit quelles entités juridiques portent chaque image de site/logos,
// et d'où elle vient : Wikimedia Commons, avec l'auteur et la licence, ou le site officiel de l'établissement.
// Chaque rattachement, par numéro FINESS d'entité, a été vérifié à l'œil. « fond » : couleur derrière un logo clair.

import { readFileSync } from 'node:fs';

export const LOGOS = JSON.parse(readFileSync(new URL('./logos.json', import.meta.url), 'utf8'));
const PAR_ENTITE = new Map(LOGOS.flatMap((l) => l.ej.map((ej) => [ej, l])));
const PAR_NOM = LOGOS.filter((l) => l.motif).map((l) => [new RegExp(`\\b${l.motif}\\b`), l]);

/** Le logo d'un établissement et de quoi le créditer, ou null : par son entité juridique, sinon par son enseigne. */
export function logoDe(e) {
  const l = PAR_ENTITE.get(e.ejFiness) ?? PAR_NOM.find(([motif]) => motif.test(`${e.nom} ${e.nomCourt ?? ''}`))?.[1];
  if (!l) return null;
  const { ej, motif, ...logo } = l;
  return logo;
}
