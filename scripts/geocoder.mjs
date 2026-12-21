// Place sur la carte les adresses des cabinets, avec le géocodage public de la Géoplateforme (IGN, Base adresse nationale) :
//   node scripts/geocoder.mjs <ameli/ps.csv> <positions.csv> <communes.json,arrondissements.json> <anciennes.json>
// Les adresses déjà connues du fichier de positions ne sont pas redemandées. Seules les adresses partent, jamais les noms.

import { readFileSync, writeFileSync } from 'node:fs';

import { decouper, lireCsv } from '../src/finess.mjs';
import { departementDe } from '../src/cabinets.mjs';
import { reconnaitreCommune } from '../src/communes.mjs';
import { cleAdresse, lirePositions } from '../src/positions.mjs';

const SERVICE = 'https://data.geopf.fr/geocodage/search/csv';
const LOT = 8000; const ENSEMBLE = 4;
const [source, sortie, communes, anciennes] = process.argv.slice(2);
if (!source || !sortie || !communes || !anciennes) { console.error('usage : node scripts/geocoder.mjs <ps.csv> <positions.csv> <communes.json,arrondissements.json> <anciennes.json>'); process.exit(2); }

const lire = (f) => JSON.parse(readFileSync(f, 'utf8')); const reconnaitre = reconnaitreCommune(communes.split(',').flatMap(lire), lire(anciennes));
const connues = lirePositions(sortie); const vues = new Set();
for await (const l of lireCsv(source)) vues.add(cleAdresse(l, reconnaitre(l.coordonnees_code_postal, l.coordonnees_ville)));

/** Demande un lot d'adresses ; selonCodePostal restreint la recherche au code postal écrit. */
async function demander(cles, selonCodePostal) {
  const formulaire = new FormData();
  formulaire.append('data', new Blob(['voie,code,ville\n' + cles.map((c) => c.split('|').map((x) => `"${x}"`).join(',')).join('\n')]), 'adresses.csv');
  for (const c of ['voie', 'ville']) formulaire.append('columns', c);
  if (selonCodePostal) formulaire.append('postcode', 'code');
  for (const c of ['latitude', 'longitude', 'result_score', 'result_type', 'result_postcode']) formulaire.append('result_columns', c);
  for (let essai = 1; ; essai++) {
    try {
      const r = await fetch(SERVICE, { method: 'POST', body: formulaire, signal: AbortSignal.timeout(300000) });
      if (!r.ok) throw new Error(String(r.status));
      const [tete, ...lignes] = (await r.text()).trim().split(/\r?\n/).map((x) => decouper(x, ','));
      if (lignes.length !== cles.length) throw new Error(`${lignes.length} réponses pour ${cles.length} adresses`);
      return lignes.map((v) => Object.fromEntries(tete.map((t, i) => [t, v[i]])));
    } catch (erreur) {
      if (essai === 5) throw erreur;
      await new Promise((f) => setTimeout(f, 3000 * 2 ** essai));
    }
  }
}

/** Retient les réponses sûres, et rend les adresses qui n'en ont pas eu. */
async function passer(cles, selonCodePostal, seuil) {
  const lots = []; for (let i = 0; i < cles.length; i += LOT) lots.push(cles.slice(i, i + LOT));
  const manquees = []; let faits = 0;
  await Promise.all(Array.from({ length: ENSEMBLE }, async () => {
    for (let lot = lots.shift(); lot; lot = lots.shift()) {
      (await demander(lot, selonCodePostal)).forEach((r, i) => {
        const bonne = r.latitude && r.result_type !== 'municipality' && Number(r.result_score) >= seuil && departementDe(r.result_postcode) === departementDe(lot[i].split('|')[1]);
        if (bonne) connues.set(lot[i], [Number(r.latitude), Number(r.longitude)]); else manquees.push(lot[i]);
      });
      faits += lot.length; console.error(`${faits} / ${cles.length}`);
    }
  }));
  return manquees;
}

const nouvelles = [...vues].filter((c) => !connues.has(c) && !c.startsWith('|')); // sans rue, il n'y a rien à placer
console.error(`${vues.size} adresses, ${nouvelles.length} à placer`);
// Un code postal de Cedex n'existe pas dans la Base adresse nationale : seconde demande par la ville, plus exigeante.
const restantes = await passer(await passer(nouvelles, true, 0.5), false, 0.65);
for (const c of restantes) connues.set(c, null);
writeFileSync(sortie, [...vues].sort().map((c) => { const p = connues.get(c); return p ? `${c};${p[0]};${p[1]}` : `${c};;`; }).join('\n') + '\n');
console.error(`${vues.size - [...vues].filter((c) => !connues.get(c)).length} adresses placées sur ${vues.size}`);
