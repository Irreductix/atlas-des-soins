// Le logo de la mairie sur la feuille : l'image est lue et rognée dans la page, elle n'est ni envoyée ni gardée.
(function (global) {
  'use strict';
  const COTE = 700; const POIDS = 10e6; const BLANC = 240;

  /** Le cadre utile d'une image, sans ses marges transparentes ou blanches. clair : un logo blanc sur fond transparent, à poser sur du noir. */
  function cadre(pixels, l, h) {
    const alpha = (i) => pixels[i + 3] > 16; const colore = (i) => alpha(i) && Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < BLANC;
    const coins = [0, l - 1, (h - 1) * l, h * l - 1].map((n) => n * 4); const transparent = coins.some((i) => !alpha(i));
    if (!transparent && coins.some(colore)) return { x: 0, y: 0, l, h, clair: false };
    const vu = transparent ? alpha : colore; let g = l; let d = -1; let t = h; let b = -1; let vus = 0; let colores = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < l; x++, i += 4) { if (!vu(i)) continue; vus++; if (colore(i)) colores++; if (x < g) g = x; if (x > d) d = x; if (y < t) t = y; b = y; }
    return vus ? { x: g, y: t, l: d - g + 1, h: b - t + 1, clair: transparent && colores < vus * .1 } : null;
  }

  const lireFichier = (fichier) => new Promise((oui, non) => { const f = new FileReader(); f.onload = () => oui(f.result); f.onerror = non; f.readAsDataURL(fichier); });
  const ouvrir = (src) => new Promise((oui, non) => { const i = new Image(); i.onload = () => oui(i); i.onerror = non; i.src = src; });
  const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return c; };

  /** @returns {Promise<{src: string, ratio: number, clair: boolean}>} ou une erreur dont le message se lit tel quel */
  async function preparer(fichier) {
    if (fichier.size > POIDS) throw new Error('Cette image pèse plus de 10 Mo. Prenez-en une plus légère.');
    let image; try { image = await ouvrir(await lireFichier(fichier)); } catch (erreur) { throw new Error('Ce fichier ne s\'ouvre pas comme une image. Essayez un PNG, un JPEG ou un SVG.'); }
    const large = image.naturalWidth || COTE; const haut = image.naturalHeight || COTE; const vecteur = /svg/.test(fichier.type); const echelle = vecteur ? COTE / Math.max(large, haut) : Math.min(1, 2 * COTE / Math.max(large, haut));
    const l = Math.max(1, Math.round(large * echelle)); const h = Math.max(1, Math.round(haut * echelle)); const c = toile(l, h); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, l, h);
    const r = cadre(x.getImageData(0, 0, l, h).data, l, h); if (!r) throw new Error('Cette image est vide ou toute blanche.');
    const e = Math.min(1, COTE / Math.max(r.l, r.h)); const fin = toile(Math.max(1, Math.round(r.l * e)), Math.max(1, Math.round(r.h * e))); const y = fin.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, r.x, r.y, r.l, r.h, 0, 0, fin.width, fin.height);
    return { src: fin.toDataURL('image/png'), ratio: r.l / r.h, clair: r.clair };
  }

  global.AtlasLogo = { cadre, preparer };
})(typeof window !== 'undefined' ? window : globalThis);
