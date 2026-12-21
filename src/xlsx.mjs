// Lecture de la première feuille d'un classeur Excel, sans dépendance : un .xlsx est une archive zip de fichiers XML.

import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

/** Les fichiers d'une archive zip : nom -> fonction qui rend son texte. */
function archive(octets) {
  const fin = octets.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (fin < 0) throw new Error('archive zip illisible');
  const fichiers = new Map(); let p = octets.readUInt32LE(fin + 16);
  for (let i = octets.readUInt16LE(fin + 10); i > 0; i--) {
    const compression = octets.readUInt16LE(p + 10); const taille = octets.readUInt32LE(p + 20); const nom = octets.readUInt16LE(p + 28);
    const debut = octets.readUInt32LE(p + 42);
    fichiers.set(octets.toString('utf8', p + 46, p + 46 + nom), () => {
      const contenu = debut + 30 + octets.readUInt16LE(debut + 26) + octets.readUInt16LE(debut + 28);
      const brut = octets.subarray(contenu, contenu + taille);
      return (compression === 8 ? inflateRawSync(brut) : brut).toString('utf8');
    });
    p += 46 + nom + octets.readUInt16LE(p + 30) + octets.readUInt16LE(p + 32);
  }
  return fichiers;
}

const clair = (s) => s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (_, c) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[c] ?? String.fromCodePoint(Number(c[1] === 'x' ? '0' + c.slice(1) : c.slice(1)))));
const texte = (xml) => clair([...xml.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => m[1]).join(''));
const rang = (lettres) => [...lettres].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Les lignes de la première feuille, indexées par les titres de la première ligne. colonnes : celles à garder. */
export function* lireXlsx(chemin, colonnes) {
  const fichiers = archive(readFileSync(chemin));
  const partages = [...(fichiers.get('xl/sharedStrings.xml')?.() ?? '').matchAll(/<si>(.*?)<\/si>/gs)].map((m) => texte(m[1]));
  const feuille = fichiers.get('xl/worksheets/sheet1.xml')(); let titres = null;
  for (const [, ligne] of feuille.matchAll(/<row [^>]*>(.*?)<\/row>/gs)) {
    const valeurs = [];
    for (const [, lettres, attributs, contenu] of ligne.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const i = rang(lettres); if (titres && !titres[i]) continue;
      const v = /<v>([^<]*)<\/v>/.exec(contenu ?? '')?.[1];
      valeurs[i] = /t="s"/.test(attributs) ? partages[Number(v)] : /t="inlineStr"/.test(attributs) ? texte(contenu) : clair(v ?? '');
    }
    if (!titres) { titres = valeurs.map((t) => (!colonnes || colonnes.includes(t) ? t : null)); continue; }
    yield Object.fromEntries(titres.flatMap((t, i) => (t ? [[t, valeurs[i] ?? '']] : [])));
  }
}

/** Une date d'Excel (nombre de jours) au format AAAA-MM-JJ. */
export const dateExcel = (n) => (Number(n) > 0 ? new Date(Date.UTC(1899, 11, 30) + Number(n) * 864e5).toISOString().slice(0, 10) : '');
