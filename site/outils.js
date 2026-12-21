// Fonctions de mise en forme de l'atlas, sans accès à la page : testées à part.
(function (global) {
  'use strict';

  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const SIGLES = new RegExp('(?<![\\wÀ-ÿ])(' + ('Chr|Chu|Chru|Ghu|Ch|Chs|Chi|Chic|Chp|Chiva|Ehpad|Ehpa|Ssr|Smr|Had|Cmp|Cmpp|Cmpea|Cattp|Cattg|Lbm|Ght|Gcs|Gie|Sa|Sas|Sasu|Udm|Amp|Dpn|Ime|Iem|Itep|Ditep|Esat|Mas|Fam|Eam|Eanm|Ssiad|Usld|Irm|Hdj|Hj|Aphp|Aphm|Hcl|Ccas|Cias|Csapa|Caarud|Cegidd|Selas|Selarl|Sel|Sarl|Eurl|Snc|Scm|'
    + 'Msp|Cds|Cms|Cpts|Saad|Saadf|Saa|Sad|Spasad|Savs|Samsah|Sessad|Camsp|Pmi|Cpmi|Mecs|Lhss|Act|Chrs|Cada|Fjt|Lva|Aemo|Uemo|Epsm|Emsp|Clic|Marpa|Mapa|Admr|Udaf|Apei|Adapei|Apajh|Apf|Cpam|Msa|Mgen|Btp|Sncf|Efs|Mdph|Cpef|Cpp|Iaf') + ')(?![\\wÀ-ÿ])', 'g');
  const PETITS = / (De|Du|Des|La|Le|Les|Et|En|Sur|Aux|Au|Pour|Par|Sous|À|A)(?= )/g;
  const LIES = /-(De|Du|Des|La|Le|Les|Et|En|Sur|Aux|Au|Sous|À)(?=-)/g;
  const CHIFFRES_ROMAINS = / (Ii|Iii|Iv|Vii|Viii|Ix|Xi|Xii|Xiii|Xiv|Xvi|Xxiii)(?![\wÀ-ÿ])/g;

  function echapper(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  /** Le répertoire écrit les noms en capitales : on les rend lisibles sans toucher aux sigles. Un texte déjà en minuscules reste tel quel. */
  function titre(s) {
    const propre = String(s || '').replace(/\s+/g, ' ').trim(); const capitales = (propre.match(/[A-ZÀ-Þ]/g) || []).length;
    if (capitales && capitales * 2 <= (propre.match(/[A-Za-zÀ-ÿ]/g) || []).length) return propre;
    return propre.toLowerCase()
      .replace(/(^|[\s'\-(/])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase())
      .replace(SIGLES, (m) => m.toUpperCase())
      .replace(PETITS, (m) => m.toLowerCase())
      .replace(LIES, (m) => m.toLowerCase())
      .replace(CHIFFRES_ROMAINS, (m) => m.toUpperCase())
      .replace(/(?<![\wÀ-ÿ])(?:[A-Za-z]\.){2,}/g, (m) => m.toUpperCase())
      .replace(/\bAp-Hp\b/g, 'AP-HP')
      .replace(/ (D|L)'/g, (m) => m.toLowerCase());
  }

  /** Le nom de la commune, sans la mention postale « Cedex ». */
  function commune(s) {
    return titre(s).replace(/ Cedex.*$/i, '');
  }

  function telephone(t) {
    return t && /^\d{10}$/.test(t) ? t.replace(/(\d\d)(?=\d)/g, '$1 ') : t || '';
  }

  function finess(f) {
    return f && f.length === 9 ? f.slice(0, 2) + ' ' + f.slice(2, 5) + ' ' + f.slice(5, 8) + ' ' + f.slice(8) : f || '';
  }

  // Le répertoire écrit 1900-01-01 quand il ne connaît pas une date, et contient quelques années mal saisies (0202, 0026) :
  // une année antérieure à 1901 n'est pas une date connue.
  const connue = (iso) => /^\d{4}/.test(iso || '') && iso.slice(0, 4) > '1900';

  function date(iso) {
    const m = connue(iso) && /^(\d{4})-(\d\d)-(\d\d)/.exec(iso);
    return m ?(m[3] === '01' ? '1er' : String(Number(m[3]))) + ' ' + MOIS[Number(m[2]) - 1] + ' ' + m[1] : '';
  }

  function nombre(n) {
    return n == null ? '' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function note(n) {
    return n == null ? '' : n.toFixed(1).replace('.', ',');
  }

  /** Période d'une autorisation, et si son échéance est passée à la date donnée (AAAA-MM-JJ). */
  function periode(debut, fin, aujourdhui) {
    const de = connue(debut) ? debut.slice(0, 4) : ''; const a = connue(fin) ? fin.slice(0, 4) : '';
    return { texte: a ? (de ? de + ' à ' + a : "jusqu'en " + a) : de ? 'depuis ' + de : '', depassee: Boolean(fin) && fin < aujourdhui };
  }

  function forme(f) {
    return f.replace('Hospitalisation complète (24 heures consécutives ou plus)', 'hospitalisation complète').replace('Hospitalisation à temps complet', 'hospitalisation complète')
      .replace('Hospitalisation à temps partiel de jour ou de nuit', 'hospitalisation de jour ou de nuit').replace('Hospitalisation ambulatoire', 'ambulatoire').replace('Chirurgie ambulatoire', 'ambulatoire').replace(/^Hospitalisation/, 'hospitalisation');
  }

  /**
   * Écarte des plaques qui se recouvrent, dans la direction où se trouvent leurs départements, chacune restant
   * au plus près de sa place. x et y : centre ; l et h : taille.
   * @returns {{ x: number, y: number }[]} les nouveaux centres, dans le même ordre
   */
  function ecarter(plaques, marge) {
    const p = plaques.map((b) => ({ x: b.x, y: b.y }));
    const TOURS = 600; const RAPPEL = 300; // le rappel vers la place d'origine s'arrête à mi-chemin, pour finir sans recouvrement
    for (let tour = 0; tour < TOURS; tour++) {
      let bouge = false;
      if (tour < RAPPEL) p.forEach((c, i) => { c.x += (plaques[i].x - c.x) * 0.04; c.y += (plaques[i].y - c.y) * 0.04; });
      for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
        const dx = p[j].x - p[i].x; const dy = p[j].y - p[i].y;
        const enX = (plaques[i].l + plaques[j].l) / 2 + marge - Math.abs(dx); const enY = (plaques[i].h + plaques[j].h) / 2 + marge - Math.abs(dy);
        if (enX <= 0.01 || enY <= 0.01) continue;
        bouge = true;
        let ux = dx + plaques[j].x - plaques[i].x; let uy = dy + plaques[j].y - plaques[i].y;
        const longueur = Math.hypot(ux, uy); if (longueur < 0.01) { ux = 1; uy = 0; } else { ux /= longueur; uy /= longueur; }
        const pas = Math.min(ux * dx >= 0 && ux ? enX / Math.abs(ux) : Infinity, uy * dy >= 0 && uy ? enY / Math.abs(uy) : Infinity, 12) / 2;
        p[i].x -= ux * pas; p[i].y -= uy * pas; p[j].x += ux * pas; p[j].y += uy * pas;
      }
      if (!bouge && tour >= RAPPEL) break;
    }
    return p;
  }

  /** Écart d'une note à la moyenne nationale, en clair. */
  function ecart(valeur, france) {
    if (valeur == null || france == null) return null;
    const e = valeur - france;
    if (Math.abs(e) < 1) return { sens: 'egal', texte: 'Dans la moyenne nationale' };
    return { sens: e > 0 ? 'plus' : 'moins', texte: note(Math.abs(e)) + (Math.abs(e) >= 2 ? ' points ' : ' point ') + (e > 0 ? 'au-dessus' : 'en dessous') + ' de la moyenne nationale' };
  }

  /** Texte ramené à des minuscules sans accents, pour la recherche. */
  function simple(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  /** Distance en kilomètres entre deux points donnés en degrés. */
  function km(la1, lo1, la2, lo2) {
    const r = Math.PI / 180;
    const x = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  }

  /** Les départements dont l'emprise [sud, ouest, nord, est] touche la vue. */
  function departementsVisibles(departements, vue) {
    return departements.filter((d) => d.boite && d.boite[0] <= vue[2] && d.boite[2] >= vue[0] && d.boite[1] <= vue[3] && d.boite[3] >= vue[1]);
  }

  /**
   * Cherche dans une liste de fiches { nom, commune, cle, cleNom, rang } : tous les mots doivent être présents,
   * ceux dont le nom ou la commune les porte passent d'abord, puis l'ordre des familles.
   */
  function chercher(fiches, saisie, maximum) {
    const mots = simple(saisie).split(/[\s'-]+/).filter(Boolean);
    if (!mots.length) return [];
    const trouves = []; const premier = (f) => (f.cleNom.startsWith(mots[0]) ? 0 : 1);
    for (const f of fiches) {
      if (!mots.every((m) => f.cle.includes(m))) continue;
      trouves.push({ f, poids: mots.filter((m) => f.cleNom.includes(m)).length });
    }
    return trouves.sort((a, b) => b.poids - a.poids || a.f.rang - b.f.rang || premier(a.f) - premier(b.f)).slice(0, maximum || 8).map((x) => x.f);
  }

  // ---- Recherche dans toute la France, par morceaux ----

  // Mots trop courants pour désigner un morceau de l'index : « pharmacie du port » se cherche à « po ».
  const COURANTS = new Set(('saint sainte saints saintes st ste de du des la le les et en sur aux au pour par sous lez les pharmacie pharmacies ehpad residence residences centre centres hospitalier hopital clinique maison '
    + 'sa sas sarl selarl selas snc scp antenne secteur site unite pole adultes adulte enfants enfant handicapes personnes agees equipe social'
    + ' service services foyer laboratoire labo laboratoires sante medical medicale soins aide domicile accueil social sociale autonomie association cabinet grande nouvelle mas ime esat sessad ssiad savs samsah sad saad spasad ctre cmp').split(' '));

  /** Les mots d'un texte, sans accents ni ponctuation. */
  function mots(s) {
    return simple(s).replace(/œ/g, 'oe').split(/[^a-z0-9]+/).filter(Boolean);
  }

  /** Les morceaux d'index, de deux lettres, où ranger ou chercher un texte. */
  function morceaux(s) {
    const tous = mots(s).filter((m) => m.length >= 2); const rares = tous.filter((m) => !COURANTS.has(m));
    return [...new Set((rares.length ? rares : tous).map((m) => m.slice(0, 2)))];
  }

  /** Communes [nom, codes postaux, latitude, longitude, département] qui répondent à une saisie, les plus peuplées d'abord. */
  function chercherCommunes(communes, saisie, maximum) {
    const demandes = mots(saisie).map((m) => (m === 'st' ? 'saint' : m === 'ste' ? 'sainte' : m)); if (!demandes.length) return [];
    const entier = demandes.join(' '); const trouvees = [];
    communes.forEach((c, i) => {
      const noms = mots(c[0]); const codes = c[1].split(' ');
      if (!demandes.every((d) => (/^\d/.test(d) ? codes.some((x) => x.startsWith(d)) : noms.some((n) => n.startsWith(d))) || noms.some((n) => n.startsWith(d)))) return;
      const nom = noms.join(' '); trouvees.push({ c, i, poids: nom === entier ? 0 : nom.startsWith(entier) ? 1 : 2 });
    });
    return trouvees.sort((a, b) => a.poids - b.poids || a.i - b.i).slice(0, maximum || 8).map((x) => x.c);
  }

  // ---- Autour d'un point ----

  /** Distance en kilomètres d'un point à une emprise [sud, ouest, nord, est] ; zéro s'il est dedans. */
  function kmEmprise(latitude, longitude, b) {
    return km(latitude, longitude, Math.min(b[2], Math.max(b[0], latitude)), Math.min(b[3], Math.max(b[1], longitude)));
  }

  const PORTEE = 150; // au-delà, un établissement n'est plus « près de chez soi »

  const MAL_SITUE = 3; // km ajoutés à une adresse que l'on n'a pas su placer : celles dont on est sûr passent avant

  /**
   * Les établissements les plus proches d'un point qui répondent à un besoin. Les départements se chargent de proche en
   * proche, jusqu'à être sûr qu'aucun de ceux qui restent ne peut en contenir un plus près.
   * @param {object} o departements, charger(code), point, besoin, nombre ; rayon : tous ceux de ce rayon, au lieu d'un nombre ;
   *   garder(e) écarte ceux qui ne conviennent pas
   * @returns {Promise<{ e: object, km: number }[]>}
   */
  async function autour({ departements, charger, point, besoin, nombre, rayon, garder }) {
    const portee = rayon || PORTEE; const trouves = [];
    const ordre = departements.filter((d) => d.boite).map((d) => ({ code: d.code, km: kmEmprise(point.latitude, point.longitude, d.boite) })).filter((d) => d.km <= portee).sort((a, b) => a.km - b.km);
    while (ordre.length) {
      if (!rayon && trouves.filter((x) => x.km <= ordre[0].km).length >= nombre) break;
      const lot = ordre.splice(0, Math.max(2, ordre.filter((d) => d.km === 0).length));
      for (const { etablissements } of await Promise.all(lot.map((d) => charger(d.code)))) {
        for (const e of etablissements) {
          if (e.latitude === null || !e.besoins.includes(besoin) || (garder && !garder(e))) continue;
          const k = km(point.latitude, point.longitude, e.latitude, e.longitude) + (e.approche ? MAL_SITUE : 0); if (k <= portee) trouves.push({ e, km: k });
        }
      }
    }
    trouves.sort((a, b) => a.km - b.km);
    return rayon ? trouves : trouves.slice(0, nombre);
  }

  function distance(k) {
    return k < 1 ? 'moins de 1 km' : k < 10 ? k.toFixed(1).replace('.', ',') + ' km' : Math.round(k) + ' km';
  }

  function euros(n) {
    return n == null ? '' : n.toFixed(2).replace('.', ',') + ' €';
  }

  /** L'adresse qui ouvre l'itinéraire dans l'application de cartes de l'appareil, ou sur OpenStreetMap. */
  function itineraire(latitude, longitude, appareil) {
    const lieu = latitude + ',' + longitude;
    if (/Android/i.test(appareil || '')) return 'geo:' + lieu + '?q=' + lieu;
    if (/iPhone|iPad|iPod|Macintosh/i.test(appareil || '')) return 'https://maps.apple.com/?daddr=' + lieu;
    return 'https://www.openstreetmap.org/directions?to=' + encodeURIComponent(lieu);
  }

  /** Un établissement tel que la page le manipule, à partir d'une ligne du fichier de son département. */
  function depuisLigne(c, l, code) {
    return { finess: l[c.finess], nom: l[c.nom], famille: l[c.famille], categorie: l[c.categorieLibelle], secteur: l[c.secteur], adresse: l[c.adresse], codePostal: l[c.codePostal], commune: l[c.commune],
      latitude: l[c.latitude], longitude: l[c.longitude], telephone: l[c.telephone], ej: l[c.ej], ejStatut: l[c.ejStatut], ght: l[c.ght], ghtRole: l[c.ghtRole],
      soins: l[c.soins] ? l[c.soins].split(' ') : [], besoins: l[c.besoins] ? l[c.besoins].split(' ') : [], prix: l[c.prix] || null, prixAide: l[c.prixAide] === 1, classe: l[c.classe] || '', acces: l[c.acces] || 0, detail: l[c.detail] > 0, page: l[c.detail] === 2, departement: code };
  }

  /** Les cabinets d'un métier dans un département : une entrée par adresse, avec ceux qui y exercent. */
  function cabinets(lignes, metier, code) {
    return lignes.map((l) => ({ latitude: l[0], longitude: l[1], adresse: l[2], codePostal: l[3], commune: l[4], officielle: l[7] || '', approche: l[5] === 1, personnes: l[6].map((p) => ({ nom: p[0], telephone: p[1], secteur: p[2] })), besoins: [metier], departement: code }));
  }

  /** Les mêmes cabinets, réduits à ceux qui ne pratiquent pas de dépassement. */
  function sansDepassement(lieux) {
    return lieux.map((x) => Object.assign({}, x, { personnes: x.personnes.filter((p) => p.secteur === 1) })).filter((x) => x.personnes.length);
  }

  global.AtlasOutils = { echapper, titre, commune, telephone, finess, date, nombre, note, periode, forme, ecart, simple, km, departementsVisibles, chercher, ecarter, mots, morceaux, chercherCommunes, kmEmprise, autour, PORTEE, distance, euros, itineraire, depuisLigne, cabinets, sansDepassement };
})(typeof window !== 'undefined' ? window : globalThis);
