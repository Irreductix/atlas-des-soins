// Télécharge les prix des EHPAD publiés par la CNSA sur data.gouv.fr : le dernier fichier annuel et les mois qui le suivent.
//   node scripts/telecharger-ehpad.mjs <dossier>

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const JEU = 'https://www.data.gouv.fr/api/1/datasets/5fc113baffccb502d3fe204e/';
const dossier = process.argv[2] ?? 'sources/ehpad';

const lire = async (adresse) => { const r = await fetch(adresse, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(`${adresse} : ${r.status}`); return r; };

const periodes = new Map();
for (const r of (await (await lire(JEU)).json()).resources) {
  const periode = /ehpad[-_](\d{6}|\d{4})[-_]brute\.csv$/i.exec(r.title)?.[1];
  if (periode && (!periodes.has(periode) || r.last_modified > periodes.get(periode).last_modified)) periodes.set(periode, r);
}
const annee = [...periodes.keys()].filter((p) => p.length === 4).sort().at(-1);
if (!annee) throw new Error('aucun fichier annuel dans le jeu de la CNSA');
mkdirSync(dossier, { recursive: true });
for (const [periode, r] of periodes) {
  if (periode !== annee && !(periode.length === 6 && periode.slice(0, 4) > annee)) continue;
  writeFileSync(join(dossier, `${periode}.csv`), Buffer.from(await (await lire(r.url)).arrayBuffer()));
  console.error(`prix des EHPAD : ${periode}`);
}
