// La page « Feuille à imprimer » : on choisit une commune, on ajuste, on imprime. Rien n'est envoyé ni enregistré.
(function () {
  'use strict';
  const O = window.AtlasOutils; const C = window.AtlasComposer; const { lire, proposer, communesPour, lieuDe, texteCommune, retrouver, composerRubrique } = window.AtlasCommun;
  const $ = (id) => document.getElementById(id);
  const maintenant = new Date(); const JOUR = [maintenant.getFullYear(), String(maintenant.getMonth() + 1).padStart(2, '0'), String(maintenant.getDate()).padStart(2, '0')].join('-');
  const PAGE = 1178; // hauteur utile d'une page A4 dans la feuille d'essai, large de 907 px

  let france = null; let lieu = null; let cles = C.BASE.slice(); let composees = []; let demande = 0; let logo = null;
  const otees = new Set();
  const presentation = $('apercu').innerHTML; const titrePage = document.title;

  const contenu = (nombres, modifiable) => C.feuille({ lieu, liste: composees.map((r, i) => C.montrer(r, otees, nombres[i])), mot: $('mot').value.trim(), jour: JOUR, france, adresse: C.module(lieu, cles), modifiable, sobre: $('sobre').checked, logo: logo && (modifiable ? logo : { ...logo, src: '' }) }); // l'essai n'a besoin que des dimensions du logo

  /** La hauteur qu'aurait la feuille une fois imprimée, en pages. */
  function pages(nombres) {
    const essai = document.createElement('div'); essai.className = 'feuille mesure' + ($('sobre').checked ? ' sobre' : ''); essai.innerHTML = contenu(nombres, false);
    document.body.append(essai); const n = essai.offsetHeight / PAGE; essai.remove(); return n;
  }

  const permettre = (oui) => { for (const id of ['imprimer', 'copier-lien', 'copier-module']) $(id).disabled = !oui; };

  function dessiner() {
    if (!lieu || !composees.length) return;
    const remplir = (limite) => C.repartir(composees, otees, (x) => pages(x) <= limite);
    let nombres = remplir($('une-page').checked ? 1 : Infinity); const n = Math.ceil(pages(nombres)); if ($('une-page').checked && n > 1) nombres = remplir(n);
    $('apercu').innerHTML = contenu(nombres, true);
    $('etat').textContent = n === 1 ? 'Tient sur une page A4.' : 'Prend ' + n + ' pages A4.' + ($('une-page').checked ? ' Décochez des rubriques pour tenir sur une seule.' : '');
    $('remettre').hidden = !otees.size;
    $('code-module').value = '<iframe src="' + C.module(lieu, cles) + '" title="Se soigner ' + O.echapper(C.a(lieu.nom)) + '" width="100%" height="640" style="border:0" loading="lazy"></iframe>';
  }

  async function ecrire() {
    const tour = ++demande; permettre(false);
    if (!lieu) return;
    if (!cles.length) { $('etat').textContent = 'Cochez au moins une rubrique.'; return; }
    history.replaceState(null, '', C.ecrireAdresse(lieu, cles)); document.title = 'Se soigner ' + C.a(lieu.nom) + ' | L\'atlas des soins';
    $('etat').textContent = 'Écriture de la feuille…';
    let r;
    try { r = await Promise.all(C.RUBRIQUES.filter((x) => cles.includes(x.cle)).map((x) => composerRubrique(x, lieu, france))); } catch (erreur) { if (tour === demande) vider('Les données n\'ont pas pu être chargées. Vérifiez votre connexion, puis recommencez.'); return; }
    await document.fonts.ready; if (tour !== demande) return;
    composees = r; dessiner(); permettre(true);
  }

  function vider(message) {
    composees = []; $('apercu').innerHTML = presentation; $('code-module').value = ''; $('remettre').hidden = true; $('etat').textContent = message; permettre(false);
  }

  function choisirLieu(l) { if (!lieu || l.nom !== lieu.nom || l.code !== lieu.code) otees.clear(); lieu = l; $('lieu').value = l.nom; return ecrire(); }

  async function copier(texte, bouton) {
    if (bouton.dataset.nom === undefined) bouton.dataset.nom = bouton.textContent; let dit = 'Copié';
    try { await navigator.clipboard.writeText(texte); } catch (erreur) { dit = 'Copie refusée par le navigateur'; }
    bouton.textContent = dit; setTimeout(() => { bouton.textContent = bouton.dataset.nom; }, 2500);
  }

  /** La feuille d'une adresse partagée, ou la présentation s'il n'y a pas de commune. */
  async function reprendre() {
    const voulue = C.lireAdresse(location.hash); const l = voulue && await retrouver(voulue.code, voulue.nom);
    if (!l) { demande++; lieu = null; $('lieu').value = ''; document.title = titrePage; vider(voulue ? 'Commune introuvable. Écrivez son nom.' : ''); return; }
    cles = voulue.cles; cocher(); choisirLieu(l);
  }

  const cocher = () => { for (const c of document.querySelectorAll('#rubriques input')) c.checked = cles.includes(c.value); };

  $('rubriques').innerHTML = C.RUBRIQUES.map((r) => '<label><input type="checkbox" value="' + r.cle + '">' + r.nom + '</label>').join(''); cocher();
  $('rubriques').addEventListener('change', () => { cles = [...document.querySelectorAll('#rubriques input:checked')].map((c) => c.value); ecrire(); });
  $('une-page').addEventListener('change', dessiner);
  $('sobre').addEventListener('change', () => { $('apercu').classList.toggle('sobre', $('sobre').checked); dessiner(); });
  $('choisir-logo').addEventListener('click', () => $('logo').click());
  $('logo').addEventListener('change', async () => {
    const fichier = $('logo').files[0]; $('logo').value = ''; if (!fichier) return;
    try { logo = await window.AtlasLogo.preparer(fichier); $('etat-logo').textContent = lieu ? 'Logo posé sur la feuille.' : 'Logo prêt. Choisissez la commune.'; } catch (erreur) { $('etat-logo').textContent = erreur.message; return; }
    $('choisir-logo').textContent = 'Changer le logo'; $('retirer-logo').hidden = false; dessiner();
  });
  $('retirer-logo').addEventListener('click', () => { logo = null; $('choisir-logo').textContent = 'Choisir une image'; $('retirer-logo').hidden = true; $('etat-logo').textContent = 'Logo retiré.'; dessiner(); $('choisir-logo').focus(); });
  let attente = null; $('mot').addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(dessiner, 250); });
  $('apercu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-oter]'); if (!b) return;
    const rang = [...$('apercu').querySelectorAll('.oter')].indexOf(b); otees.add(b.dataset.oter); dessiner();
    const suite = $('apercu').querySelectorAll('.oter'); if (suite.length) suite[Math.min(rang, suite.length - 1)].focus({ preventScroll: true });
  });
  $('remettre').addEventListener('click', () => { otees.clear(); dessiner(); $('copier-lien').focus(); });
  $('imprimer').addEventListener('click', () => window.print());
  $('copier-lien').addEventListener('click', (e) => copier(location.href, e.currentTarget));
  $('copier-module').addEventListener('click', (e) => copier($('code-module').value, e.currentTarget));
  proposer($('lieu'), $('lieux'), async (saisie) => (lieu && saisie === lieu.nom ? null : (await communesPour(saisie, 8)).map((c) => ({ html: texteCommune(c), choisir: () => choisirLieu(lieuDe(c, /^\d{5}$/.test(saisie.trim()) ? saisie.trim() : '')) }))), 'Aucune commune de ce nom.');
  window.addEventListener('hashchange', reprendre);

  lire('donnees/france.json').then((f) => { france = f; return reprendre(); }).catch(() => { $('etat').textContent = 'Les données de l\'atlas n\'ont pas pu être chargées.'; });
})();
