// Retire un professionnel de l'atlas, à sa demande. Seule une empreinte est gardée dans src/retraits.json, pas son nom :
//   node scripts/retirer.mjs "NOM" "Prénom" 44000

import { readFileSync, writeFileSync } from 'node:fs';

import { empreinte } from '../src/cabinets.mjs';

const [nom, prenom, codePostal] = process.argv.slice(2);
if (!nom || !prenom || !/^\d{5}$/.test(codePostal ?? '')) { console.error('usage : node scripts/retirer.mjs "NOM" "Prénom" 44000'); process.exit(2); }
const chemin = new URL('../src/retraits.json', import.meta.url);
const retraits = new Set(JSON.parse(readFileSync(chemin, 'utf8'))); retraits.add(empreinte(nom, prenom, codePostal));
writeFileSync(chemin, JSON.stringify([...retraits].sort(), null, 1) + '\n');
console.log(`${retraits.size} retrait(s) ; le professionnel disparaîtra à la prochaine publication.`);
