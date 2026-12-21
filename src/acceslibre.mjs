// Accessibilité des lieux, décrite dans Acceslibre (service public, Licence Ouverte). Cette base n'a pas les numéros FINESS :
// un lieu est rapproché d'un établissement voisin qui porte le même nom, ou de la seule pharmacie ou maison de retraite à cet endroit.

import { lireCsv } from './finess.mjs';

import '../site/outils.js';

const O = globalThis.AtlasOutils;
const SANTE = /pharm|m[ée]dec|m[ée]dic|h[oô]pit|clini|ehpad|retraite|sant[ée]|laborat|dentis|handicap|social|foyer|r[ée]sidence/i;
const FAMILLES = [[/^Pharmacie$/i, [5]], [/Laborat/i, [4]], [/Ehpad|retraite/i, [6]], [/H[oô]pital|Clinique|[ÉE]tablissement de sant[ée]/i, [0, 1, 2]]];
const COURANTS = new Set('les des aux sur sous pour pharmacie ehpad hopital centre clinique laboratoire sante cabinet residence maison hospitalier sarl selarl sas selas medical site antenne service foyer retraite'.split(' '));
const PRES = 200; const COLLE = 40; const SEUL = 80; // mètres

const motsPropres = (nom) => new Set(O.mots(nom).filter((m) => m.length > 2 && !COURANTS.has(m)));
const oui = (v) => v === 'True'; const non = (v) => v === 'False';

/** Ce qu'un lieu d'Acceslibre dit d'utile, ou null s'il ne dit rien de son entrée. marche : 0 entrée sans marche, sinon 1. */
export function accesDeLigne(l) {
  if (!oui(l.entree_plain_pied) && !non(l.entree_plain_pied)) return null;
  const marches = Number(l.entree_marches) || 0; const rampe = /fixe|amovible/i.test(l.entree_marches_rampe); const ascenseur = oui(l.entree_ascenseur);
  const a = { marche: oui(l.entree_plain_pied) || rampe || ascenseur || oui(l.entree_pmr) ? 0 : 1, lignes: [] };
  const dire = (quoi, texte) => { if (texte) a.lignes.push([quoi, texte]); };
  dire('Entrée', oui(l.entree_plain_pied) ? 'de plain-pied' : [marches ? `${marches} marche${marches > 1 ? 's' : ''}` : 'pas de plain-pied', rampe && 'avec une rampe', ascenseur && 'avec un ascenseur', oui(l.entree_pmr) && 'une autre entrée est adaptée'].filter(Boolean).join(', '));
  if (Number(l.entree_largeur_mini) >= 40) dire('Porte', `${Math.round(Number(l.entree_largeur_mini))} cm de large`);
  dire('Stationnement adapté', oui(l.stationnement_pmr) ? 'sur place' : oui(l.stationnement_ext_pmr) ? 'à proximité' : non(l.stationnement_pmr) && non(l.stationnement_ext_pmr) ? 'aucun signalé' : '');
  dire('Chemin jusqu\'à l\'entrée', oui(l.cheminement_ext_plain_pied) ? 'sans marche' : non(l.cheminement_ext_plain_pied) ? 'avec des marches' : '');
  dire('À l\'intérieur', oui(l.accueil_cheminement_plain_pied) ? 'accueil de plain-pied' : oui(l.accueil_cheminement_ascenseur) ? 'accueil par un ascenseur' : non(l.accueil_cheminement_plain_pied) ? 'marches jusqu\'à l\'accueil' : '');
  dire('Toilettes adaptées', oui(l.sanitaires_adaptes) ? 'oui' : non(l.sanitaires_adaptes) ? 'non' : '');
  dire('Malentendants', oui(l.accueil_equipements_malentendants_presence) ? 'équipement à l\'accueil' : '');
  return a;
}

/** @returns {Promise<Map<string, object>>} l'accessibilité par numéro FINESS d'établissement */
export async function lireAcceslibre(chemin, etablissements) {
  const PAS = 200; const cases = new Map(); const cle = (la, lo) => Math.round(la * PAS) + '|' + Math.round(lo * PAS);
  for (const e of etablissements) {
    if (e.latitude === null) continue;
    const k = cle(e.latitude, e.longitude); if (!cases.has(k)) cases.set(k, []);
    cases.get(k).push({ e, mots: motsPropres(`${e.nom} ${e.nomCourt ?? ''}`) });
  }
  const retenus = new Map(); // numéro FINESS -> { acces, score }
  for await (const l of lireCsv(chemin)) {
    if (!SANTE.test(l.activite)) continue;
    const latitude = Number(l.latitude); const longitude = Number(l.longitude); if (!latitude) continue;
    const acces = accesDeLigne(l); if (!acces) continue;
    const voisins = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const x of cases.get(cle(latitude + i / PAS, longitude + j / PAS)) ?? []) {
      const metres = 1000 * O.km(latitude, longitude, x.e.latitude, x.e.longitude); if (metres <= PRES) voisins.push({ ...x, metres });
    }
    if (!voisins.length) continue;
    const familles = FAMILLES.find(([motif]) => motif.test(l.activite))?.[1]; const mots = motsPropres(l.name);
    const memes = familles ? voisins.filter((x) => familles.includes(x.e.famille)).sort((a, b) => a.metres - b.metres) : voisins;
    const garder = (x, score) => { const connu = retenus.get(x.e.finess); if (!connu || connu.score < score) retenus.set(x.e.finess, { acces, score }); };
    for (const x of memes) {
      const communs = [...x.mots].filter((m) => mots.has(m)).length; if (!communs) continue;
      // Hors des familles reconnues, un seul mot commun ne suffit que si le nom n'en a pas d'autre.
      if (familles || communs >= Math.min(2, x.mots.size, mots.size)) garder(x, 1000 * communs - x.metres);
    }
    if (familles && familles.length === 1 && familles[0] !== 4 && memes.length && memes[0].metres < COLLE && (memes.length === 1 || memes[1].metres > SEUL)) garder(memes[0], -memes[0].metres);
  }
  return new Map([...retenus].map(([finess, { acces }]) => [finess, acces]));
}
