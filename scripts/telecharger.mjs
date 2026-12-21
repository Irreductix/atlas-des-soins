// Télécharge les sources publiques ajoutées à FINESS et à la base de la HAS :
//   node scripts/telecharger.mjs <dossier>
// Écrit ameli/ps.csv et ameli/cds.csv (annuaire santé de l'Assurance maladie), essms.xlsx
// (évaluations du social et du médico-social, HAS), acceslibre.csv (accessibilité des lieux ouverts au public),
// maternites.csv (maternités de France année par année, DREES).

import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const JEUX = 'https://www.data.gouv.fr/api/1/datasets/';
const HAS = 'https://minio.data.has-sante.fr/synae/data/prod/open_data/';
const DREES = 'https://data.drees.solidarites-sante.gouv.fr/api/explore/v2.1/catalog/datasets/';
const dossier = process.argv[2] ?? 'sources';

const lire = async (adresse) => { const r = await fetch(adresse); if (!r.ok) throw new Error(`${adresse} : ${r.status}`); return r; };

/** La ressource la plus récente d'un jeu de data.gouv.fr dont l'adresse répond au motif. */
async function ressource(jeu, motif) {
  const trouvees = (await (await lire(JEUX + jeu + '/')).json()).resources.filter((r) => motif.test(r.url)).sort((a, b) => b.last_modified.localeCompare(a.last_modified));
  if (!trouvees.length) throw new Error(`aucune ressource ${motif} dans ${jeu}`);
  return trouvees[0].url;
}

async function ecrire(adresse, ...chemin) {
  await pipeline(Readable.fromWeb((await lire(await adresse)).body), createWriteStream(join(dossier, ...chemin)));
  console.error(chemin.join('/'));
}

mkdirSync(join(dossier, 'ameli'), { recursive: true });
await Promise.all([
  ecrire(ressource('annuaire-sante-ameli', /\/liste-ps-[\d-]+\.csv$/), 'ameli', 'ps.csv'),
  ecrire(ressource('annuaire-sante-ameli', /\/liste-cds-[\d-]+\.csv$/), 'ameli', 'cds.csv'),
  ecrire(HAS + 'open_data_par_essms.xlsx', 'essms.xlsx'),
  ecrire(ressource('accessibilite-des-etablissements-recevant-du-public-erp-pour-les-personnes-en-situation-de-handicap', /\/acceslibre\.csv$/), 'acceslibre.csv'),
  ecrire(DREES + 'fichier_maternites_112021/exports/csv?delimiter=%3B', 'maternites.csv'),
]);
