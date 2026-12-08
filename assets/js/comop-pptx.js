// Harry Pilot · STET — génération du COMOP et de son compte rendu en PowerPoint (pptxgenjs),
// charte Harington (couverture marine, contenu sur fond clair, Poppins / Arial, accents rose).
// Utilisable dans le navigateur (window.ComopPptx) et dans Node (module.exports) pour les tests.
(function (racine) {
  'use strict';

  var T = {
    marineFond: '2A3A54', marine: '354866', rose: 'C187A1', roseFonce: '9A5B78', roseClair: 'D9A8BF',
    fond: 'F6F7FA', blanc: 'FFFFFF', bord: 'DAE2EC', texte: '2B343E', texte2: '4A5568', gris: '5E6B7D',
    couvTexte: 'EEF2F7', couvSous: 'B9C8DC', alt: 'F1F4F8',
    vertF: 'DDF1E3', vertT: '1F6B3A', orangeF: 'FFF1CC', orangeT: '7A5600', rougeF: 'F8DEDE', rougeT: '9B2C2C', grisF: 'E6E9EE', bleuF: 'DCEBFA', bleuT: '1F4E85',
    titre: 'Poppins', corps: 'Arial'
  };
  var W = 13.333, X0 = 0.89, LARG = 11.56;

  var MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var NOMBRES = ['Aucune', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze', 'Seize', 'Dix-sept', 'Dix-huit', 'Dix-neuf', 'Vingt'];
  function enLettres(n, masc) { var s = n >= 0 && n <= 20 ? NOMBRES[n] : String(n); if (masc) s = s.replace(/^Une$/, 'Un').replace(/^Aucune$/, 'Aucun'); return s; }
  function minus(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function pl(n, s, p) { return n > 1 ? (p || s + 's') : s; }
  function fd(s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(s); }
  function fdLong(s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return (+p[2] === 1 ? '1er' : String(+p[2])) + ' ' + MOIS_L[+p[1] - 1] + ' ' + p[0]; }
  function nb(n, d) { if (n === null || n === undefined || n === '') return ''; var x = Number(n); if (isNaN(x)) return String(n); return x.toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 1 : d }); }
  function paquets(l, n) { var r = []; for (var i = 0; i < l.length; i += n) r.push(l.slice(i, i + n)); return r.length ? r : [[]]; }
  function listeEt(l) { return l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]; }

  // ---------- Cadre commun ----------
  function nouvelle(PptxGen, IMG, libelle) {
    var pres = new PptxGen();
    pres.layout = 'LAYOUT_WIDE';
    pres.author = 'Harington'; pres.company = 'Harington';
    pres.theme = { headFontFace: T.titre, bodyFontFace: T.corps };
    pres.defineSlideMaster({ title: 'COUVERTURE', background: { color: T.marineFond }, objects: IMG.blanc ? [{ image: { data: IMG.blanc, x: X0, y: 0.67, w: 1.39, h: 0.76, altText: 'Harington' } }] : [] });
    pres.defineSlideMaster({
      title: 'CONTENU', background: { color: T.fond },
      objects: (IMG.carre ? [{ image: { data: IMG.carre, x: 12.0, y: 0.39, w: 0.44, h: 0.44, altText: 'Harington' } }] : []).concat([
        { text: { text: 'Harington.fr', options: { x: X0, y: 6.76, w: 1.2, h: 0.3, fontFace: T.corps, fontSize: 11, bold: true, color: T.marine, margin: 0 } } },
        { text: { text: '·  ' + libelle, options: { x: 1.89, y: 6.76, w: 8, h: 0.3, fontFace: T.corps, fontSize: 11, color: T.gris, margin: 0 } } }
      ]),
      slideNumber: { x: 11.64, y: 6.76, w: 0.8, h: 0.3, fontFace: T.corps, fontSize: 11, color: T.gris, align: 'right' }
    });
    pres.defineSlideMaster({ title: 'FIN', background: { color: T.marineFond }, objects: IMG.blanc ? [{ image: { data: IMG.blanc, x: X0, y: 0.67, w: 1.39, h: 0.76, altText: 'Harington' } }] : [] });
    return pres;
  }
  function couverture(pres, surtitre, l1, l2, sous) {
    var s = pres.addSlide({ masterName: 'COUVERTURE' });
    s.addText(surtitre.toUpperCase(), { x: X0, y: 3.55, w: LARG, h: 0.4, fontFace: T.corps, fontSize: 14, bold: true, charSpacing: 2, color: T.roseClair, margin: 0, isTextBox: true });
    s.addText([{ text: l1, options: { color: T.couvTexte, breakLine: true } }, { text: l2, options: { color: T.roseClair } }], { x: X0, y: 4.0, w: LARG, h: 1.85, fontFace: T.titre, fontSize: 46, margin: 0, valign: 'top', isTextBox: true, fit: 'shrink' });
    if (sous) s.addText(sous, { x: X0, y: 6.05, w: LARG, h: 0.4, fontFace: T.corps, fontSize: 16, color: T.couvSous, margin: 0, isTextBox: true });
  }
  function fin(pres) {
    var s = pres.addSlide({ masterName: 'FIN' });
    s.addText([{ text: 'Merci', options: { color: T.couvTexte, breakLine: true } }, { text: 'pour votre attention.', options: { color: T.roseClair } }], { x: X0, y: 3.3, w: LARG, h: 1.8, fontFace: T.titre, fontSize: 50, margin: 0, isTextBox: true });
    s.addText('FAITES-NOUS PART DE VOS PROJETS', { x: X0, y: 5.2, w: LARG, h: 0.35, fontFace: T.corps, fontSize: 13, bold: true, charSpacing: 2, color: T.roseClair, margin: 0, isTextBox: true });
    s.addText('Harington · 105 rue Jules Guesde, 92300 Levallois-Perret · contact@harington.fr · www.harington.fr', { x: X0, y: 5.65, w: LARG, h: 0.35, fontFace: T.corps, fontSize: 14, color: T.couvSous, margin: 0, isTextBox: true });
  }
  function contenu(pres, surtitre, titre) {
    var s = pres.addSlide({ masterName: 'CONTENU' });
    s.addText(surtitre.toUpperCase(), { x: X0, y: 0.78, w: 10.56, h: 0.32, fontFace: T.corps, fontSize: 12, bold: true, charSpacing: 1.5, color: T.roseFonce, margin: 0, isTextBox: true });
    s.addText(titre, { x: X0, y: 1.12, w: 10.76, h: 0.62, fontFace: T.titre, fontSize: 28, color: T.marine, margin: 0, valign: 'top', isTextBox: true, fit: 'shrink' });
    return s;
  }
  function note(s, t) { if (t) s.addText(t, { x: X0, y: 6.38, w: LARG, h: 0.34, fontFace: T.corps, fontSize: 11, italic: true, color: T.texte2, margin: 0, valign: 'top', isTextBox: true, fit: 'shrink' }); }
  function H(t, o) { return { text: t, options: Object.assign({ bold: true, color: 'F6F7FA', fill: { color: T.marine }, align: 'center', valign: 'middle' }, o || {}) }; }
  function C(t, o) { return { text: t == null || t === '' ? '' : String(t), options: Object.assign({ valign: 'middle', fill: { color: T.blanc } }, o || {}) }; }
  function tableau(s, lignes, o) { s.addTable(lignes, Object.assign({ x: X0, y: 2.0, w: LARG, fontFace: T.corps, fontSize: 9, color: T.texte, border: { type: 'solid', pt: 0.75, color: T.bord }, margin: 0.03, autoPage: false }, o)); }
  function vide(s, msg) { s.addText(msg, { x: X0, y: 3.4, w: LARG, h: 0.6, fontFace: T.corps, fontSize: 16, color: T.gris, align: 'center', isTextBox: true }); }
  function carte(pres, s, x, y, w, h) { s.addShape(pres.shapes.RECTANGLE, { x: x, y: y, w: w, h: h, fill: { color: T.blanc }, line: { color: T.bord, width: 0.75 } }); }
  function pastille(pres, s, x, y, n, couleur) {
    s.addShape(pres.shapes.OVAL, { x: x, y: y, w: 0.72, h: 0.72, fill: { color: couleur || T.marine }, line: { color: couleur || T.marine } });
    s.addText(String(n), { x: x, y: y, w: 0.72, h: 0.72, fontFace: T.titre, fontSize: 22, color: T.blanc, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  }
  var TON = { vert: [T.vertF, T.vertT], orange: [T.orangeF, T.orangeT], rouge: [T.rougeF, T.rougeT], gris: [T.grisF, T.gris], bleu: [T.bleuF, T.bleuT], rose: ['F3E6EC', T.roseFonce] };
  function etatHar(e) { return { 'Validé': 'vert', 'Refusé': 'rouge', 'Annulé': 'orange', 'En cours': 'orange' }[e] || 'gris'; }

  // Fusionne verticalement, dans une même consultation, les cellules identiques des colonnes indiquées
  function fusionner(p, cellules, cols) {
    var lignes = p.map(function (r, k) { return cellules(r, k); });
    cols.forEach(function (ci) {
      var k = 0;
      while (k < p.length) {
        var n = 1;
        while (k + n < p.length && p[k + n].besoin_id === p[k].besoin_id && lignes[k + n][ci] && lignes[k][ci] && lignes[k + n][ci].text === lignes[k][ci].text) n++;
        if (n > 1) { lignes[k][ci].options.rowspan = n; for (var j = 1; j < n; j++) lignes[k + j][ci] = null; }
        k += n;
      }
    });
    return lignes.map(function (l) { return l.filter(function (c) { return c !== null; }); });
  }

  // ================= COMOP =================
  function genererComop(PptxGen, D, IMG) {
    var pres = nouvelle(PptxGen, IMG, 'COMOP STET · ' + fdLong(D.date));
    pres.title = 'COMOP STET ' + fd(D.date);
    var sq = Object.assign({ iq1: 5, iq3: 6, iq4: 1, iq7: 70 }, D.seuils || {});

    couverture(pres, 'Comité opérationnel  ·  ' + fdLong(D.date), 'COMOP STET', 'Gestion CDC STET – Harington', 'Suivi des consultations, KPI contractuels, pilotage des ' + (D.plafond || 213) + ' jours et règle des 3 ans');

    // Ordre du jour
    var ap = (D.actions_prec || []);
    var odj = ["Plan d'action du précédent COMOP", 'État des mouvements depuis le dernier COMOP', 'Zoom sur les KPI applicables', 'Anticipation et gestion des risques et des remplacements à venir'];
    var s2 = contenu(pres, 'Ordre du jour', enLettres(odj.length) + ' points à l’ordre du jour');
    odj.forEach(function (t, i) {
      var x = i % 2 ? 6.82 : X0, y = i < 2 ? 2.3 : 4.15;
      carte(pres, s2, x, y, 5.63, 1.55); pastille(pres, s2, x + 0.35, y + 0.42, i + 1, i === 3 ? T.rose : T.marine);
      s2.addText(t, { x: x + 1.35, y: y + 0.2, w: 3.98, h: 1.15, fontFace: T.titre, fontSize: 17, color: T.marine, valign: 'middle', margin: 0, isTextBox: true });
    });

    // 1. Plan d'action du précédent COMOP
    if (ap.length) paquets(ap, 9).forEach(function (p, i, all) {
      var faites = ap.filter(function (a) { return a.fait; }).length;
      var s = contenu(pres, "Plan d'action du précédent COMOP" + (all.length > 1 ? ' · ' + (i + 1) + ' / ' + all.length : ''), faites === ap.length ? 'Toutes les actions sont réalisées' : enLettres(faites, false) + ' ' + pl(faites, 'action réalisée', 'actions réalisées') + ' sur ' + minus(enLettres(ap.length, false)));
      tableau(s, [[H('Action', { align: 'left' }), H('Porteur'), H('Échéance'), H('Statut')]].concat(p.map(function (a) {
        var t = TON[a.fait ? 'vert' : 'orange'];
        return [C(a.libelle, { fontSize: 12 }), C(a.porteur, { align: 'center' }), C(fd(a.echeance), { align: 'center' }), C(a.fait ? 'Réalisée' : 'En cours', { align: 'center', bold: true, fill: { color: t[0] }, color: t[1] })];
      })), { fontSize: 12, colW: [7.06, 2.0, 1.25, 1.25], rowH: 0.42 });
      note(s, D.depuis ? 'Actions décidées au COMOP du ' + fdLong(D.depuis) + '.' : '');
    });

    // 2. Mouvements CDC — tableau (fusion des cellules par consultation)
    var P = D.propositions || [];
    var valid = P.filter(function (r) { return r.etat_har === 'Validé'; });
    var noteMvt = valid.length ? (valid.length === 1 ? 'Une seule proposition validée : ' : enLettres(valid.length) + ' propositions validées : ') + valid.map(function (r) { return r.candidat + (r.typologie ? ', ' + minus(r.typologie) : '') + (r.debut_mission ? ', démarre le ' + fdLong(r.debut_mission) : ''); }).join(' ; ') + '.' : (P.length ? 'Aucune proposition validée depuis le dernier COMOP.' : '');
    paquets(P, 10).forEach(function (p, i, all) {
      var s = contenu(pres, 'Mouvements CDC' + (all.length > 1 ? ' · ' + (i + 1) + ' / ' + all.length : ''), 'État des mouvements depuis le dernier COMOP');
      if (!p.length) { vide(s, 'Aucun mouvement depuis le dernier COMOP.'); return; }
      var h = ['Num UO', 'UO', 'Réf. Oalia', "Typologie d'UO", 'Séniorité', 'Spécificité', 'Prescripteur', 'Émission', 'Envoi solution', 'Retour prescripteur', 'Go / NoGo', 'Présentation profil', 'Retour après entretien', 'État HAR', 'État STET', 'Début mission'];
      var lignes = [h.map(function (x) { return H(x, { fontSize: 7.5 }); })].concat(fusionner(p, function (r) {
        var t = TON[etatHar(r.etat_har)], ts = TON[r.etat_stet === 'En cours' ? 'orange' : 'gris'];
        return [C(r.num_uo, { align: 'center' }), C(r.candidat, { bold: true, align: 'center' }), C(r.ref, { align: 'center' }), C(r.typologie, { align: 'center' }), C(r.seniorite, { align: 'center' }), C(r.specificite, { align: 'center' }), C(r.prescripteur, { align: 'center' }), C(fd(r.emission), { align: 'center' }),
          C(fd(r.envoi), { align: 'center' }), C(fd(r.retour) || '–', { align: 'center' }), C(r.gonogo || '–', { align: 'center' }), C(fd(r.presentation) || '–', { align: 'center' }), C(fd(r.retour_entretien) || '–', { align: 'center' }),
          C(r.etat_har, { align: 'center', bold: true, fill: { color: t[0] }, color: t[1] }), C(r.etat_stet, { align: 'center', bold: true, fill: { color: ts[0] }, color: ts[1] }), C(fd(r.debut_mission), { align: 'center', bold: true, color: T.vertT })];
      }, [2, 3, 4, 5, 6, 7, 14]));
      tableau(s, lignes, { y: 1.95, fontSize: 7.5, colW: [0.62, 0.78, 0.92, 0.9, 0.7, 0.72, 0.72, 0.72, 0.72, 0.74, 0.68, 0.74, 0.74, 0.68, 0.68, 0.72], rowH: 0.38 });
      if (i === all.length - 1) note(s, noteMvt);
    });

    // 3. Mouvements CDC — graphiques
    var Co = D.consultations || {}, So = D.solutions || {};
    var s4 = contenu(pres, 'Mouvements CDC', (So.total ? enLettres(So.total) + ' ' + pl(So.total, 'proposition envoyée', 'propositions envoyées') + ', ' + minus(enLettres(So.validees || 0)) + ' ' + pl(So.validees || 0, 'validée', 'validées') : 'Aucune proposition envoyée sur la période'));
    function bloc(x, titre, chiffre, legende, labels, valeurs, couleurs) {
      carte(pres, s4, x, 2.15, 5.58, 4.15);
      s4.addText(titre, { x: x + 0.35, y: 2.4, w: 3.38, h: 0.4, fontFace: T.titre, fontSize: 15, color: T.marine, margin: 0, isTextBox: true });
      s4.addText([{ text: String(chiffre), options: { fontFace: T.titre, fontSize: 32, bold: true, breakLine: true } }, { text: legende, options: { fontFace: T.corps, fontSize: 10, color: T.gris } }], { x: x + 3.5, y: 2.33, w: 1.75, h: 0.95, color: T.roseFonce, align: 'right', margin: 0, valign: 'top', isTextBox: true });
      s4.addChart(pres.charts.BAR, [{ name: titre, labels: labels, values: valeurs }], { x: x + 0.25, y: 3.3, w: 5.08, h: 2.85, barDir: 'col', barGapWidthPct: 60, chartColors: couleurs, showValue: true, dataLabelPosition: 'outEnd', dataLabelFontFace: T.corps, dataLabelFontSize: 11, dataLabelFontBold: true, dataLabelColor: T.texte, catAxisLabelFontFace: T.corps, catAxisLabelFontSize: 10, catAxisLabelColor: T.gris, catAxisLineShow: true, catAxisLineColor: T.bord, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, showLegend: false, showTitle: false });
    }
    bloc(X0, 'État des consultations à date', Co.total || 0, pl(Co.total || 0, 'demande de consultation', 'demandes de consultation'), ['Demandes', 'En cours', 'Clôturées'], [Co.total || 0, Co.en_cours || 0, Co.cloture || 0], [T.marine, T.rose, T.gris]);
    bloc(6.87, 'Solutions envoyées à date', So.total || 0, pl(So.total || 0, 'profil proposé', 'profils proposés'), ['Propositions', 'Validées', 'En cours', 'Refusées', 'Annulées'], [So.total || 0, So.validees || 0, So.en_cours || 0, So.refusees || 0, So.annulees || 0], [T.marine, '2E7D4F', T.rose, 'B54A4A', T.gris]);
    if (So.refusees) note(s4, enLettres(So.refusees) + ' ' + pl(So.refusees, 'proposition refusée', 'propositions refusées') + (D.refus_par ? ' : principalement sur ' + D.refus_par + '.' : '.'));

    // 4. KPI IQ1, IQ3, IQ4, IQ5
    function iq(v, k, ok5, force) {
      if (v === null || v === undefined || v === '') return C('N/A', { align: 'center', color: T.gris });
      var t = TON[force && force[k] ? force[k] : (k === 'iq5' ? ok5 !== false : v <= sq[k]) ? 'vert' : 'orange'];
      return C(nb(v, 0), { align: 'center', bold: true, fill: { color: t[0] }, color: t[1] });
    }
    paquets(P, 11).forEach(function (p, i, all) {
      var s = contenu(pres, 'Zoom sur les KPI applicables' + (all.length > 1 ? ' · ' + (i + 1) + ' / ' + all.length : ''), 'Indicateurs IQ1, IQ3, IQ4 et IQ5 par proposition');
      if (!p.length) { vide(s, 'Aucune proposition sur la période.'); return; }
      var lignes = [['Num UO', 'UO', 'Réf. Oalia', "Typologie d'UO", 'Séniorité', 'Spécificité', 'Prescripteur', 'IQ1', 'IQ3', 'IQ4', 'IQ5'].map(function (x) { return H(x); })].concat(fusionner(p, function (r) {
        return [C(r.num_uo, { align: 'center' }), C(r.candidat, { bold: true, align: 'center' }), C(r.ref, { align: 'center' }), C(r.typologie, { align: 'center' }), C(r.seniorite, { align: 'center' }), C(r.specificite, { align: 'center' }), C(r.prescripteur, { align: 'center' }), iq(r.iq1, 'iq1', null, r.couleurs), iq(r.iq3, 'iq3', null, r.couleurs), iq(r.iq4, 'iq4', null, r.couleurs), iq(r.iq5, 'iq5', r.iq5_ok, r.couleurs)];
      }, [2, 3, 4, 5, 6]));
      tableau(s, lignes, { y: 1.95, fontSize: 9, colW: [0.78, 0.95, 1.3, 1.7, 1.15, 1.1, 1.18, 0.85, 0.85, 0.85, 0.85], rowH: 0.36 });
      s.addShape(pres.shapes.RECTANGLE, { x: X0, y: 6.44, w: 0.18, h: 0.18, fill: { color: T.vertF }, line: { color: T.vertT, width: 0.5 } });
      s.addShape(pres.shapes.RECTANGLE, { x: X0 + 1.2, y: 6.44, w: 0.18, h: 0.18, fill: { color: T.orangeF }, line: { color: T.orangeT, width: 0.5 } });
      s.addText([{ text: 'Vert', options: {} }], { x: X0 + 0.27, y: 6.38, w: 0.8, h: 0.3, fontFace: T.corps, fontSize: 10, color: T.texte2, margin: 0, isTextBox: true });
      s.addText('Orange  ·  engagements (jours ouvrés) : IQ1 réponse ≤ ' + sq.iq1 + ' j · IQ3 validation et soutenance ≤ ' + sq.iq3 + ' j · IQ4 Go / NoGo ≤ 24 h · IQ5 démarrage ≤ 1 mois', { x: X0 + 1.47, y: 6.38, w: 10, h: 0.3, fontFace: T.corps, fontSize: 10, color: T.texte2, margin: 0, isTextBox: true });
    });

    // 5. IQ7 taux d'activité
    var I7 = D.iq7 || { mois: [], lignes: [] }, nM = I7.mois.length;
    var pagesI7 = paquets(I7.lignes, 16);
    pagesI7.forEach(function (p, i, all) {
      var s = contenu(pres, "Zoom sur les KPI applicables · IQ7 taux d'activité" + (all.length > 1 ? ' · ' + (i + 1) + ' / ' + all.length : ''), "Taux d'activité de janvier à " + (I7.finLong || '') + (i ? ' (suite)' : ''));
      if (!p.length) { vide(s, 'Aucun jour saisi.'); return; }
      var lignes = [[H('N°'), H('UO'), H('Nom'), H('Prénom'), H('ECM')].concat(I7.mois.map(function (m) { return H(m); })).concat([H('IQ7 fin ' + (I7.fin || ''), { fill: { color: T.roseFonce } })])];
      p.forEach(function (r) {
        var l = [C(r.num, { align: 'center' }), C(r.uo, { align: 'center' }), C(r.nom, { bold: true }), C(r.prenom), C(r.ecm, { color: T.gris })];
        var m = 0;
        while (m < nM) {
          if (r.demarrage && m === 0 && r.demarrage.avant > 0) { l.push(C((r.demarrage.avant > 1 ? 'Démarrage ' : 'Dém. ') + r.demarrage.libelle, { colspan: r.demarrage.avant, align: 'center', italic: true, fill: { color: T.orangeF }, color: T.orangeT })); m = r.demarrage.avant; continue; }
          var j = r.jours[m];
          l.push(C(j == null ? '' : nb(j, 2), { align: 'center', color: j != null && j < 10 ? 'C0392B' : T.texte }));
          m++;
        }
        var okT = r.taux == null || r.taux >= sq.iq7;
        l.push(C(r.taux == null ? '' : r.taux + ' %', { align: 'center', bold: true, fill: { color: okT ? T.vertF : T.rougeF }, color: okT ? T.vertT : T.rougeT }));
        lignes.push(l);
      });
      var colM = Math.min(0.62, (LARG - 0.35 - 0.65 - 1.25 - 1.15 - 1.75 - 0.85) / Math.max(nM, 1));
      tableau(s, lignes, { y: 1.95, fontSize: 8, colW: [0.35, 0.65, 1.25, 1.15, 1.75].concat(I7.mois.map(function () { return colM; })).concat([0.85]), rowH: 0.245 });
      if (i === all.length - 1) note(s, 'Jours travaillés par mois. En rouge : mois à moins de 10 jours. En orange : collaborateurs arrivés en cours d’année. Engagement IQ7 : présence > ' + sq.iq7 + ' %.');
    });

    // 6. Pilotage des 213 jours, par équipe (ECM)
    var J = D.j213 || { equipes: [] }, eqs = J.equipes || [], groupes = [], g = [], n = 0;
    eqs.forEach(function (e) { if (n && n + e.lignes.length > 12) { groupes.push(g); g = []; n = 0; } g.push(e); n += e.lignes.length; });
    if (g.length) groupes.push(g);
    var avecF = D.fermeture > 0;
    groupes.forEach(function (gr) {
      var total = gr.reduce(function (a, e) { return a + e.lignes.length; }, 0);
      var titre = gr.length === 1 ? 'Équipe ' + gr[0].ecm + ' : ' + total + ' ' + pl(total, 'collaborateur') : 'Équipes ' + listeEt(gr.map(function (e) { return e.ecm; }));
      var s = contenu(pres, 'Pilotage des ' + (D.plafond || 213) + ' jours · situation à fin ' + (J.fin || '') + ' · projection ' + (J.reste || ''), titre);
      var lignes = [[H('Responsable ECM'), H('Collaborateur', { align: 'left' }), H('Jours consommés à fin ' + (J.finCourt || J.fin || '')), H('Jours ouvrés prévus ' + (J.reste || '')), H('Objectif (jours)'), H('Jours à poser avant fin décembre', { fill: { color: T.roseFonce } })].concat(avecF ? [H('Avec la fermeture STET (' + nb(D.fermeture) + ' j)', { fill: { color: T.roseFonce } })] : [])];
      gr.forEach(function (e) {
        e.lignes.forEach(function (r, k) {
          var ap = function (v) { return v > 0 ? C(nb(v), { align: 'center', bold: true, color: v >= 10 ? T.rougeT : T.texte }) : C('–', { align: 'center', color: T.gris }); };
          var l = [];
          if (k === 0) l.push(C(e.ecm, { align: 'center', bold: true, color: T.marine, fill: { color: T.alt }, rowspan: e.lignes.length }));
          l.push(C(r.nom, { bold: true }), C(nb(r.consomme), { align: 'center' }), C(nb(r.previsionnel), { align: 'center', color: T.gris }), C(nb(r.regle), { align: 'center' }), ap(r.aposer));
          if (avecF) l.push(ap(r.aposer_fermeture));
          lignes.push(l);
        });
      });
      tableau(s, lignes, { y: 1.95, fontSize: total > 10 ? 11 : 12, colW: avecF ? [1.9, 2.9, 1.5, 1.5, 1.2, 1.28, 1.28] : [2.2, 3.2, 1.65, 1.65, 1.3, 1.56], rowH: total > 10 ? 0.31 : 0.34 });
      var arr = [];
      gr.forEach(function (e) { e.lignes.forEach(function (r) { if (r.prorata) arr.push(r.nom); }); });
      note(s, 'Jours à poser = jours consommés + jours ouvrés prévus – objectif. ' + (arr.length ? 'Arrivés en cours d’année (objectif proratisé) : ' + listeEt(arr) + '.' : ''));
    });

    // 7. Règle des 3 ans
    var R = D.remplacements || [];
    var TONR = { effectue: 'vert', prolongee: 'vert', remplacant_identifie: 'bleu', en_reflexion: 'orange', besoin_ouvert: 'orange', pas_de_remplacement: 'gris', a_lancer: 'rouge', '': 'rouge' };
    paquets(R, 6).forEach(function (p, i, all) {
      var s = contenu(pres, 'Anticipation des sorties · règle des 3 ans' + (all.length > 1 ? ' · ' + (i + 1) + ' / ' + all.length : ''), R.length ? 'Règle des 3 ans : ' + minus(enLettres(R.length, true)) + ' ' + pl(R.length, 'sortie') + (D.horizon ? ' d’ici ' + D.horizon : '') : 'Règle des 3 ans : aucune sortie à anticiper');
      if (!p.length) { vide(s, 'Aucune sortie à anticiper sur les 12 prochains mois.'); return; }
      tableau(s, [[H('Collaborateur', { align: 'left' }), H('ECM', { align: 'left' }), H('Profil'), H("Date d'entrée"), H('Date de sortie'), H('Remplacement', { align: 'left' })]].concat(p.map(function (r) {
        var t = TON[TONR[r.statut] || 'rouge'];
        var detail = [{ text: r.statut_libelle, options: { bold: true, fontSize: 11, color: t[1], breakLine: !!r.detail } }];
        if (r.detail) detail.push({ text: r.detail, options: { fontSize: 9, color: t[1] } });
        return [C(r.nom, { bold: true, color: T.marine }), C(r.ecm, { color: T.texte2 }), C(r.profil, { align: 'center', color: T.texte2 }), C(fd(r.entree), { align: 'center', color: T.texte2 }), C(r.sortie_libelle, { align: 'center', bold: !!r.sortie_modifiee, color: T.texte2 }), { text: detail, options: { valign: 'middle', fill: { color: t[0] } } }];
      })), { y: 2.0, fontSize: 12, colW: [2.1, 1.95, 1.9, 1.15, 1.3, 3.16], rowH: [0.45].concat(p.map(function () { return 0.58; })) });
      if (i === all.length - 1) {
        var c = {}; R.forEach(function (r) { c[r.statut] = (c[r.statut] || 0) + 1; });
        var bouts = [];
        if (c.effectue) bouts.push(minus(enLettres(c.effectue, true)) + ' ' + pl(c.effectue, 'remplacement effectué', 'remplacements effectués'));
        if (c.remplacant_identifie) bouts.push(minus(enLettres(c.remplacant_identifie, true)) + ' ' + pl(c.remplacant_identifie, 'remplaçant identifié', 'remplaçants identifiés'));
        if (c.prolongee) bouts.push(minus(enLettres(c.prolongee, false)) + ' ' + pl(c.prolongee, 'mission prolongée', 'missions prolongées'));
        if (c.en_reflexion) bouts.push(minus(enLettres(c.en_reflexion, true)) + ' en réflexion');
        if (c.besoin_ouvert) bouts.push(minus(enLettres(c.besoin_ouvert, true)) + ' ' + pl(c.besoin_ouvert, 'besoin ouvert', 'besoins ouverts'));
        if (c.pas_de_remplacement) bouts.push(minus(enLettres(c.pas_de_remplacement, true)) + ' non ' + pl(c.pas_de_remplacement, 'envisagé', 'envisagés') + ' par la STET');
        var aTraiter = (c[''] || 0) + (c.a_lancer || 0);
        if (aTraiter) bouts.push(minus(enLettres(aTraiter, true)) + ' à traiter');
        if (bouts.length) note(s, bouts.join(', ').replace(/^./, function (x) { return x.toUpperCase(); }) + '.');
      }
    });

    // Relevé de décisions et plan d'action (si renseignés)
    var act = (D.actions || []).filter(function (a) { return a.libelle; });
    var dec = String(D.decisions || '').split(/\n+/).map(function (l) { return l.replace(/^[-•]\s*/, '').trim(); }).filter(Boolean);
    if (dec.length || act.length) {
      var s9 = contenu(pres, 'Relevé de décisions', dec.length ? enLettres(dec.length) + ' ' + pl(dec.length, 'décision', 'décisions') + ', ' + minus(enLettres(act.length)) + ' ' + pl(act.length, 'action', 'actions') : act.length + ' ' + pl(act.length, 'action') + ' d’ici le prochain COMOP');
      var y = 2.0;
      dec.slice(0, 4).forEach(function (d, k) { carte(pres, s9, X0, y, act.length ? 5.6 : LARG, 0.85); pastille(pres, s9, X0 + 0.2, y + 0.065, k + 1, k % 2 ? T.rose : T.marine); s9.addText(d, { x: X0 + 1.1, y: y, w: (act.length ? 5.6 : LARG) - 1.3, h: 0.85, fontFace: T.corps, fontSize: 13, color: T.texte, valign: 'middle', margin: 0, isTextBox: true, fit: 'shrink' }); y += 1.0; });
      if (act.length) tableau(s9, [[H('Action', { align: 'left' }), H('Porteur'), H('Échéance')]].concat(act.slice(0, 10).map(function (a) { return [C(a.libelle), C(a.porteur, { align: 'center' }), C(fd(a.echeance), { align: 'center' })]; })), { x: dec.length ? 6.75 : X0, w: dec.length ? 5.7 : LARG, fontSize: 11, colW: dec.length ? [3.3, 1.3, 1.1] : [7.96, 2.0, 1.6], rowH: 0.38 });
    }

    fin(pres);
    return pres;
  }

  // ================= Compte rendu =================
  function genererCR(PptxGen, D, IMG) {
    var pres = nouvelle(PptxGen, IMG, 'Compte rendu COMOP STET · ' + fdLong(D.date));
    pres.title = 'Compte rendu COMOP STET ' + fd(D.date);
    var CR = D.cr || {};
    couverture(pres, 'Compte rendu  ·  ' + fdLong(D.date), 'COMOP STET – Harington', 'Ce qui a été décidé.', 'Comité opérationnel · Gestion CDC STET – Harington');

    // L'essentiel
    var ess = (CR.essentiel || []).filter(function (e) { return e.chiffre !== '' && e.chiffre != null || e.libelle; }).slice(0, 3);
    if (ess.length) {
      var s = contenu(pres, 'L’essentiel', CR.titre || 'Ce qu’il faut retenir');
      var w = (LARG - 0.3 * (ess.length - 1)) / ess.length;
      ess.forEach(function (e, i) {
        var x = X0 + i * (w + 0.3);
        carte(pres, s, x, 2.15, w, 3.6);
        s.addText(String(e.chiffre == null ? '' : e.chiffre), { x: x + 0.35, y: 2.4, w: w - 0.7, h: 1.1, fontFace: T.titre, fontSize: 54, color: i === 1 ? T.roseFonce : T.marine, margin: 0, isTextBox: true });
        s.addText(e.libelle || '', { x: x + 0.35, y: 3.5, w: w - 0.7, h: 0.45, fontFace: T.titre, fontSize: 16, color: T.marine, margin: 0, isTextBox: true });
        s.addText(e.texte || '', { x: x + 0.35, y: 4.05, w: w - 0.7, h: 1.5, fontFace: T.corps, fontSize: 13, color: T.texte2, margin: 0, valign: 'top', isTextBox: true });
      });
    }

    // 1 · Suivi des consultations et candidatures
    var cs = (CR.consultations || []).filter(function (c) { return c.titre || c.texte; });
    var PILL = { 'Validé': 'vert', 'Non retenu': 'rouge', 'À sourcer': 'orange', 'En attente': 'orange', 'En cours': 'bleu', 'Clôturé': 'gris' };
    paquets(cs, 6).forEach(function (p, i, all) {
      if (!p.length) return;
      var s = contenu(pres, '1 · Suivi des consultations et candidatures' + (all.length > 1 ? ' · ' + (i + 1) + ' / ' + all.length : ''), 'Où en est chaque consultation');
      var y = 1.95, h = Math.min(0.85, 4.3 / p.length);
      carte(pres, s, X0, y, LARG, h * p.length);
      p.forEach(function (c, k) {
        var yy = y + k * h;
        if (k) s.addShape(pres.shapes.LINE, { x: X0 + 0.2, y: yy, w: LARG - 0.4, h: 0, line: { color: T.bord, width: 0.75 } });
        s.addText(c.titre || '', { x: X0 + 0.3, y: yy, w: 3.0, h: h, fontFace: T.corps, fontSize: 13, bold: true, color: T.marine, valign: 'middle', margin: 0, isTextBox: true });
        s.addText(c.texte || '', { x: X0 + 3.45, y: yy, w: 5.9, h: h, fontFace: T.corps, fontSize: 12, color: T.texte2, valign: 'middle', margin: 0, isTextBox: true });
        var t = TON[PILL[c.statut] || 'gris'];
        if (c.statut) {
          s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: X0 + 9.65, y: yy + h / 2 - 0.17, w: 1.6, h: 0.34, fill: { color: t[0] }, line: { color: t[0] }, rectRadius: 0.17 });
          s.addText(c.statut, { x: X0 + 9.65, y: yy + h / 2 - 0.17, w: 1.6, h: 0.34, fontFace: T.corps, fontSize: 10, bold: true, color: t[1], align: 'center', valign: 'middle', margin: 0, isTextBox: true });
        }
      });
    });

    // 2 · Suivi des missions et des absences — règle des 213 jours (par équipe)
    var eqs = (CR.equipes || []).filter(function (e) { return (e.texte || '').trim(); });
    paquets(eqs, 4).forEach(function (p, i, all) {
      if (!p.length) return;
      var s = contenu(pres, '2 · Suivi des missions et des absences · règle des ' + (D.plafond || 213) + ' jours', i === 0 && CR.titre213 ? CR.titre213 : (all.length > 1 ? 'Ce qui a été convenu par équipe (' + (i + 1) + '/' + all.length + ')' : 'Ce qui a été convenu par équipe'));
      var w = (LARG - 0.3 * (p.length - 1)) / p.length;
      p.forEach(function (e, k) {
        var x = X0 + k * (w + 0.3);
        carte(pres, s, x, 2.0, w, 4.25);
        s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: 2.22, w: 0.5, h: 0.5, fill: { color: T.marine }, line: { color: T.marine } });
        s.addText(String(e.ecm || '?').charAt(0).toUpperCase(), { x: x + 0.25, y: 2.22, w: 0.5, h: 0.5, fontFace: T.titre, fontSize: 16, color: T.blanc, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
        s.addText('Équipe ' + (e.ecm || ''), { x: x + 0.85, y: 2.22, w: w - 1.0, h: 0.5, fontFace: T.titre, fontSize: 14, color: T.marine, valign: 'middle', margin: 0, isTextBox: true, fit: 'shrink' });
        var lignes = String(e.texte).split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
        s.addText(lignes.map(function (l, j) {
          var m = l.match(/^([^:]{2,40}?)\s*:\s*(.+)$/);
          var runs = m ? [{ text: m[1], options: { bold: true, color: T.texte, breakLine: true } }, { text: m[2], options: { color: T.texte2, breakLine: j < lignes.length - 1, paraSpaceAfter: 6 } }] : [{ text: l, options: { color: T.texte2, breakLine: j < lignes.length - 1, paraSpaceAfter: 6 } }];
          return runs;
        }).reduce(function (a, b) { return a.concat(b); }, []), { x: x + 0.25, y: 2.9, w: w - 0.5, h: 3.2, fontFace: T.corps, fontSize: 12, valign: 'top', margin: 0, isTextBox: true });
      });
    });

    // 3 · Priorités et prochaines actions
    var pr = (CR.priorites || []).filter(function (x) { return x.titre; }).slice(0, 4);
    if (pr.length) {
      var s3 = contenu(pres, '3 · Priorités et prochaines actions', enLettres(pr.length, false) + ' ' + pl(pr.length, 'priorité', 'priorités') + ' d’ici le prochain COMOP');
      var hh = pr.length > 2 ? 0.95 : 1.15;
      pr.forEach(function (x, k) {
        var y = 2.0 + k * (hh + 0.2);
        carte(pres, s3, X0, y, LARG, hh); pastille(pres, s3, X0 + 0.3, y + (hh - 0.72) / 2, k + 1, k % 2 ? T.rose : T.marine);
        s3.addText([{ text: x.titre, options: { fontFace: T.titre, fontSize: 16, color: T.marine, breakLine: !!x.texte } }].concat(x.texte ? [{ text: x.texte, options: { fontFace: T.corps, fontSize: 12, color: T.texte2 } }] : []), { x: X0 + 1.3, y: y, w: LARG - 1.6, h: hh, valign: 'middle', margin: 0, isTextBox: true });
      });
      note(s3, CR.note || '');
    }

    fin(pres);
    return pres;
  }

  var api = { genererComop: genererComop, genererCR: genererCR, THEME: T };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else racine.ComopPptx = api;
})(typeof window !== 'undefined' ? window : this);
