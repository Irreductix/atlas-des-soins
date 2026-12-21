// Le module à poser sur le site d'une commune, et ce qu'ouvre le code QR de la feuille.
(function () {
  'use strict';
  const C = window.AtlasComposer; const { lire, retrouver, composerRubrique } = window.AtlasCommun; const { echapper } = window.AtlasOutils;
  const page = document.getElementById('module');
  const dire = (texte) => { page.innerHTML = '<p>' + texte + '</p>'; };

  async function ecrire() {
    const voulue = C.lireAdresse(location.hash); const lieu = voulue && await retrouver(voulue.code, voulue.nom);
    if (!lieu) { dire('Commune introuvable. <a href="feuille.html" target="_blank" rel="noopener">Préparer la liste d\'une commune</a>'); return; }
    const france = await lire('donnees/france.json');
    const liste = await Promise.all(C.RUBRIQUES.filter((r) => voulue.cles.includes(r.cle)).map((r) => composerRubrique(r, lieu, france)));
    document.title = 'Se soigner ' + C.a(lieu.nom) + ' | L\'atlas des soins';
    page.innerHTML = '<h1>Se soigner ' + echapper(C.a(lieu.nom)) + '</h1>' + C.numeros(lieu)
      + C.rubriques(liste.map((r) => C.montrer(r, new Set())), { suite: (cle) => './#autour/' + cle + '/' + lieu.code + '/' + encodeURIComponent(lieu.nom) });
  }

  const lancer = () => ecrire().catch(() => dire('La liste n\'a pas pu être chargée. Réessayez dans un moment.'));
  window.addEventListener('hashchange', lancer); lancer();
})();
