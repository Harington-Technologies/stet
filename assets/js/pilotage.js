// Harry Pilot · STET — application du pilotage (index.html)
(function () {
'use strict';
var cfg = window.HTP_CONFIG || {};
var db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'stet-pilotage' } });

// ================= Outils =================
function h(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
var MOIS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
var MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dt(s) { if (!s) return null; var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function fd(s) { var d = dt(s); return d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() : ''; }
function fdt(s) { if (!s) return ''; var d = new Date(s); return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
function nb(n, d) { return (Number(n) || 0).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 1 : d }); }
function aujourdhui() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function jours(a, b) { return Math.round((b - a) / 86400000); }
function plusAns(d, n) { var x = new Date(d); x.setFullYear(x.getFullYear() + n); return x; }
function nomR(r) { return r ? [r.prenom, r.nom].filter(Boolean).join(' ') : ''; }
function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function toast(msg, err) { var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, err ? 6000 : 3200); }
function erreur(e) { var m = (e && (e.message || e.erreur)) || String(e || ''); if (/row-level security|permission denied/i.test(m)) m = 'Action non autorisée pour votre profil.'; toast(m || 'Erreur', true); console.error(e); }
async function q(p) { var r = await p; if (r.error) throw r.error; return r.data; }
async function fonction(corps) {
  var s = (await db.auth.getSession()).data.session;
  var r = await fetch(cfg.supabaseUrl + '/functions/v1/stet-acces', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + (s ? s.access_token : cfg.supabaseAnonKey) }, body: JSON.stringify(corps) });
  var d = await r.json().catch(function () { return {}; });
  if (!r.ok || d.erreur) throw new Error(d.erreur || 'Service indisponible.');
  return d;
}

// Calendrier STET : jours fériés français, lundi de Pentecôte travaillé
var feriesCache = {};
function paques(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451), mo = Math.floor((hh + l - 7 * m + 114) / 31), da = ((hh + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
function feries(y) {
  if (feriesCache[y]) return feriesCache[y];
  var p = paques(y), add = function (n) { var x = new Date(p); x.setDate(x.getDate() + n); return iso(x); };
  var s = {}; [y + '-01-01', add(1), y + '-05-01', y + '-05-08', add(39), y + '-07-14', y + '-08-15', y + '-11-01', y + '-11-11', y + '-12-25'].forEach(function (x) { s[x] = 1; });
  return (feriesCache[y] = s);
}
function ouvre(d) { var w = d.getDay(); return w !== 0 && w !== 6 && !feries(d.getFullYear())[iso(d)]; }
function ouvres(debut, fin) { var n = 0, d = new Date(debut); while (d <= fin) { if (ouvre(d)) n++; d.setDate(d.getDate() + 1); } return n; }
function ouvresMois(y, m, r) {
  var deb = new Date(y, m, 1), fin = new Date(y, m + 1, 0);
  if (r) { var dd = dt(r.date_demarrage), df = dt(r.date_fin); if (dd && dd > deb) deb = dd; if (df && df < fin) fin = df; }
  return deb > fin ? 0 : ouvres(deb, fin);
}
// Jours ouvrés entre deux dates (inclure = la date de départ est comptée)
function ouvresEntre(a, b, inclure) { var A = dt(a), B = dt(b); if (!A || !B || B < A) return null; if (!inclure) A.setDate(A.getDate() + 1); return ouvres(A, B); }

// ================= État =================
var S = { moi: null, role: null, ressources: [], jours: [], besoins: [], pos: [], comops: [], equipe: [], demandes: [], tjm: [], plafond: 213, fermeture: 5, seuils: { iq1: 5, iq3: 6, iq4: 1, iq7: 70 }, annee: new Date().getFullYear() };
var estH = function () { return S.role === 'admin' || S.role === 'harington'; };
var estA = function () { return S.role === 'admin'; };
var parId = function (l, id) { return l.find(function (x) { return x.id === id; }); };

async function charger() {
  var res = await Promise.all([
    q(db.from('ressources').select('*').order('nom')),
    q(db.from('jours').select('*')),
    q(db.from('besoins').select('*').order('date_ouverture', { ascending: false })),
    q(db.from('positionnements').select('*').order('cree_le')),
    q(db.from('comops').select('*').order('date_comop', { ascending: false })),
    q(db.from('equipe').select('*').order('email')),
    estA() ? q(db.from('demandes').select('*').eq('statut', 'en_attente').order('cree_le')) : Promise.resolve([]),
    q(db.from('parametres').select('*')),
    q(db.from('tjm').select('*'))
  ]);
  S.ressources = res[0]; S.jours = res[1]; S.besoins = res[2]; S.pos = res[3]; S.comops = res[4]; S.equipe = res[5]; S.demandes = res[6]; S.tjm = res[8];
  res[7].forEach(function (p) {
    if (p.cle === 'plafond_jours') S.plafond = Number(p.valeur) || 213;
    if (p.cle === 'fermeture_stet') S.fermeture = Number(p.valeur) || 0;
    if (p.cle === 'seuils_iq' && p.valeur) S.seuils = Object.assign({}, S.seuils, p.valeur);
  });
}

// ================= Règle des 3 ans =================
// Sortie : fin juin ou fin décembre qui suit les 3 ans de mission (ajustable au cas par cas)
function sortieAuto(r) { var d = dt(r.date_demarrage); if (!d) return null; var a = plusAns(d, 3), y = a.getFullYear(); return a <= new Date(y, 5, 30) ? new Date(y, 5, 30) : new Date(y, 11, 31); }
function echeance3(r) { var d = dt(r.date_demarrage); if (!d && !r.date_sortie) return null; var auto = sortieAuto(r), s = r.date_sortie ? dt(r.date_sortie) : auto; return { sortie: s, auto: auto, modifiee: !!r.date_sortie, reste: jours(aujourdhui(), s) }; }
function libSortie(e) {
  if (!e || !e.sortie) return ''; var s = e.sortie;
  if (s.getMonth() === 5 && s.getDate() === 30) return 'Fin juin ' + s.getFullYear();
  if (s.getMonth() === 11 && s.getDate() === 31) return 'Décembre ' + s.getFullYear();
  return fd(iso(s));
}
function niveau3(r) {
  if (r.statut !== 'actif' || r.hors_cdc) return null; var e = echeance3(r); if (!e) return null;
  if (e.reste < 0) return { cls: 'b-bad', txt: 'Dépassée', ordre: 0 };
  if (e.reste <= 90) return { cls: 'b-bad', txt: 'Dans ' + e.reste + ' j', ordre: 1 };
  if (e.reste <= 180) return { cls: 'b-warn', txt: 'Dans ' + Math.round(e.reste / 30.4) + ' mois', ordre: 2 };
  if (e.reste <= 365) return { cls: 'b-info', txt: 'Dans ' + Math.round(e.reste / 30.4) + ' mois', ordre: 3 };
  return { cls: 'b-ok', txt: 'Dans ' + nb(e.reste / 365.25, 1) + ' ans', ordre: 4 };
}
var ST_REMPL = { '': ['À traiter', 'b-bad'], a_lancer: ['À lancer', 'b-bad'], en_reflexion: ['En réflexion', 'b-warn'], besoin_ouvert: ['Consultation ouverte', 'b-warn'], remplacant_identifie: ['Remplaçant identifié', 'b-info'], effectue: ['Remplacement effectué', 'b-ok'], prolongee: ['Mission prolongée', 'b-ok'], pas_de_remplacement: ['Pas de remplacement', 'b-neutre'] };
var REMPL_REGLE = { effectue: 1, prolongee: 1, pas_de_remplacement: 1 };
function alertes3() { return S.ressources.filter(function (r) { var n = niveau3(r); return n && n.ordre <= 2 && !REMPL_REGLE[r.rempl_statut]; }).sort(function (a, b) { return echeance3(a).sortie - echeance3(b).sortie; }); }
function anciennete(r) { var d = dt(r.date_demarrage); if (!d) return ''; var m = (aujourdhui().getFullYear() - d.getFullYear()) * 12 + aujourdhui().getMonth() - d.getMonth(); if (m < 0) return 'à venir'; return (m >= 12 ? Math.floor(m / 12) + ' an' + (m >= 24 ? 's' : '') + ' ' : '') + (m % 12 ? (m % 12) + ' mois' : ''); }

// ================= 213 jours et IQ7 =================
var IDX = {};
function indexJours() { IDX = {}; S.jours.forEach(function (j) { IDX[j.ressource_id + '|' + j.mois] = Number(j.jours); }); }
function cle(r, y, m) { return r.id + '|' + y + '-' + String(m + 1).padStart(2, '0'); }
function actifEnAnnee(r, y) { var dd = dt(r.date_demarrage), df = dt(r.date_fin); if (dd && dd.getFullYear() > y) return false; if (df && df.getFullYear() < y) return false; return true; }
// Dernier mois saisi de l'année, tous consultants confondus
function finMois(y) { var f = -1; S.jours.forEach(function (j) { if (j.mois.slice(0, 4) === String(y)) f = Math.max(f, +j.mois.slice(5) - 1); }); return f; }
function ouvresAnnee(y, r) { var n = 0; for (var m = 0; m < 12; m++) n += ouvresMois(y, m, r); return n; }
function regle(r, y) {
  if (r.regle_jours != null && r.regle_jours !== '') return { v: Number(r.regle_jours), prorata: true, manuel: true };
  var tot = ouvresAnnee(y), mien = ouvresAnnee(y, r);
  return mien >= tot ? { v: S.plafond, prorata: false } : { v: Math.round(S.plafond * mien / tot), prorata: true };
}
function bilan213(r, y) {
  var f = finMois(y), cons = 0, prev = 0, base = 0, manquants = 0;
  for (var m = 0; m < 12; m++) {
    var v = IDX[cle(r, y, m)], o = ouvresMois(y, m, r);
    if (m <= f) { if (v != null) cons += v; else if (o) manquants++; base += o; }
    else prev += v != null ? v : o;
  }
  var rg = regle(r, y), ap = Math.max(0, Math.round((cons + prev - rg.v) * 2) / 2);
  var apF = f < 11 ? Math.max(0, ap - S.fermeture) : ap;
  return { cons: cons, prev: prev, regle: rg.v, prorata: rg.prorata, manuel: rg.manuel, aposer: ap, aposerF: apF, taux: base ? Math.round(100 * cons / base) : null, manquants: manquants, fin: f };
}
function aPoser() { indexJours(); var y = S.annee; return S.ressources.filter(function (r) { return r.statut === 'actif' && actifEnAnnee(r, y); }).map(function (r) { return { r: r, b: bilan213(r, y) }; }).filter(function (x) { return x.b.aposerF > 0; }).sort(function (a, b) { return b.b.aposerF - a.b.aposerF; }); }

// ================= Consultations (UO) et propositions =================
var ST_BESOIN = { ouvert: ['En cours', 'b-warn'], suspendu: ['Suspendue', 'b-neutre'], pourvu: ['Clôturée · pourvue', 'b-ok'], perdu: ['Clôturée · non pourvue', 'b-neutre'], annule: ['Annulée', 'b-neutre'] };
var ST_POS = { a_envoyer: ['Présélection Harington', 'b-neutre'], cv_envoye: ['En cours · CV envoyé', 'b-warn'], presentation: ['En cours · présentation', 'b-rose'], retenu: ['Validé', 'b-ok'], refuse: ['Refusé', 'b-bad'], desiste: ['Annulé', 'b-neutre'] };
var ETAT_HAR = { cv_envoye: 'En cours', presentation: 'En cours', retenu: 'Validé', refuse: 'Refusé', desiste: 'Annulé' };
var PRIO = { haute: ['Haute', 'b-bad'], normale: ['Normale', 'b-neutre'], basse: ['Basse', 'b-neutre'] };
function badge(m, k) { var x = m[k] || [k, 'b-neutre']; return '<span class="badge ' + x[1] + '">' + h(x[0]) + '</span>'; }
function posDe(bid) { return S.pos.filter(function (p) { return p.besoin_id === bid; }); }
function libBesoin(b) { return b ? [b.num_uo, b.specificite || b.typologie || b.titre].filter(Boolean).join(' · ') : ''; }
// KPI contractuels STET (jours ouvrés). Une valeur saisie remplace le calcul.
//   IQ1 : délai de réponse à l'UO, propositions sous 5 j ouvrés (émission → envoi de la solution)
//   IQ3 : validation des propositions et organisation des soutenances en 6 j ouvrés (envoi → retour du prescripteur)
//   IQ4 : Go / NoGo de STET sous 24 h (présentation → retour après entretien)
//   IQ5 : UO disponible au plus tard 1 mois après le Go (retour après entretien → début de mission)
//   IQ7 : taux de présence supérieur à 70 % des jours ouvrés
function kpis(p) {
  var b = parId(S.besoins, p.besoin_id) || {};
  var pres = p.presentation_le ? iso(new Date(p.presentation_le)) : null;
  var v = function (k, calc) { return p[k] != null && p[k] !== '' ? Number(p[k]) : calc; };
  // IQ1 : seulement pour la première solution envoyée sur la consultation
  var premiere = S.pos.filter(function (x) { return x.besoin_id === p.besoin_id && x.envoye_le && x.statut !== 'a_envoyer'; }).sort(function (x, y) { return x.envoye_le < y.envoye_le ? -1 : 1; })[0];
  return { iq1: v('iq1', premiere && premiere.id === p.id ? ouvresEntre(b.date_ouverture, p.envoye_le, true) : null), iq3: v('iq3', ouvresEntre(p.envoye_le, p.date_retour_prescripteur, true)), iq4: v('iq4', ouvresEntre(pres, p.date_retour_entretien, false)), iq5: v('iq5', ouvresEntre(p.date_retour_entretien, p.date_debut_mission, false)), iq5ok: iq5Ok(p) };
}
function unMoisApres(s) { var d = dt(s); if (!d) return null; var x = new Date(d); x.setMonth(x.getMonth() + 1); return x; }
function iq5Ok(p) { var lim = unMoisApres(p.date_retour_entretien), d = dt(p.date_debut_mission); if (lim && d) return d <= lim; if (p.iq5 != null && p.iq5 !== '') return Number(p.iq5) <= 22; return null; }
function iqHtml(v, k, ok5) { if (v == null) return '<span class="muted">N/A</span>'; var ok = k === 'iq5' ? ok5 !== false : v <= S.seuils[k]; return '<span class="iq ' + (ok ? 'b-ok' : 'b-warn') + '">' + nb(v, 0) + '</span>'; }

// ================= Dialogue =================
var dlg = $('#dlg');
function ouvrir(html, apres) { if (dlg.open) dlg.close(); dlg.innerHTML = html; dlg.showModal(); var f = dlg.querySelector('input,select,textarea'); if (f) f.focus(); $$('[data-fermer]', dlg).forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); }); if (apres) apres(dlg); }
function confirmer(titre, texte, libelle) { return new Promise(function (ok) { ouvrir('<div class="corps"><h2>' + h(titre) + '</h2><p>' + h(texte) + '</p><div class="pied"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn danger" type="button" id="oui">' + h(libelle || 'Confirmer') + '</button></div></div>', function (d) { $('#oui', d).onclick = function () { dlg.close(); ok(true); }; var fin = function () { if (!dlg.open) { dlg.removeEventListener('close', fin); ok(false); } }; dlg.addEventListener('close', fin); }); }); }
function valeurs(form) { var o = {}; $$('[name]', form).forEach(function (i) { o[i.name] = i.type === 'checkbox' ? i.checked : (i.value.trim() === '' ? null : i.value.trim()); }); return o; }
function champ(o, n, lib, type, ro, extra) { return '<label class="f">' + lib + '<input name="' + n + '" type="' + (type || 'text') + '" value="' + h(o[n] == null ? '' : o[n]) + '"' + (ro ? ' disabled' : '') + (extra || '') + '></label>'; }

// ================= Pages =================
var PAGES = {};
var page = $('#page');
function aller() {
  var c = (location.hash.replace('#', '').split('-')[0]) || 'accueil';
  if (!PAGES[c] || (c === 'acces' && !estA())) c = 'accueil';
  $$('nav.side a').forEach(function (a) { a.setAttribute('aria-current', a.dataset.page === c ? 'page' : 'false'); });
  try { PAGES[c](); } catch (e) { erreur(e); }
  pastilles();
}
function pastilles() {
  function p(id, n) { var e = $('#' + id); e.hidden = !n; e.textContent = n; }
  p('p-jours', aPoser().length);
  p('p-besoins', S.besoins.filter(function (b) { return b.statut === 'ouvert'; }).length);
  p('p-rempl', alertes3().length);
  p('p-acces', S.demandes.length);
}
async function rafraichir() { await charger(); aller(); }
function enTete(sur, titre, sous, outils) { return '<div class="entete"><div><p class="surtitre">' + h(sur) + '</p><h1>' + h(titre) + '</h1>' + (sous ? '<p class="sous">' + sous + '</p>' : '') + '</div>' + (outils ? '<div class="outils">' + outils + '</div>' : '') + '</div>'; }

// ---------- Tableau de bord ----------
PAGES.accueil = function () {
  var actifs = S.ressources.filter(function (r) { return r.statut === 'actif' && !r.hors_cdc; }), horsCdc = S.ressources.filter(function (r) { return r.statut === 'actif' && r.hors_cdc; }).length;
  var a3 = alertes3(), d213 = aPoser();
  var ouverts = S.besoins.filter(function (b) { return b.statut === 'ouvert'; });
  var il30 = new Date(Date.now() - 30 * 86400000);
  var cv30 = S.pos.filter(function (p) { return p.envoye_le && dt(p.envoye_le) >= il30; }).length;
  var presAVenir = S.pos.filter(function (p) { return p.presentation_le && new Date(p.presentation_le) >= aujourdhui() && ['cv_envoye', 'presentation'].indexOf(p.statut) >= 0; }).sort(function (a, b) { return new Date(a.presentation_le) - new Date(b.presentation_le); });
  var prochain = S.comops.filter(function (c) { return c.statut !== 'tenu' && dt(c.date_comop) >= aujourdhui(); }).sort(function (a, b) { return dt(a.date_comop) - dt(b.date_comop); })[0];
  page.innerHTML = enTete('Centre de compétences Harington chez STET', 'Tableau de bord', h(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))) +
    '<div class="kpis">' +
    '<a class="kpi" href="#ressources"><small>Consultants CDC en mission</small><b>' + actifs.length + '</b><span>' + (horsCdc ? '+ ' + horsCdc + ' hors CDC' : 'ressources actives') + '</span></a>' +
    '<a class="kpi ' + (a3.length ? 'alerte' : '') + '" href="#remplacements"><small>Sorties à 3 ans</small><b>' + a3.length + '</b><span>dans les 6 mois, à traiter</span></a>' +
    '<a class="kpi ' + (d213.length ? 'alerte' : '') + '" href="#jours"><small>Plafond ' + S.plafond + ' j · ' + S.annee + '</small><b>' + d213.length + '</b><span>avec des jours à poser</span></a>' +
    '<a class="kpi" href="#besoins"><small>Consultations en cours</small><b>' + ouverts.length + '</b><span>' + ouverts.filter(function (b) { return !posDe(b.id).some(function (p) { return p.statut !== 'a_envoyer'; }); }).length + ' sans proposition</span></a>' +
    '<a class="kpi" href="#besoins"><small>Solutions envoyées</small><b>' + cv30 + '</b><span>sur 30 jours</span></a>' +
    '<a class="kpi" href="#comop"><small>Prochain COMOP</small><b style="font-size:22px">' + (prochain ? fd(prochain.date_comop) : '—') + '</b><span>' + (prochain ? (prochain.statut === 'pret' ? 'prêt' : 'en préparation') : 'aucun planifié') + '</span></a>' +
    '</div><div class="grille2">' +
    '<section class="carte"><h2>Sorties à 3 ans à anticiper</h2>' + (a3.length ? a3.slice(0, 8).map(function (r) { var n = niveau3(r); return '<div class="alerte-l"><span><b>' + h(nomR(r)) + '</b> <span class="muted">· ' + h(r.ecm || r.profil || '') + '</span><br><span class="muted petit">Sortie ' + h(libSortie(echeance3(r))) + ' · ' + h(ST_REMPL[r.rempl_statut || ''][0]) + '</span></span><span class="badge ' + n.cls + '">' + h(n.txt) + '</span></div>'; }).join('') : '<p class="vide">Aucune sortie à traiter dans les 6 prochains mois.</p>') + '</section>' +
    '<section class="carte"><h2>Jours à poser avant fin décembre</h2>' + (d213.length ? d213.slice(0, 8).map(function (x) { return '<div class="alerte-l"><span><b>' + h(nomR(x.r)) + '</b> <span class="muted">· ' + h(x.r.ecm || '') + '</span><br><span class="muted petit">' + nb(x.b.cons) + ' j consommés · objectif ' + nb(x.b.regle) + ' j</span></span><span class="badge b-rose">' + nb(x.b.aposerF) + ' j à poser</span></div>'; }).join('') : '<p class="vide">Personne n\'a de jours à poser sur ' + S.annee + '.</p>') + '</section>' +
    '<section class="carte"><h2>Consultations en cours</h2>' + (ouverts.length ? ouverts.slice(0, 8).map(function (b) { var p = posDe(b.id).filter(function (x) { return x.statut !== 'a_envoyer'; }); return '<div class="alerte-l"><span><a href="#besoins-' + b.id + '"><b>' + h(libBesoin(b) || b.titre) + '</b></a><br><span class="muted petit">Émise le ' + fd(b.date_ouverture) + (b.demandeur ? ' · ' + h(b.demandeur) : '') + '</span></span><span class="badge b-info">' + p.length + ' proposition' + (p.length > 1 ? 's' : '') + '</span></div>'; }).join('') : '<p class="vide">Aucune consultation en cours.</p>') + '</section>' +
    '<section class="carte"><h2>Présentations à venir</h2>' + (presAVenir.length ? presAVenir.map(function (p) { var b = parId(S.besoins, p.besoin_id) || {}; return '<div class="alerte-l"><span><b>' + h(p.candidat) + '</b><br><span class="muted petit">' + h(libBesoin(b)) + '</span></span><span class="badge b-rose">' + h(fdt(p.presentation_le)) + '</span></div>'; }).join('') : '<p class="vide">Aucune présentation planifiée.</p>') + '</section>' +
    '</div>';
};

// ---------- Ressources ----------
var filtreR = { txt: '', statut: 'actif' };
PAGES.ressources = function () {
  var l = S.ressources.filter(function (r) { return (filtreR.statut === 'tous' || r.statut === filtreR.statut) && (!filtreR.txt || norm([r.nom, r.prenom, r.matricule, r.profil, r.ecm, r.uo, r.email].join(' ')).indexOf(norm(filtreR.txt)) >= 0); });
  page.innerHTML = enTete('Centre de compétences', 'Ressources', S.ressources.filter(function (r) { return r.statut === 'actif'; }).length + ' consultants en mission · sortie à 3 ans en fin juin ou fin décembre', estH() ? '<button class="btn rose" id="imp">Importer un export VSA</button><button class="btn" id="aj">Ajouter</button>' : '') +
    '<div class="carte"><div class="outils" style="margin-bottom:12px"><input type="search" id="rch" placeholder="Rechercher (nom, UO, ECM, profil…)" value="' + h(filtreR.txt) + '" style="min-width:280px" aria-label="Rechercher"><select id="fst" aria-label="Statut"><option value="actif">En mission</option><option value="sorti">Sortis</option><option value="tous">Tous</option></select><span class="muted">' + l.length + ' ressource' + (l.length > 1 ? 's' : '') + '</span></div>' +
    (l.length ? '<div class="defil"><table><thead><tr><th>Consultant</th><th>UO</th><th>ECM</th><th>Profil</th><th class="c">Entrée</th><th>Ancienneté</th><th>Sortie (3 ans)</th><th>Statut</th></tr></thead><tbody>' +
      l.map(function (r) { var n = niveau3(r), e = echeance3(r); return '<tr class="clic" data-id="' + r.id + '"><td><b>' + h(nomR(r)) + '</b>' + (r.matricule ? '<br><span class="muted petit">' + h(r.matricule) + '</span>' : '') + '</td><td>' + (r.hors_cdc ? '<span class="badge b-neutre">Hors CDC</span>' : h(r.uo || '')) + '</td><td>' + h(r.ecm || '') + '</td><td>' + h(r.profil || '') + '</td><td class="c">' + fd(r.date_demarrage) + '</td><td>' + h(anciennete(r)) + '</td><td>' + (e ? h(libSortie(e)) + (e.modifiee ? ' <span class="muted petit">(ajustée)</span>' : '') + ' ' : '') + (n ? '<span class="badge ' + n.cls + '">' + h(n.txt) + '</span>' : '') + '</td><td>' + (r.statut === 'actif' ? '<span class="badge b-ok">En mission</span>' : '<span class="badge b-neutre">Sorti' + (r.date_fin ? ' le ' + fd(r.date_fin) : '') + '</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : '<p class="vide">' + (S.ressources.length ? 'Aucune ressource ne correspond.' : 'Aucune ressource pour l\'instant. ' + (estH() ? 'Importez l\'export VSA, ou le suivi des jours (page 213 jours), pour commencer.' : '')) + '</p>') + '</div>';
  $('#fst').value = filtreR.statut;
  $('#rch').addEventListener('input', function (e) { filtreR.txt = e.target.value; var p = e.target.selectionStart; PAGES.ressources(); var i = $('#rch'); i.focus(); i.setSelectionRange(p, p); });
  $('#fst').addEventListener('change', function (e) { filtreR.statut = e.target.value; PAGES.ressources(); });
  $$('tr[data-id]').forEach(function (tr) { tr.addEventListener('click', function () { ficheRessource(parId(S.ressources, tr.dataset.id)); }); });
  if (estH()) { $('#aj').onclick = function () { ficheRessource(null); }; $('#imp').onclick = importVSA; }
};
function ficheRessource(r) {
  var ro = !estH(); r = r || { statut: 'actif' };
  var auto = r.id ? sortieAuto(r) : null;
  ouvrir('<form method="dialog"><h2>' + (r.id ? h(nomR(r)) : 'Nouvelle ressource') + '</h2>' +
    '<div class="ligne">' + champ(r, 'prenom', 'Prénom', 0, ro) + champ(r, 'nom', 'Nom', 0, ro) + champ(r, 'matricule', 'Matricule', 0, ro) + '</div>' +
    '<div class="ligne">' + champ(r, 'uo', 'UO', 0, ro) + champ(r, 'ecm', 'ECM (responsable STET)', 0, ro) + champ(r, 'profil', 'Profil', 0, ro) + '</div>' +
    '<div class="ligne">' + champ(r, 'equipe_stet', 'Équipe chez STET', 0, ro) + champ(r, 'email', 'E-mail', 'email', ro) + '<label class="f">Statut<select name="statut"' + (ro ? ' disabled' : '') + '><option value="actif">En mission</option><option value="sorti">Sorti</option></select></label></div>' +
    '<div class="ligne">' + champ(r, 'date_demarrage', 'Date d\'entrée en mission', 'date', ro) + champ(r, 'date_sortie', 'Date de sortie ajustée (sinon règle)', 'date', ro) + champ(r, 'date_fin', 'Fin de mission effective', 'date', ro) + '</div>' +
    (auto ? '<p class="muted" style="margin:0">Règle des 3 ans : sortie prévue <b>' + h(libSortie({ sortie: auto })) + '</b>' + (r.date_sortie ? ', ajustée au <b>' + fd(r.date_sortie) + '</b>' : '') + '.</p>' : '') +
    '<div class="ligne">' + champ(r, 'regle_jours', 'Objectif annuel de jours (si particulier)', 'number', ro, ' step="0.5" min="0" max="366"') + '<label class="chk" style="align-self:end"><input type="checkbox" name="hors_cdc"' + (r.hors_cdc ? ' checked' : '') + (ro ? ' disabled' : '') + '> Hors CDC (213 jours seulement)</label></div>' +
    '<label class="f">Commentaire<textarea name="commentaire"' + (ro ? ' disabled' : '') + '>' + h(r.commentaire || '') + '</textarea></label>' +
    '<div class="pied">' + (r.id && !ro ? '<button class="btn danger" type="button" id="suppr" style="margin-right:auto">Supprimer</button>' : '') + '<button class="btn sec" type="button" data-fermer>' + (ro ? 'Fermer' : 'Annuler') + '</button>' + (ro ? '' : '<button class="btn" type="submit">Enregistrer</button>') + '</div></form>', function (d) {
    $('[name=statut]', d).value = r.statut || 'actif';
    if (ro) return;
    $('form', d).addEventListener('submit', async function (ev) {
      ev.preventDefault(); var v = valeurs(ev.target);
      if (!v.nom) { toast('Le nom est obligatoire.', true); return; }
      v.maj_le = new Date().toISOString();
      try { if (r.id) await q(db.from('ressources').update(v).eq('id', r.id)); else await q(db.from('ressources').insert(v)); dlg.close(); toast('Enregistré.'); rafraichir(); } catch (er) { erreur(er); }
    });
    var s = $('#suppr', d); if (s) s.onclick = async function () { dlg.close(); if (await confirmer('Supprimer ' + nomR(r) + ' ?', 'Ses jours saisis seront aussi supprimés. Pour un départ, préférez le statut « Sorti ».', 'Supprimer')) { try { await q(db.from('ressources').delete().eq('id', r.id)); toast('Supprimé.'); rafraichir(); } catch (er) { erreur(er); } } };
  });
}

// ---------- Imports (VSA, suivi des jours) ----------
function dateCellule(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date && !isNaN(v)) return iso(new Date(v.getFullYear(), v.getMonth(), v.getDate()));
  if (typeof v === 'number') { var d = new Date(Math.round((v - 25569) * 86400000)); return iso(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  var s = String(v).trim(), m;
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) { var y = +m[3]; if (y < 100) y += 2000; return y + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0'); }
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
  return null;
}
async function lireClasseur(f) {
  var wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
  var ws = wb.Sheets[wb.SheetNames[0]];
  var brut = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
  var li = brut.findIndex(function (row) { return row.filter(function (c) { return String(c).trim() !== ''; }).length >= 3; });
  if (li < 0) throw new Error('Aucune ligne d\'en-tête trouvée.');
  return { feuille: wb.SheetNames[0], entetes: brut[li].map(function (c, i) { return String(c).trim() || ('Colonne ' + (i + 1)); }), lignes: brut.slice(li + 1).filter(function (row) { return row.some(function (c) { return String(c).trim() !== ''; }); }) };
}
function cleNom(nom, prenom) { return norm(nom + ' ' + (prenom || '')); }
function trouverRessource(nom, prenom, matricule) {
  if (matricule) { var m = S.ressources.find(function (r) { return r.matricule && norm(r.matricule) === norm(matricule); }); if (m) return m; }
  var a = cleNom(nom, prenom), b = cleNom(prenom, nom);
  return S.ressources.find(function (r) { var k = cleNom(r.nom, r.prenom); return k === a || k === b; });
}
function decouperNom(s) { var p = String(s).trim().split(/\s+/); var maj = p.filter(function (x) { return x === x.toUpperCase() && /[A-Z]/.test(x); }); if (maj.length && maj.length < p.length) return { nom: maj.join(' '), prenom: p.filter(function (x) { return maj.indexOf(x) < 0; }).join(' ') }; return { prenom: p.shift() || '', nom: p.join(' ') }; }
var CHAMPS_VSA = [
  ['matricule', 'Matricule', /matricule|ref(erence)? ?(consultant|ressource|collab)|code ?(salarie|ressource)/],
  ['nom', 'Nom *', /^nom( de famille)?$|^nom ?(consultant|ressource|collaborateur|salarie)?$|^last ?name/],
  ['prenom', 'Prénom', /^prenom|first ?name/],
  ['nom_complet', 'Nom complet (une seule colonne)', /^(consultant|ressource|collaborateur|salarie|intervenant|nom prenom|nom et prenom|prenom nom|nom complet)$/],
  ['uo', 'UO', /^uo$|unite d ?oeuvre|^num uo/],
  ['ecm', 'ECM', /^ecm|responsable|manager/],
  ['email', 'E-mail', /mail/],
  ['profil', 'Profil / poste', /profil|poste|fonction|metier|qualification|typologie/],
  ['date_demarrage', 'Date d\'entrée *', /(debut|demarrage|start|entree|arrivee)/],
  ['date_fin', 'Date de fin', /(fin|end|sortie)/]
];
function importVSA() {
  ouvrir('<div class="corps"><h2>Importer un export VSA</h2><p class="muted" style="margin:0">Fichier Excel (.xlsx, .xls) ou CSV des consultants en mission chez STET. Vérifiez quelle colonne correspond à quoi.</p><input type="file" id="fic" accept=".xlsx,.xls,.csv"><div id="map"></div><div class="pied"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="button" id="go" disabled>Importer</button></div></div>', function (d) {
    var X = null;
    $('#fic', d).addEventListener('change', async function (e) {
      var f = e.target.files[0]; if (!f) return;
      try {
        X = await lireClasseur(f);
        var opts = '<option value="">—</option>' + X.entetes.map(function (c, i) { return '<option value="' + i + '">' + h(c) + '</option>'; }).join('');
        $('#map', d).innerHTML = '<p><b>' + X.lignes.length + '</b> lignes lues dans « ' + h(X.feuille) + ' ».</p><div class="ligne">' + CHAMPS_VSA.map(function (c) { return '<label class="f">' + c[1] + '<select data-ch="' + c[0] + '">' + opts + '</select></label>'; }).join('') + '</div>' +
          '<label class="chk" style="margin-top:10px"><input type="checkbox" id="sortis"> Marquer « sortis » les consultants en mission absents du fichier</label><p class="muted" id="apercu"></p>';
        var pris = {};
        CHAMPS_VSA.forEach(function (c) { var i = X.entetes.findIndex(function (e2, k) { return !pris[k] && c[2].test(norm(e2)); }); if (i >= 0) { pris[i] = 1; $('[data-ch=' + c[0] + ']', d).value = i; } });
        $$('#map select', d).forEach(function (s) { s.addEventListener('change', apercu); }); apercu();
      } catch (er) { erreur(er); }
    });
    function lire() {
      var M = {}; $$('#map select', d).forEach(function (s) { if (s.value !== '') M[s.dataset.ch] = +s.value; });
      var g = function (row, k) { return M[k] == null ? '' : row[M[k]]; };
      return X.lignes.map(function (row) {
        var nom = String(g(row, 'nom') || '').trim(), prenom = String(g(row, 'prenom') || '').trim();
        if (!nom && g(row, 'nom_complet')) { var n = decouperNom(g(row, 'nom_complet')); nom = n.nom; prenom = n.prenom; }
        var t = function (k) { return String(g(row, k) || '').trim() || null; };
        return { matricule: t('matricule'), nom: nom, prenom: prenom || null, uo: t('uo'), ecm: t('ecm'), email: (t('email') || '').toLowerCase() || null, profil: t('profil'), date_demarrage: dateCellule(g(row, 'date_demarrage')), date_fin: dateCellule(g(row, 'date_fin')) };
      }).filter(function (x) { return x.nom; });
    }
    function apercu() {
      var l = lire(), nouv = l.filter(function (x) { return !trouverRessource(x.nom, x.prenom, x.matricule); }).length, sansDate = l.filter(function (x) { return !x.date_demarrage; }).length;
      $('#apercu', d).innerHTML = l.length + ' consultants reconnus : ' + nouv + ' nouveaux, ' + (l.length - nouv) + ' mis à jour.' + (sansDate ? ' <b style="color:var(--bad)">' + sansDate + ' sans date d\'entrée</b> (pas de règle des 3 ans pour eux).' : '');
      $('#go', d).disabled = !l.length;
    }
    $('#go', d).addEventListener('click', async function () {
      var l = lire(), b = this; b.disabled = true; b.textContent = 'Import…';
      var vus = {}, maj = 0, cre = 0;
      try {
        for (var i = 0; i < l.length; i++) {
          var x = l[i], r = trouverRessource(x.nom, x.prenom, x.matricule);
          var v = { source: 'vsa', maj_le: new Date().toISOString() };
          Object.keys(x).forEach(function (k) { if (x[k] != null && x[k] !== '') v[k] = x[k]; });
          if (x.date_fin && dt(x.date_fin) < aujourdhui()) v.statut = 'sorti'; else if (!r || (r.statut === 'sorti' && !x.date_fin)) v.statut = 'actif';
          if (r) { vus[r.id] = 1; await q(db.from('ressources').update(v).eq('id', r.id)); maj++; }
          else { var n = await q(db.from('ressources').insert(v).select('*').single()); vus[n.id] = 1; S.ressources.push(n); cre++; }
        }
        var sortis = 0;
        if ($('#sortis', d).checked) { var aS = S.ressources.filter(function (r) { return r.statut === 'actif' && !vus[r.id]; }); for (var j = 0; j < aS.length; j++) { await q(db.from('ressources').update({ statut: 'sorti', date_fin: aS[j].date_fin || iso(aujourdhui()) }).eq('id', aS[j].id)); sortis++; } }
        dlg.close(); toast('Import terminé : ' + cre + ' créés, ' + maj + ' mis à jour' + (sortis ? ', ' + sortis + ' passés en sortis' : '') + '.'); rafraichir();
      } catch (er) { b.disabled = false; b.textContent = 'Importer'; erreur(er); }
    });
  });
}
// Import du suivi des jours (tableau IQ7 : N°, UO, Nom, Prénom, ECM, Janvier … Décembre)
var MOIS_RX = [/^janv/, /^fev/, /^mars/, /^avr/, /^mai/, /^juin/, /^juil/, /^aout/, /^sep/, /^oct/, /^nov/, /^dec/];
function importJours() {
  ouvrir('<div class="corps"><h2>Importer le suivi des jours travaillés</h2><p class="muted" style="margin:0">Tableau Excel avec une ligne par consultant (Nom, Prénom, et si possible UO, ECM) et une colonne par mois (Janvier, Février…). Les cellules « Démarrage 15/06 » donnent la date d\'entrée.</p><div class="ligne"><label class="f">Année<input type="number" id="anI" value="' + S.annee + '" min="2020" max="2100"></label></div><input type="file" id="fic" accept=".xlsx,.xls,.csv"><div id="res"></div><div class="pied"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="button" id="go" disabled>Importer</button></div></div>', function (d) {
    var lignes = [];
    $('#fic', d).addEventListener('change', async function (e) {
      var f = e.target.files[0]; if (!f) return;
      try {
        var X = await lireClasseur(f), E = X.entetes.map(norm);
        var col = function (rx) { return E.findIndex(function (x) { return rx.test(x); }); };
        var cNom = col(/^nom$/), cPre = col(/^prenom/), cNP = col(/^nom (et )?prenom|^collaborateur|^consultant/), cUo = col(/^uo$/), cEcm = col(/^ecm|responsable/);
        var cM = MOIS_RX.map(function (rx) { return E.findIndex(function (x) { return rx.test(x); }); });
        if (cNom < 0 && cNP < 0) throw new Error('Colonne « Nom » introuvable.');
        if (!cM.some(function (c) { return c >= 0; })) throw new Error('Aucune colonne de mois trouvée (Janvier, Février…).');
        lignes = X.lignes.map(function (row) {
          var nom = cNom >= 0 ? String(row[cNom]).trim() : '', prenom = cPre >= 0 ? String(row[cPre]).trim() : '';
          if (!nom && cNP >= 0) { var n = decouperNom(row[cNP]); nom = n.nom; prenom = n.prenom; }
          var j = {}, dem = null;
          cM.forEach(function (c, m) { if (c < 0) return; var v = row[c]; if (typeof v === 'number') j[m] = v; else { var s = String(v).trim(); var mm = s.match(/d[ée]m[a-z.]*\s*(\d{1,2})\/(\d{1,2})/i); if (mm) dem = { j: +mm[1], m: +mm[2] }; else if (/^\d+([.,]\d+)?$/.test(s)) j[m] = Number(s.replace(',', '.')); } });
          return { nom: nom, prenom: prenom, uo: cUo >= 0 ? String(row[cUo]).trim() : '', ecm: cEcm >= 0 ? String(row[cEcm]).trim() : '', jours: j, dem: dem };
        }).filter(function (x) { return x.nom && /[a-z]/i.test(x.nom); });
        var trouv = lignes.filter(function (x) { return trouverRessource(x.nom, x.prenom); }).length;
        $('#res', d).innerHTML = '<p><b>' + lignes.length + '</b> consultants lus, <b>' + trouv + '</b> déjà dans les ressources.</p>' + (lignes.length - trouv ? '<label class="chk"><input type="checkbox" id="creer" checked> Créer les ' + (lignes.length - trouv) + ' consultants absents</label>' : '') + '<label class="chk"><input type="checkbox" id="majInfos" checked> Compléter UO, ECM et date d\'entrée depuis le fichier</label>';
        $('#go', d).disabled = !lignes.length;
      } catch (er) { erreur(er); }
    });
    $('#go', d).addEventListener('click', async function () {
      var y = +$('#anI', d).value, b = this, creer = $('#creer', d) ? $('#creer', d).checked : false, majI = $('#majInfos', d).checked;
      b.disabled = true; b.textContent = 'Import…';
      try {
        var lots = [], cre = 0, ign = [];
        for (var i = 0; i < lignes.length; i++) {
          var x = lignes[i], r = trouverRessource(x.nom, x.prenom);
          var infos = {}; if (x.uo) infos.uo = x.uo; if (x.ecm) infos.ecm = x.ecm; if (x.dem) infos.date_demarrage = y + '-' + String(x.dem.m).padStart(2, '0') + '-' + String(x.dem.j).padStart(2, '0');
          if (!r) { if (!creer) { ign.push(x.prenom + ' ' + x.nom); continue; } r = await q(db.from('ressources').insert(Object.assign({ nom: x.nom.toUpperCase(), prenom: x.prenom || null, statut: 'actif', source: 'import jours' }, infos)).select('*').single()); S.ressources.push(r); cre++; }
          else if (majI) { if (r.date_demarrage) delete infos.date_demarrage; if (Object.keys(infos).length) { await q(db.from('ressources').update(infos).eq('id', r.id)); Object.assign(r, infos); } }
          Object.keys(x.jours).forEach(function (m) { lots.push({ ressource_id: r.id, mois: y + '-' + String(+m + 1).padStart(2, '0'), jours: x.jours[m] }); });
        }
        for (var k = 0; k < lots.length; k += 500) await q(db.from('jours').upsert(lots.slice(k, k + 500)));
        dlg.close(); toast(lots.length + ' mois importés' + (cre ? ', ' + cre + ' consultants créés' : '') + (ign.length ? ', ignorés : ' + ign.join(', ') : '') + '.'); S.annee = y; rafraichir();
      } catch (er) { b.disabled = false; b.textContent = 'Importer'; erreur(er); }
    });
  });
}

// ---------- 213 jours et IQ7 ----------
var filtreJ = { txt: '', ecm: '' };
PAGES.jours = function () {
  indexJours(); var y = S.annee, ro = !estH(), f = finMois(y);
  var ecms = Array.from(new Set(S.ressources.map(function (r) { return r.ecm || ''; }))).filter(Boolean).sort();
  var l = S.ressources.filter(function (r) { return r.statut === 'actif' && actifEnAnnee(r, y) && (!filtreJ.ecm || r.ecm === filtreJ.ecm) && (!filtreJ.txt || norm(nomR(r) + ' ' + (r.uo || '')).indexOf(norm(filtreJ.txt)) >= 0); })
    .sort(function (a, b) { return (a.ecm || '~').localeCompare(b.ecm || '~') || (a.nom || '').localeCompare(b.nom || ''); })
    .map(function (r) { return { r: r, b: bilan213(r, y) }; });
  var theo = []; for (var m = 0; m < 12; m++) theo.push(ouvresMois(y, m));
  var nbAP = l.filter(function (x) { return x.b.aposerF > 0; }).length;
  var tx = l.filter(function (x) { return x.b.taux != null && !x.r.hors_cdc; });
  page.innerHTML = enTete('Pilotage des ' + S.plafond + ' jours · IQ7', f >= 0 ? 'Situation à fin ' + MOIS_L[f] + ' ' + y : 'Jours travaillés ' + y,
      (f >= 0 && f < 11 ? 'Projection ' + MOIS_L[f + 1] + (f < 10 ? ' – décembre' : '') + ' avec les jours ouvrés STET (lundi de Pentecôte travaillé). ' : '') + 'Objectif proratisé pour les arrivées en cours d\'année ; fermeture STET de ' + nb(S.fermeture) + ' j déduite.',
      '<select id="an" aria-label="Année">' + [y - 1, y, y + 1].map(function (a) { return '<option' + (a === y ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>' + (ro ? '' : '<button class="btn rose" id="impJ">Importer le suivi Excel</button><select id="mremp" aria-label="Mois à pré-remplir"><option value="">Pré-remplir un mois…</option>' + MOIS_L.map(function (n, i) { return '<option value="' + i + '">' + n + ' (' + theo[i] + ' j ouvrés)</option>'; }).join('') + '</select>')) +
    '<div class="kpis"><div class="kpi"><small>Jours ouvrés STET ' + y + '</small><b>' + ouvresAnnee(y) + '</b></div><div class="kpi ' + (nbAP ? 'alerte' : '') + '"><small>Jours à poser</small><b>' + nbAP + '</b><span>consultants concernés</span></div><div class="kpi"><small>IQ7 moyen</small><b>' + (tx.length ? Math.round(tx.reduce(function (a, x) { return a + x.b.taux; }, 0) / tx.length) + ' %' : '—') + '</b><span>' + (f >= 0 ? 'à fin ' + MOIS_L[f] : '') + '</span></div></div>' +
    '<div class="carte"><div class="outils" style="margin-bottom:12px"><input type="search" id="rchj" placeholder="Rechercher un consultant" value="' + h(filtreJ.txt) + '" aria-label="Rechercher"><select id="fecm" aria-label="ECM"><option value="">Tous les ECM</option>' + ecms.map(function (e) { return '<option' + (e === filtreJ.ecm ? ' selected' : '') + '>' + h(e) + '</option>'; }).join('') + '</select></div>' +
    (l.length ? '<div class="defil"><table><thead><tr><th>Consultant</th>' + MOIS.map(function (n, i) { return '<th class="c">' + n + '<br><span style="font-weight:400;opacity:.8">' + theo[i] + '</span></th>'; }).join('') + '<th class="c">Consommé</th><th class="c">Prévu</th><th class="c">Objectif</th><th class="c rose">À poser</th><th class="c rose">Avec fermeture</th><th class="c rose">IQ7</th></tr></thead><tbody>' +
      l.map(function (x) {
        var r = x.r; return '<tr><td><b>' + h(nomR(r)) + '</b><br><span class="muted petit">' + h([r.uo, r.ecm].filter(Boolean).join(' · ')) + '</span></td>' + MOIS.map(function (n, i) {
          var k = y + '-' + String(i + 1).padStart(2, '0'), v = IDX[r.id + '|' + k], o = ouvresMois(y, i, r);
          var ph = (i > f && o) ? o : '';
          if (!o && v == null) return '<td class="c muted">–</td>';
          return '<td class="c">' + (ro ? (v != null ? '<span' + (v < 10 ? ' style="color:#C0392B"' : '') + '>' + nb(v) + '</span>' : '<span class="muted">' + (ph !== '' ? '(' + ph + ')' : '') + '</span>') : '<input class="j' + (v != null && v < 10 ? ' bas' : '') + '" inputmode="decimal" data-r="' + r.id + '" data-m="' + k + '" value="' + (v != null ? String(v).replace('.', ',') : '') + '" placeholder="' + ph + '" aria-label="' + h(nomR(r)) + ' ' + MOIS_L[i] + '">') + '</td>';
        }).join('') + '<td class="c"><b>' + nb(x.b.cons) + '</b></td><td class="c muted">' + nb(x.b.prev) + '</td><td class="c">' + nb(x.b.regle) + (x.b.prorata ? '<br><span class="muted petit">' + (x.b.manuel ? 'particulier' : 'prorata') + '</span>' : '') + '</td><td class="c">' + (x.b.aposer > 0 ? '<b>' + nb(x.b.aposer) + '</b>' : '<span class="muted">–</span>') + '</td><td class="c">' + (x.b.aposerF > 0 ? '<span class="badge b-rose">' + nb(x.b.aposerF) + '</span>' : '<span class="muted">–</span>') + '</td><td class="c">' + (r.hors_cdc ? '<span class="badge b-neutre">Hors CDC</span>' : x.b.taux != null ? '<span class="badge ' + (x.b.taux >= S.seuils.iq7 ? 'b-ok' : 'b-bad') + '">' + x.b.taux + ' %</span>' : '') + (x.b.manquants ? '<br><span class="muted petit">' + x.b.manquants + ' mois non saisi' + (x.b.manquants > 1 ? 's' : '') + '</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="legende"><span>Grisé : jours ouvrés projetés (mois non saisi)</span><span>À poser = consommé + prévu – objectif</span><span>IQ7 = jours travaillés ÷ jours ouvrés depuis janvier ou l\'arrivée · engagement > ' + S.seuils.iq7 + ' %</span></div>'
      : '<p class="vide">Aucun consultant à afficher.' + (ro ? '' : ' Importez votre suivi Excel des jours pour démarrer.') + '</p>') + '</div>';
  $('#an').onchange = function (e) { S.annee = +e.target.value; PAGES.jours(); pastilles(); };
  $('#rchj').addEventListener('input', function (e) { filtreJ.txt = e.target.value; var p = e.target.selectionStart; PAGES.jours(); var i = $('#rchj'); i.focus(); i.setSelectionRange(p, p); });
  $('#fecm').onchange = function (e) { filtreJ.ecm = e.target.value; PAGES.jours(); };
  if (ro) return;
  $('#impJ').onclick = importJours;
  $$('input.j').forEach(function (i) {
    i.addEventListener('change', async function () {
      var t = i.value.trim().replace(',', '.'), rid = i.dataset.r, mo = i.dataset.m;
      try {
        if (t === '') await q(db.from('jours').delete().eq('ressource_id', rid).eq('mois', mo));
        else { var n = Number(t); if (!(n >= 0 && n <= 31)) { toast('Saisissez un nombre de jours entre 0 et 31.', true); i.focus(); return; } await q(db.from('jours').upsert({ ressource_id: rid, mois: mo, jours: n })); }
        S.jours = S.jours.filter(function (j) { return !(j.ressource_id === rid && j.mois === mo); }); if (t !== '') S.jours.push({ ressource_id: rid, mois: mo, jours: Number(t) });
        var foc = document.activeElement && document.activeElement.dataset ? [document.activeElement.dataset.r, document.activeElement.dataset.m] : null;
        PAGES.jours(); pastilles();
        if (foc && foc[0]) { var n2 = $('input.j[data-r="' + foc[0] + '"][data-m="' + foc[1] + '"]'); if (n2) n2.focus(); }
      } catch (er) { erreur(er); }
    });
  });
  $('#mremp').onchange = async function (e) {
    var mi = e.target.value; if (mi === '') return; mi = +mi; var k = y + '-' + String(mi + 1).padStart(2, '0');
    var cibles = S.ressources.filter(function (r) { return r.statut === 'actif' && actifEnAnnee(r, y) && IDX[r.id + '|' + k] == null && ouvresMois(y, mi, r) > 0; });
    if (!cibles.length) { toast('Tous les consultants ont déjà une saisie pour ' + MOIS_L[mi] + '.'); e.target.value = ''; return; }
    if (!(await confirmer('Pré-remplir ' + MOIS_L[mi] + ' ' + y, cibles.length + ' consultants sans saisie recevront les jours ouvrés du mois (au prorata de leurs dates de mission). Corrigez ensuite les absences.', 'Pré-remplir'))) { e.target.value = ''; return; }
    try { await q(db.from('jours').upsert(cibles.map(function (r) { return { ressource_id: r.id, mois: k, jours: ouvresMois(y, mi, r) }; }))); toast('Mois pré-rempli.'); rafraichir(); } catch (er) { erreur(er); }
  };
};

// ---------- Consultations (UO) et propositions ----------
var filtreB = 'ouvert';
PAGES.besoins = function () {
  var id = location.hash.split('besoins-')[1]; if (id && parId(S.besoins, id)) return ficheBesoin(parId(S.besoins, id));
  var l = S.besoins.filter(function (b) { return filtreB === 'tous' || b.statut === filtreB || (filtreB === 'cloture' && ['pourvu', 'perdu', 'annule'].indexOf(b.statut) >= 0); });
  var env = S.pos.filter(function (p) { return p.statut !== 'a_envoyer'; });
  var an = new Date(new Date().getFullYear(), 0, 1);
  var envAn = env.filter(function (p) { return p.envoye_le && dt(p.envoye_le) >= an; });
  var val = envAn.filter(function (p) { return p.statut === 'retenu'; }).length;
  page.innerHTML = enTete('Mouvements CDC', 'Consultations et propositions', 'Demandes d\'UO émises par STET, solutions envoyées, présentations et KPI IQ1, IQ3, IQ4, IQ5.', '<button class="btn" id="nb">Nouvelle consultation</button>') +
    '<div class="kpis"><div class="kpi"><small>Consultations en cours</small><b>' + S.besoins.filter(function (b) { return b.statut === 'ouvert'; }).length + '</b></div><div class="kpi"><small>Solutions envoyées ' + new Date().getFullYear() + '</small><b>' + envAn.length + '</b></div><div class="kpi"><small>Validées</small><b>' + val + '</b><span>' + (envAn.length ? Math.round(100 * val / envAn.length) + ' % des propositions' : '') + '</span></div><div class="kpi"><small>Refusées</small><b>' + envAn.filter(function (p) { return p.statut === 'refuse'; }).length + '</b></div></div>' +
    '<div class="carte"><div class="outils" style="margin-bottom:12px"><select id="fb" aria-label="État"><option value="ouvert">En cours</option><option value="suspendu">Suspendues</option><option value="cloture">Clôturées</option><option value="tous">Toutes</option></select></div>' +
    (l.length ? '<div class="defil"><table><thead><tr><th>Num UO</th><th>Consultation</th><th>Réf. Oalia</th><th>Séniorité</th><th>Prescripteur</th><th class="c">Émission</th><th class="c">Propositions</th><th>Dernier état</th><th>État</th></tr></thead><tbody>' +
      l.map(function (b) { var p = posDe(b.id).filter(function (x) { return x.statut !== 'a_envoyer'; }); var der = p[p.length - 1];
        return '<tr class="clic" data-id="' + b.id + '"><td><b>' + h(b.num_uo || '') + '</b></td><td><b>' + h(b.specificite || b.titre) + '</b><br><span class="muted petit">' + h(b.typologie || '') + (b.remplacement_de ? ' · remplacement de ' + h(nomR(parId(S.ressources, b.remplacement_de))) : '') + '</span></td><td>' + h(b.ref_oalia || '') + '</td><td>' + h(b.seniorite || '') + '</td><td>' + h(b.demandeur || '') + '</td><td class="c">' + fd(b.date_ouverture) + '</td><td class="c">' + p.length + '</td><td>' + (der ? h(der.candidat) + ' ' + badge(ST_POS, der.statut) : '<span class="muted">—</span>') + '</td><td>' + badge(ST_BESOIN, b.statut) + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : '<p class="vide">Aucune consultation.</p>') + '</div>';
  $('#fb').value = filtreB; $('#fb').onchange = function (e) { filtreB = e.target.value; PAGES.besoins(); };
  $$('tr[data-id]').forEach(function (tr) { tr.addEventListener('click', function () { location.hash = 'besoins-' + tr.dataset.id; }); });
  $('#nb').onclick = function () { editerBesoin(null); };
};
function editerBesoin(b, defaut) {
  b = b || Object.assign({ statut: 'ouvert', priorite: 'normale', date_ouverture: iso(aujourdhui()) }, defaut || {});
  ouvrir('<form method="dialog"><h2>' + (b.id ? 'Modifier la consultation' : 'Nouvelle consultation (demande d\'UO)') + '</h2>' +
    '<div class="ligne">' + champ(b, 'num_uo', 'Num UO') + champ(b, 'ref_oalia', 'Référence Oalia') + champ(b, 'date_ouverture', 'Date d\'émission', 'date') + '</div>' +
    champ(b, 'titre', 'Intitulé *') +
    '<div class="ligne">' + champ(b, 'typologie', 'Typologie d\'UO') + champ(b, 'seniorite', 'Séniorité') + champ(b, 'specificite', 'Spécificité') + '</div>' +
    '<div class="ligne">' + champ(b, 'demandeur', 'Prescripteur') + champ(b, 'equipe_stet', 'Équipe STET') + champ(b, 'date_souhaitee', 'Démarrage souhaité', 'date') + '</div>' +
    '<div class="ligne"><label class="f">Priorité<select name="priorite"><option value="haute">Haute</option><option value="normale">Normale</option><option value="basse">Basse</option></select></label>' + (estH() ? '<label class="f">État<select name="statut">' + Object.keys(ST_BESOIN).map(function (k) { return '<option value="' + k + '">' + ST_BESOIN[k][0] + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
    '<label class="f">Description<textarea name="description">' + h(b.description || '') + '</textarea></label>' +
    (estH() ? '<label class="f">Point de suivi (repris dans le compte rendu du COMOP)<textarea name="suivi">' + h(b.suivi || '') + '</textarea></label>' : '') +
    '<div class="pied">' + (b.id && estH() ? '<button class="btn danger" type="button" id="suppr" style="margin-right:auto">Supprimer</button>' : '') + '<button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>', function (d) {
    $('[name=priorite]', d).value = b.priorite; if ($('[name=statut]', d)) $('[name=statut]', d).value = b.statut;
    $('form', d).addEventListener('submit', async function (e) {
      e.preventDefault(); var v = valeurs(e.target); if (!v.titre) v.titre = [v.typologie, v.specificite].filter(Boolean).join(' · ') || null;
      if (!v.titre) { toast('L\'intitulé est obligatoire.', true); return; }
      if (!v.date_ouverture) v.date_ouverture = iso(aujourdhui());
      if (b.remplacement_de) v.remplacement_de = b.remplacement_de;
      try {
        var id = b.id;
        if (id) await q(db.from('besoins').update(v).eq('id', id));
        else { id = (await q(db.from('besoins').insert(v).select('id').single())).id; if (b.remplacement_de) await q(db.from('ressources').update({ rempl_statut: 'besoin_ouvert', rempl_besoin_id: id }).eq('id', b.remplacement_de)); }
        dlg.close(); toast('Consultation enregistrée.'); await charger(); location.hash = 'besoins-' + id; aller();
      } catch (er) { erreur(er); }
    });
    var s = $('#suppr', d); if (s) s.onclick = async function () { dlg.close(); if (await confirmer('Supprimer cette consultation ?', 'Les propositions et CV associés seront aussi supprimés.', 'Supprimer')) { try { await q(db.from('besoins').delete().eq('id', b.id)); location.hash = 'besoins'; rafraichir(); } catch (er) { erreur(er); } } };
  });
}
function ficheBesoin(b) {
  var p = posDe(b.id), H = estH();
  page.innerHTML = '<p><a href="#besoins">← Toutes les consultations</a></p>' + enTete([b.num_uo, b.ref_oalia].filter(Boolean).join(' · ') || 'Consultation', b.specificite || b.titre, h([b.typologie, b.seniorite, b.demandeur && 'Prescripteur : ' + b.demandeur, 'émise le ' + fd(b.date_ouverture)].filter(Boolean).join(' · ')), badge(ST_BESOIN, b.statut) + ' ' + badge(PRIO, b.priorite) + (H ? ' <button class="btn sec" id="mod">Modifier</button>' : '')) +
    ((b.description || (b.suivi && H)) ? '<div class="carte">' + (b.description ? '<p style="white-space:pre-wrap;margin:0">' + h(b.description) + '</p>' : '') + (b.suivi && H ? '<p style="white-space:pre-wrap;margin:' + (b.description ? '12px' : '0') + ' 0 0"><b>Suivi :</b> ' + h(b.suivi) + '</p>' : '') + '</div>' : '') +
    '<div class="carte"><div class="entete" style="margin-bottom:10px;align-items:center"><h2 style="margin:0">Propositions</h2>' + (H ? '<button class="btn" id="ac">Ajouter une proposition</button>' : '') + '</div>' +
    (p.length ? '<div class="defil"><table><thead><tr><th>Candidat</th><th class="c">Envoi</th><th class="c">Retour prescr.</th><th class="c">Go / NoGo</th><th class="c">Présentation</th><th class="c">Retour entretien</th><th>État</th><th class="c">IQ1</th><th class="c">IQ3</th><th class="c">IQ4</th><th class="c">IQ5</th><th></th></tr></thead><tbody>' + p.map(function (x) {
      var k = kpis(x);
      return '<tr><td><b>' + h(x.candidat) + '</b>' + (x.cv_chemin ? ' <button class="btn sec petit" data-cv="' + h(x.cv_chemin) + '">CV</button>' : '') + (x.retour_stet ? '<br><span class="muted petit">STET : ' + h(x.retour_stet) + '</span>' : '') + (x.commentaire && H ? '<br><span class="muted petit">' + h(x.commentaire) + '</span>' : '') + '</td><td class="c">' + fd(x.envoye_le) + '</td><td class="c">' + fd(x.date_retour_prescripteur) + '</td><td class="c">' + (x.go_nogo === 'go' ? 'CV conforme' : x.go_nogo === 'nogo' ? 'CV non conforme' : '') + '</td><td class="c">' + h(fdt(x.presentation_le)) + '</td><td class="c">' + fd(x.date_retour_entretien) + '</td><td>' + badge(ST_POS, x.statut) + (x.date_debut_mission ? '<br><span class="petit" style="color:var(--ok)">démarre le ' + fd(x.date_debut_mission) + '</span>' : '') + '</td><td class="c">' + iqHtml(k.iq1, 'iq1') + '</td><td class="c">' + iqHtml(k.iq3, 'iq3') + '</td><td class="c">' + iqHtml(k.iq4, 'iq4') + '</td><td class="c">' + iqHtml(k.iq5, 'iq5', k.iq5ok) + '</td><td style="white-space:nowrap">' +
        (H ? '<button class="btn sec petit" data-ed="' + x.id + '">Modifier</button>' : '') + (!H && ['cv_envoye', 'presentation'].indexOf(x.statut) >= 0 ? '<button class="btn rose petit" data-ret="' + x.id + '">Donner mon retour</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div><div class="legende"><span>Jours ouvrés · vert si l\'engagement est tenu</span><span>IQ1 : émission → envoi, ≤ ' + S.seuils.iq1 + ' j</span><span>IQ3 : envoi → retour du prescripteur, ≤ ' + S.seuils.iq3 + ' j</span><span>IQ4 : présentation → Go / NoGo, ≤ ' + S.seuils.iq4 + ' j (24 h)</span><span>IQ5 : Go → début de mission, ≤ 1 mois</span></div>' : '<p class="vide">Aucune proposition pour l\'instant.</p>') + '</div>';
  if (H) { $('#mod').onclick = function () { editerBesoin(b); }; $('#ac').onclick = function () { editerCandidat(b, null); }; }
  $$('[data-ed]').forEach(function (bt) { bt.onclick = function () { editerCandidat(b, parId(S.pos, bt.dataset.ed)); }; });
  $$('[data-ret]').forEach(function (bt) { bt.onclick = function () { retourStet(parId(S.pos, bt.dataset.ret)); }; });
  $$('[data-cv]').forEach(function (bt) { bt.onclick = async function () { try { var r = await q(db.storage.from('cv').createSignedUrl(bt.dataset.cv, 300)); window.open(r.signedUrl, '_blank', 'noopener'); } catch (er) { erreur(er); } }; });
}
function editerCandidat(b, x) {
  x = x || { statut: 'a_envoyer', go_nogo: '' };
  var dtl = x.presentation_le ? new Date(new Date(x.presentation_le) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  var k = x.id ? kpis(Object.assign({}, x, { iq1: null, iq3: null, iq4: null, iq5: null })) : {};
  var iqc = function (n) { return '<label class="f">' + n.toUpperCase() + '<input name="' + n + '" type="number" step="1" min="0" value="' + h(x[n] == null ? '' : x[n]) + '" placeholder="' + (k[n] == null ? 'auto' : 'auto : ' + k[n]) + '"></label>'; };
  ouvrir('<form method="dialog"><h2>' + (x.id ? h(x.candidat) : 'Nouvelle proposition') + '</h2><p class="muted" style="margin:0">' + h(libBesoin(b) || b.titre) + ' · STET ne voit la proposition qu\'à partir de l\'envoi de la solution.</p>' +
    '<div class="ligne">' + champ(x, 'candidat', 'Candidat *') + '<label class="f">État<select name="statut">' + Object.keys(ST_POS).map(function (kk) { return '<option value="' + kk + '">' + ST_POS[kk][0] + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="ligne">' + champ(x, 'envoye_le', 'Envoi de la solution', 'date') + champ(x, 'date_retour_prescripteur', 'Retour du prescripteur', 'date') + '<label class="f">Go / NoGo<select name="go_nogo"><option value="">—</option><option value="go">CV conforme</option><option value="nogo">CV non conforme</option></select></label></div>' +
    '<div class="ligne"><label class="f">Présentation du profil<input name="presentation_le" type="datetime-local" value="' + h(dtl) + '"></label>' + champ(x, 'date_retour_entretien', 'Retour après entretien', 'date') + champ(x, 'date_debut_mission', 'Début de mission', 'date') + '</div>' +
    '<label class="f">CV (PDF ou Word)' + (x.cv_chemin ? ' <span class="muted" style="font-weight:400">— un CV est déjà joint, un nouveau fichier le remplace</span>' : '') + '<input type="file" id="fcv" accept=".pdf,.doc,.docx"></label>' +
    champ(x, 'retour_stet', 'Retour STET') +
    '<label class="f">Commentaire interne Harington<textarea name="commentaire">' + h(x.commentaire || '') + '</textarea></label>' +
    '<fieldset><legend>KPI (jours ouvrés) — laisser vide pour le calcul automatique</legend><div class="ligne">' + iqc('iq1') + iqc('iq3') + iqc('iq4') + iqc('iq5') + '</div></fieldset>' +
    '<div class="pied">' + (x.id ? '<button class="btn danger" type="button" id="suppr" style="margin-right:auto">Supprimer</button>' : '') + '<button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>', function (d) {
    $('[name=statut]', d).value = x.statut; $('[name=go_nogo]', d).value = x.go_nogo || '';
    $('[name=statut]', d).addEventListener('change', function (e) { var env = $('[name=envoye_le]', d); if (e.target.value !== 'a_envoyer' && !env.value) env.value = iso(aujourdhui()); });
    $('form', d).addEventListener('submit', async function (e) {
      e.preventDefault(); var v = valeurs(e.target); if (!v.candidat) { toast('Le nom du candidat est obligatoire.', true); return; }
      if (v.presentation_le) v.presentation_le = new Date(v.presentation_le).toISOString();
      if (v.statut !== 'a_envoyer' && !v.envoye_le) v.envoye_le = iso(aujourdhui());
      v.go_nogo = v.go_nogo || '';
      v.besoin_id = b.id;
      var btn = $('[type=submit]', d); btn.disabled = true;
      try {
        var f = $('#fcv', d).files[0];
        if (f) { if (f.size > 15 * 1048576) throw new Error('CV trop lourd (15 Mo maximum).'); var ch = b.id + '/' + Date.now() + '-' + norm(f.name.replace(/\.[^.]+$/, '')).replace(/ /g, '-').slice(0, 60) + (f.name.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase(); await q(db.storage.from('cv').upload(ch, f, { contentType: f.type || 'application/octet-stream' })); if (x.cv_chemin) await db.storage.from('cv').remove([x.cv_chemin]); v.cv_chemin = ch; }
        if (x.id) await q(db.from('positionnements').update(v).eq('id', x.id)); else await q(db.from('positionnements').insert(v));
        dlg.close();
        if (v.statut === 'retenu' && b.statut === 'ouvert' && (await confirmer('Consultation pourvue ?', 'Clôturer la consultation « ' + (libBesoin(b) || b.titre) + ' » comme pourvue ?', 'Oui, clôturer'))) { await q(db.from('besoins').update({ statut: 'pourvu' }).eq('id', b.id)); if (b.remplacement_de) await q(db.from('ressources').update({ rempl_statut: 'remplacant_identifie', rempl_remplacant: v.candidat, rempl_demarrage: v.date_debut_mission || null }).eq('id', b.remplacement_de)); }
        toast('Proposition enregistrée.'); rafraichir();
      } catch (er) { btn.disabled = false; erreur(er); }
    });
    var s = $('#suppr', d); if (s) s.onclick = async function () { dlg.close(); if (await confirmer('Supprimer ' + x.candidat + ' ?', 'La proposition et son CV seront supprimés.', 'Supprimer')) { try { if (x.cv_chemin) await db.storage.from('cv').remove([x.cv_chemin]); await q(db.from('positionnements').delete().eq('id', x.id)); rafraichir(); } catch (er) { erreur(er); } } };
  });
}
function retourStet(x) {
  ouvrir('<form method="dialog"><h2>Votre retour sur ' + h(x.candidat) + '</h2><label class="f">Décision<select name="d"><option value="presentation">Je souhaite le rencontrer</option><option value="retenu">Candidat retenu</option><option value="refuse">Candidat non retenu</option></select></label><label class="f">Commentaire<textarea name="c">' + h(x.retour_stet || '') + '</textarea></label><div class="pied"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Envoyer mon retour</button></div></form>', function (d) {
    $('form', d).addEventListener('submit', async function (e) { e.preventDefault(); try { await q(db.rpc('retour_candidat', { p_id: x.id, p_decision: $('[name=d]', d).value, p_commentaire: $('[name=c]', d).value })); dlg.close(); toast('Retour enregistré, merci.'); rafraichir(); } catch (er) { erreur(er); } });
  });
}

// ---------- Règle des 3 ans ----------
var horizonR = 12;
PAGES.remplacements = function () {
  var H = estH();
  var l = S.ressources.filter(function (r) { var e = echeance3(r); return r.statut === 'actif' && !r.hors_cdc && e && e.reste <= horizonR * 30.4; }).sort(function (a, b) { return echeance3(a).sortie - echeance3(b).sortie; });
  var sansDate = S.ressources.filter(function (r) { return r.statut === 'actif' && !r.hors_cdc && !r.date_demarrage && !r.date_sortie; }).length;
  page.innerHTML = enTete('Anticipation des sorties', 'Règle des 3 ans', 'Sortie en fin juin ou fin décembre qui suit les 3 ans de mission, ajustable au cas par cas.', '<label class="chk">Horizon <select id="hz"><option value="6">6 mois</option><option value="12">12 mois</option><option value="18">18 mois</option><option value="24">24 mois</option></select></label>') +
    (sansDate ? '<p class="carte" style="background:var(--warnbg);border-color:#F0D9A8">' + sansDate + ' consultant' + (sansDate > 1 ? 's' : '') + ' en mission sans date d\'entrée : pas de règle des 3 ans possible. Complétez-les dans <a href="#ressources">Ressources</a>.</p>' : '') +
    '<div class="carte">' + (l.length ? '<div class="defil"><table><thead><tr><th>Collaborateur</th><th>ECM</th><th>Profil</th><th class="c">Entrée</th><th>Sortie</th><th>Remplacement</th><th>Remplaçant · démarrage</th><th>Commentaire</th>' + (H ? '<th></th>' : '') + '</tr></thead><tbody>' +
      l.map(function (r) { var e = echeance3(r), n = niveau3(r), b = r.rempl_besoin_id && parId(S.besoins, r.rempl_besoin_id);
        return '<tr><td><b>' + h(nomR(r)) + '</b><br><span class="muted petit">' + h(r.uo || '') + '</span></td><td>' + h(r.ecm || '') + '</td><td>' + h(r.profil || '') + '</td><td class="c">' + fd(r.date_demarrage) + '</td><td><span class="petit"><b>' + h(libSortie(e)) + '</b>' + (e.modifiee ? ' (ajustée)' : '') + '</span> <span class="badge ' + n.cls + '">' + h(n.txt) + '</span>' + (H ? '<br><input type="date" data-sd="' + r.id + '" value="' + h(r.date_sortie || '') + '" title="Date de sortie ajustée (vide = règle)" aria-label="Date de sortie ajustée" style="min-height:30px;margin-top:4px">' : '') + '</td><td>' + (H ? '<select data-rs="' + r.id + '" aria-label="Remplacement">' + Object.keys(ST_REMPL).map(function (k) { return '<option value="' + k + '"' + ((r.rempl_statut || '') === k ? ' selected' : '') + '>' + ST_REMPL[k][0] + '</option>'; }).join('') + '</select>' : badge(ST_REMPL, r.rempl_statut || '')) + (b ? '<br><a class="petit" href="#besoins-' + b.id + '">' + h(libBesoin(b) || b.titre) + '</a>' : '') + '</td><td>' + (H ? '<input type="text" data-rp="' + r.id + '" value="' + h(r.rempl_remplacant || '') + '" placeholder="Remplaçant" aria-label="Remplaçant" style="width:140px"> <input type="date" data-rd="' + r.id + '" value="' + h(r.rempl_demarrage || '') + '" aria-label="Démarrage du remplaçant" style="min-height:30px">' : h([r.rempl_remplacant, fd(r.rempl_demarrage)].filter(Boolean).join(' · '))) + '</td><td>' + (H ? '<input type="text" data-rc="' + r.id + '" value="' + h(r.rempl_commentaire || '') + '" aria-label="Commentaire" style="min-width:160px">' : h(r.rempl_commentaire || '')) + '</td>' + (H ? '<td>' + (b || REMPL_REGLE[r.rempl_statut] ? '' : '<button class="btn rose petit" data-ob="' + r.id + '">Ouvrir la consultation</button>') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>'
      : '<p class="vide">Aucune sortie dans les ' + horizonR + ' prochains mois.</p>') + '</div>';
  $('#hz').value = horizonR; $('#hz').onchange = function (e) { horizonR = +e.target.value; PAGES.remplacements(); };
  if (!H) return;
  function maj(attr, col, conv) { $$('[' + attr + ']').forEach(function (s) { s.onchange = async function () { var id = s.getAttribute(attr), v = conv ? conv(s.value) : s.value; try { var o = {}; o[col] = v; await q(db.from('ressources').update(o).eq('id', id)); parId(S.ressources, id)[col] = v; toast('Enregistré.'); if (col === 'rempl_statut' || col === 'date_sortie') { PAGES.remplacements(); pastilles(); } } catch (er) { erreur(er); } }; }); }
  var vide = function (v) { return v.trim() || null; };
  maj('data-rs', 'rempl_statut'); maj('data-rc', 'rempl_commentaire', vide); maj('data-rp', 'rempl_remplacant', vide); maj('data-rd', 'rempl_demarrage', vide); maj('data-sd', 'date_sortie', vide);
  $$('[data-ob]').forEach(function (bt) { bt.onclick = function () { var r = parId(S.ressources, bt.dataset.ob), e = echeance3(r); editerBesoin(null, { titre: 'Remplacement de ' + nomR(r) + (r.profil ? ' — ' + r.profil : ''), num_uo: r.uo, typologie: r.profil, demandeur: r.ecm, date_souhaitee: iso(new Date(e.sortie.getTime() - 30 * 86400000)), priorite: e.reste <= 90 ? 'haute' : 'normale', remplacement_de: r.id, description: nomR(r) + ' sort le ' + fd(iso(e.sortie)) + ' (règle des 3 ans). Prévoir un mois de passation.' }); }; });
};

// ---------- TJM ----------
var anneeTjm = null;
function eur(n) { return n == null || n === '' ? '' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' €'; }
function pct(n) { return n == null || !isFinite(n) ? '' : (n > 0 ? '+' : '') + (Math.round(n * 1000) / 10).toLocaleString('fr-FR') + ' %'; }
PAGES.tjm = function () {
  var annees = Array.from(new Set(S.tjm.map(function (t) { return t.annee; }))).sort();
  if (!anneeTjm) anneeTjm = annees.length ? annees[annees.length - 1] : new Date().getFullYear() + 1;
  var y = anneeTjm, H = estH();
  var T = {}; S.tjm.forEach(function (t) { if (t.annee === y) T[t.ressource_id] = t; });
  var res = S.ressources.filter(function (r) { return r.statut === 'actif' || T[r.id]; });
  var groupes = {}; res.forEach(function (r) { var k = (r.hors_cdc ? '2' : '1') + '|' + (r.ecm || 'Sans ECM'); (groupes[k] = groupes[k] || []).push(r); });
  var cles = Object.keys(groupes).sort();
  var cdc = res.filter(function (r) { return !r.hors_cdc && T[r.id] && T[r.id].tjm_actuel != null; });
  var moyA = cdc.length ? cdc.reduce(function (a, r) { return a + Number(T[r.id].tjm_actuel); }, 0) / cdc.length : null;
  var avecC = res.filter(function (r) { return T[r.id] && T[r.id].tjm_cible != null && T[r.id].tjm_actuel != null; });
  var sa = avecC.reduce(function (a, r) { return a + Number(T[r.id].tjm_actuel); }, 0), sc = avecC.reduce(function (a, r) { return a + Number(T[r.id].tjm_cible); }, 0);
  var sous = cdc.filter(function (r) { return T[r.id].tjm_grille != null && Number(T[r.id].tjm_actuel) < Number(T[r.id].tjm_grille); }).length;
  var inp = function (r, k, v, w) { return H ? '<input type="' + (k === 'statut_collab' ? 'text' : 'number') + '" data-t="' + r.id + '" data-k="' + k + '" value="' + h(v == null ? '' : v) + '" style="width:' + (w || 84) + 'px;min-height:30px;text-align:' + (k === 'statut_collab' ? 'left' : 'right') + '" aria-label="' + k + ' ' + h(nomR(r)) + '"' + (k === 'statut_collab' ? ' list="statuts"' : ' step="1" min="0"') + '>' : h(k === 'statut_collab' ? (v || '') : eur(v)); };
  page.innerHTML = enTete('Tarification', 'TJM ' + y, 'TJM actuels, grille du centre de compétences et cibles de renégociation.', '<select id="anT" aria-label="Année">' + (annees.length ? annees : [y]).concat([y + 1]).filter(function (a, i, t) { return t.indexOf(a) === i; }).map(function (a) { return '<option' + (a === y ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>') +
    '<div class="kpis"><div class="kpi"><small>TJM moyen actuel (CDC)</small><b>' + (moyA ? eur(Math.round(moyA)) : '—') + '</b><span>' + cdc.length + ' consultants</span></div><div class="kpi"><small>Sous la grille CDC</small><b>' + sous + '</b><span>TJM actuel inférieur à la grille</span></div><div class="kpi"><small>Cibles ' + y + ' fixées</small><b>' + avecC.length + '</b><span>' + (sa ? 'hausse moyenne ' + pct((sc - sa) / sa) : '') + '</span></div><div class="kpi"><small>Gain journalier visé</small><b>' + (sa ? eur(sc - sa) : '—') + '</b><span>somme des hausses de TJM</span></div></div>' +
    '<datalist id="statuts"><option value="Indépendant"><option value="Interne"></datalist>' +
    '<div class="carte"><div class="defil"><table><thead><tr><th>Consultant</th><th>UO</th><th>Statut</th><th class="c">TJM actuel</th><th class="c">Grille CDC</th><th class="c">Écart à la grille</th><th class="c rose">Cible ' + y + '</th><th class="c rose">Hausse</th></tr></thead><tbody>' +
    cles.map(function (k) {
      var ecm = k.split('|')[1], hors = k[0] === '2';
      return '<tr><td colspan="8" style="background:var(--alt);font-weight:700;color:var(--navy)">' + h(ecm) + (hors ? ' <span class="badge b-neutre">Hors CDC</span>' : '') + '</td></tr>' + groupes[k].sort(function (a, b) { return (a.nom || '').localeCompare(b.nom || ''); }).map(function (r) {
        var t = T[r.id] || {}, a = t.tjm_actuel != null ? Number(t.tjm_actuel) : null, g = t.tjm_grille != null ? Number(t.tjm_grille) : null, c = t.tjm_cible != null ? Number(t.tjm_cible) : null;
        var ec = a != null && g != null ? a - g : null;
        return '<tr><td><b>' + h(nomR(r)) + '</b></td><td>' + (r.hors_cdc ? '<span class="muted">hors CDC</span>' : h(r.uo || '')) + '</td><td>' + inp(r, 'statut_collab', t.statut_collab, 135) + '</td><td class="c">' + inp(r, 'tjm_actuel', a) + '</td><td class="c">' + (r.hors_cdc && g == null && !H ? '<span class="muted">hors grille</span>' : inp(r, 'tjm_grille', g)) + '</td><td class="c">' + (ec == null ? '' : '<span class="badge ' + (ec < 0 ? 'b-warn' : 'b-ok') + '">' + (ec > 0 ? '+' : '') + nb(ec, 0) + ' €</span>') + '</td><td class="c">' + inp(r, 'tjm_cible', c) + '</td><td class="c">' + (c != null && a ? '<b>' + pct((c - a) / a) + '</b>' : '') + '</td></tr>';
      }).join('');
    }).join('') + '</tbody></table></div><div class="legende"><span>Écart à la grille = TJM actuel – grille CDC (orange : sous la grille)</span><span>Hausse = (cible – actuel) ÷ actuel</span></div></div>';
  $('#anT').onchange = function (e) { anneeTjm = +e.target.value; PAGES.tjm(); };
  if (!H) return;
  $$('[data-t]').forEach(function (i) {
    i.addEventListener('change', async function () {
      var rid = i.dataset.t, k = i.dataset.k, v = i.value.trim();
      var o = { ressource_id: rid, annee: y, maj_le: new Date().toISOString() }; o[k] = v === '' ? null : (k === 'statut_collab' ? v : Number(v));
      var ex = S.tjm.find(function (t) { return t.ressource_id === rid && t.annee === y; });
      try {
        if (ex) { var u = {}; u[k] = o[k]; u.maj_le = o.maj_le; await q(db.from('tjm').update(u).eq('ressource_id', rid).eq('annee', y)); ex[k] = o[k]; }
        else { await q(db.from('tjm').insert(o)); S.tjm.push(o); }
        toast('Enregistré.'); var f = [rid, k]; PAGES.tjm(); var n = $('[data-t="' + f[0] + '"][data-k="' + f[1] + '"]'); if (n) n.focus();
      } catch (er) { erreur(er); }
    });
  });
};

// ---------- COMOP ----------
function photoIndicateurs(dateComop, depuis) {
  indexJours();
  var y = dt(dateComop).getFullYear(), dd = depuis ? dt(depuis) : null, f = finMois(y);
  // Propositions envoyées : sur une consultation en cours, ou avec une étape depuis le dernier COMOP
  var props = S.pos.filter(function (p) {
    if (p.statut === 'a_envoyer') return false; var b = parId(S.besoins, p.besoin_id) || {};
    if (!dd) return true;
    return b.statut === 'ouvert' || [p.envoye_le, p.date_retour_prescripteur, p.date_retour_entretien, p.date_debut_mission, p.presentation_le && iso(new Date(p.presentation_le))].some(function (x) { return x && dt(x) > dd; });
  });
  var ordreB = {}; S.besoins.slice().reverse().forEach(function (b, i) { ordreB[b.id] = i; });
  props.sort(function (a, b) { return (ordreB[a.besoin_id] - ordreB[b.besoin_id]) || (String(a.envoye_le || '') < String(b.envoye_le || '') ? -1 : 1); });
  var lignesP = props.map(function (p) {
    var b = parId(S.besoins, p.besoin_id) || {}, k = kpis(p);
    return { besoin_id: b.id, num_uo: b.num_uo || '', candidat: p.candidat, ref: b.ref_oalia || '', typologie: b.typologie || b.titre || '', seniorite: b.seniorite || '', specificite: b.specificite || '', prescripteur: b.demandeur || '', emission: b.date_ouverture, envoi: p.envoye_le, retour: p.date_retour_prescripteur, gonogo: p.go_nogo === 'go' ? 'CV conforme' : p.go_nogo === 'nogo' ? 'CV non conforme' : '', presentation: p.presentation_le ? iso(new Date(p.presentation_le)) : null, retour_entretien: p.date_retour_entretien, etat_har: ETAT_HAR[p.statut] || '', etat_stet: b.statut === 'ouvert' ? 'En cours' : b.statut === 'suspendu' ? 'Suspendu' : 'Clôturé', debut_mission: p.date_debut_mission, iq1: k.iq1, iq3: k.iq3, iq4: k.iq4, iq5: k.iq5, iq5_ok: k.iq5ok };
  });
  var bs = Array.from(new Set(lignesP.map(function (x) { return x.besoin_id; }))).map(function (id) { return parId(S.besoins, id); }).filter(Boolean);
  var refusParB = {}; lignesP.forEach(function (x) { if (x.etat_har === 'Refusé') refusParB[x.besoin_id] = (refusParB[x.besoin_id] || 0) + 1; });
  var topRefus = Object.keys(refusParB).sort(function (a, b) { return refusParB[b] - refusParB[a]; }).slice(0, 2).map(function (id) { var b = parId(S.besoins, id) || {}; return 'la consultation ' + (b.specificite || b.typologie || b.titre); });
  // IQ7
  var actifs = S.ressources.filter(function (r) { return actifEnAnnee(r, y) && (r.statut === 'actif' || (r.date_fin && dt(r.date_fin).getFullYear() === y)); }).sort(function (a, b) { return (a.nom || '').localeCompare(b.nom || ''); });
  var lignesI7 = actifs.filter(function (r) { return !r.hors_cdc; }).map(function (r, i) {
    var bl = bilan213(r, y), dd2 = dt(r.date_demarrage), avant = dd2 && dd2.getFullYear() === y ? Math.min(dd2.getMonth(), f + 1) : 0;
    var j = []; for (var m = 0; m <= f; m++) { var v = IDX[cle(r, y, m)]; j.push(v == null ? null : v); }
    return { num: i + 1, uo: r.uo || '', nom: (r.nom || '').toUpperCase(), prenom: r.prenom || '', ecm: r.ecm || '', jours: j, demarrage: avant > 0 ? { avant: avant, libelle: fd(r.date_demarrage).slice(0, 5) } : null, taux: bl.taux };
  });
  // 213 jours par équipe (ECM)
  var parEcm = {};
  actifs.filter(function (r) { return r.statut === 'actif'; }).forEach(function (r) { var bl = bilan213(r, y), e = r.ecm || 'Sans ECM'; (parEcm[e] = parEcm[e] || []).push({ nom: nomR(r), consomme: bl.cons, previsionnel: bl.prev, regle: bl.regle, aposer: bl.aposer, aposer_fermeture: bl.aposerF, prorata: bl.prorata }); });
  var equipes = Object.keys(parEcm).sort(function (a, b) { return parEcm[b].length - parEcm[a].length; }).map(function (e) { return { ecm: e.split(/\s+/)[0], ecm_complet: e, lignes: parEcm[e] }; });
  // Règle des 3 ans : sorties des 12 prochains mois
  var LIB = { effectue: 'Remplacement effectué', prolongee: 'Mission prolongée', pas_de_remplacement: 'Pas de remplacement', en_reflexion: 'En réflexion', besoin_ouvert: 'Consultation ouverte', remplacant_identifie: 'Remplaçant identifié', a_lancer: 'Remplacement à lancer', '': 'Remplacement à traiter' };
  var rempl = S.ressources.filter(function (r) { var e = echeance3(r); return r.statut === 'actif' && !r.hors_cdc && e && e.reste <= 366; }).sort(function (a, b) { return echeance3(a).sortie - echeance3(b).sortie; }).map(function (r) {
    var e = echeance3(r), st = r.rempl_statut || '';
    var det = st === 'pas_de_remplacement' ? 'non envisagé par la STET' : [r.rempl_remplacant, r.rempl_demarrage ? 'démarrage ' + fd(r.rempl_demarrage) : ''].filter(Boolean).join(' · ');
    if (r.rempl_commentaire) det = det ? det + ' · ' + r.rempl_commentaire : r.rempl_commentaire;
    return { nom: nomR(r), ecm: r.ecm || '', profil: r.profil || '', entree: r.date_demarrage, sortie_libelle: libSortie(e), sortie_modifiee: e.modifiee, statut: st, statut_libelle: LIB[st], detail: det };
  });
  var prec = S.comops.filter(function (c) { return c.date_comop < dateComop; })[0];
  var derniere = rempl.length ? rempl[rempl.length - 1].sortie_libelle : '';
  return {
    v: 2, le: new Date().toISOString(), date: dateComop, depuis: depuis || null, plafond: S.plafond, fermeture: S.fermeture, seuils: S.seuils,
    horizon: derniere.replace(/^Fin juin/, 'fin juin').replace(/^Décembre/, 'décembre'),
    effectif: S.ressources.filter(function (r) { return r.statut === 'actif' && !r.hors_cdc; }).length,
    actions_prec: prec ? (prec.actions || []) : [],
    propositions: lignesP,
    consultations: { total: bs.length, en_cours: bs.filter(function (b) { return b.statut === 'ouvert'; }).length, cloture: bs.filter(function (b) { return b.statut !== 'ouvert'; }).length },
    solutions: { total: lignesP.length, validees: lignesP.filter(function (x) { return x.etat_har === 'Validé'; }).length, en_cours: lignesP.filter(function (x) { return x.etat_har === 'En cours'; }).length, refusees: lignesP.filter(function (x) { return x.etat_har === 'Refusé'; }).length, annulees: lignesP.filter(function (x) { return x.etat_har === 'Annulé'; }).length },
    refus_par: topRefus.join(' et '),
    iq7: { fin: f >= 0 ? MOIS[f].toLowerCase() : '', finLong: f >= 0 ? MOIS_L[f] : '', mois: MOIS.slice(0, f + 1), lignes: lignesI7 },
    j213: { fin: f >= 0 ? MOIS_L[f] + ' ' + y : '', finCourt: f >= 0 ? MOIS_L[f] : '', reste: f < 11 ? (f === 10 ? 'décembre' : MOIS[f + 1].toLowerCase() + ' – déc.') : '', equipes: equipes },
    remplacements: rempl
  };
}
// Compte rendu pré-rempli à partir des indicateurs
function crInitial(I) {
  var P = I.propositions || [];
  var val = P.filter(function (x) { return x.etat_har === 'Validé'; }), ref = P.filter(function (x) { return x.etat_har === 'Refusé'; });
  var ap = []; (I.j213.equipes || []).forEach(function (e) { e.lignes.forEach(function (r) { if (r.aposer_fermeture > 0) ap.push(r); }); });
  var parB = {}; P.forEach(function (x) { (parB[x.besoin_id] = parB[x.besoin_id] || []).push(x); });
  return {
    titre: '',
    essentiel: [
      { chiffre: val.length, libelle: val.length > 1 ? 'profils validés' : 'profil validé', texte: val.map(function (x) { return x.candidat + (x.debut_mission ? ' : démarrage le ' + fd(x.debut_mission) : ''); }).join('. ') },
      { chiffre: ref.length, libelle: ref.length > 1 ? 'candidats non retenus' : 'candidat non retenu', texte: ref.map(function (x) { return x.candidat + (x.specificite ? ' (' + x.specificite + ')' : ''); }).join(', ') },
      { chiffre: ap.length, libelle: 'collaborateurs avec des jours à poser', texte: 'Pour tenir le plafond de ' + I.plafond + ' jours d\'ici fin décembre.' }
    ],
    consultations: Object.keys(parB).map(function (id) {
      var b = parId(S.besoins, id) || {}, l = parB[id], der = l[l.length - 1];
      var st = l.some(function (x) { return x.etat_har === 'Validé'; }) ? 'Validé' : b.statut !== 'ouvert' ? 'Clôturé' : l.some(function (x) { return x.etat_har === 'En cours'; }) ? 'En attente' : der && der.etat_har === 'Refusé' ? 'Non retenu' : 'À sourcer';
      return { besoin_id: id, titre: b.specificite || b.typologie || b.titre || '', texte: b.suivi || '', statut: st };
    }),
    equipes: (I.j213.equipes || []).map(function (e) { var l = e.lignes.filter(function (r) { return r.aposer_fermeture > 0; }); return { ecm: e.ecm, texte: l.map(function (r) { return r.nom + ' : ' + nb(r.aposer_fermeture) + ' j à poser d\'ici fin décembre'; }).join('\n') }; }).filter(function (e) { return e.texte; }),
    priorites: [], note: ''
  };
}
var IMG_COMOP = null;
async function imagesComop() {
  if (IMG_COMOP) return IMG_COMOP;
  async function lire(u) { var r = await fetch(u); var b = await r.blob(); return await new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.readAsDataURL(b); }); }
  IMG_COMOP = { blanc: await lire('assets/comop/logo-harington-blanc.png'), carre: await lire('assets/comop/logo-harington-carre.png') };
  return IMG_COMOP;
}
var pptxCharge = null;
function chargerPptx() { if (window.PptxGenJS) return Promise.resolve(); if (pptxCharge) return pptxCharge; pptxCharge = new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js'; s.onload = ok; s.onerror = function () { pptxCharge = null; ko(new Error('Chargement du générateur PowerPoint impossible.')); }; document.head.appendChild(s); }); return pptxCharge; }
async function telechargerPptx(c, quoi) {
  await chargerPptx();
  var D = Object.assign({}, c.indicateurs || {}, { date: c.date_comop, decisions: c.decisions || '', actions: c.actions || [], cr: c.cr || {} });
  var pres = quoi === 'cr' ? window.ComopPptx.genererCR(window.PptxGenJS, D, await imagesComop()) : window.ComopPptx.genererComop(window.PptxGenJS, D, await imagesComop());
  var d = c.date_comop.split('-');
  await pres.writeFile({ fileName: (quoi === 'cr' ? 'CR_COMOP_STET_Harington_' : 'COMOP_STET_') + d[2] + d[1] + d[0] + '.pptx' });
}
var ST_COMOP = { en_preparation: ['En préparation', 'b-warn'], pret: ['Prêt', 'b-info'], tenu: ['Tenu', 'b-ok'] };
PAGES.comop = function () {
  var id = location.hash.split('comop-')[1]; if (id && parId(S.comops, id)) return ficheComop(parId(S.comops, id));
  page.innerHTML = enTete('Comité opérationnel', 'COMOP', 'Indicateurs figés à la préparation, relevé de décisions, et génération du support et du compte rendu en PowerPoint à la charte Harington.', estH() ? '<button class="btn" id="nc">Préparer un COMOP</button>' : '') +
    '<div class="carte">' + (S.comops.length ? '<table><thead><tr><th>Date</th><th>Statut</th><th class="c">Propositions</th><th class="c">Actions ouvertes</th></tr></thead><tbody>' + S.comops.map(function (c) { return '<tr class="clic" data-id="' + c.id + '"><td><b>' + fd(c.date_comop) + '</b> <span class="muted">' + h(c.titre) + '</span></td><td>' + badge(ST_COMOP, c.statut) + '</td><td class="c">' + ((c.indicateurs && c.indicateurs.propositions) || []).length + '</td><td class="c">' + (c.actions || []).filter(function (a) { return !a.fait; }).length + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="vide">Aucun COMOP pour l\'instant.</p>') + '</div>';
  $$('tr[data-id]').forEach(function (tr) { tr.onclick = function () { location.hash = 'comop-' + tr.dataset.id; }; });
  if (estH()) $('#nc').onclick = function () {
    var prec0 = S.comops[0];
    ouvrir('<form method="dialog"><h2>Préparer un COMOP</h2><div class="ligne"><label class="f">Date du comité<input name="date_comop" type="date" required></label><label class="f">Mouvements depuis le<input name="depuis" type="date" value="' + h(prec0 ? prec0.date_comop : '') + '"></label></div><p class="muted" style="margin:0">Les indicateurs sont figés maintenant ; vous pourrez les actualiser juste avant la réunion. Le plan d\'action du précédent COMOP est repris.</p><div class="pied"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Préparer</button></div></form>', function (d) {
      $('form', d).addEventListener('submit', async function (e) {
        e.preventDefault(); var v = valeurs(e.target); if (!v.date_comop) { toast('Indiquez la date.', true); return; }
        var I = photoIndicateurs(v.date_comop, v.depuis);
        try { var n = await q(db.from('comops').insert({ date_comop: v.date_comop, titre: 'COMOP STET', indicateurs: I, cr: crInitial(I), actions: [] }).select('id').single()); dlg.close(); await charger(); location.hash = 'comop-' + n.id; } catch (er) { erreur(er); }
      });
    });
  };
};
function ficheComop(c) {
  var H = estH(), I = c.indicateurs || {}, ro = H ? '' : ' disabled', CR = Object.assign({ essentiel: [], consultations: [], equipes: [], priorites: [] }, c.cr || {});
  if (I.v !== 2) I = { propositions: [], solutions: {}, consultations: {}, j213: { equipes: [] }, iq7: { lignes: [] }, remplacements: [] };
  var nbAP = 0; (I.j213.equipes || []).forEach(function (e) { e.lignes.forEach(function (r) { if (r.aposer_fermeture > 0) nbAP++; }); });
  var tx = (I.iq7.lignes || []).filter(function (x) { return x.taux != null; });
  page.innerHTML = '<p><a href="#comop">← Tous les COMOP</a></p>' + enTete('Comité opérationnel · ' + fd(c.date_comop), 'COMOP STET', 'Indicateurs au ' + h(fdt(I.le)) + (I.depuis ? ' · mouvements depuis le ' + fd(I.depuis) : ''),
      (H ? '<select id="stc" aria-label="Statut"><option value="en_preparation">En préparation</option><option value="pret">Prêt</option><option value="tenu">Tenu</option></select><button class="btn sec" id="act">Actualiser les indicateurs</button>' : '') + '<button class="btn" id="dlC">Support COMOP (.pptx)</button><button class="btn rose" id="dlR">Compte rendu (.pptx)</button>' + (H ? '<button class="btn danger" id="sup">Supprimer</button>' : '')) +
    '<section class="carte"><h2>Indicateurs figés</h2><div class="ind"><div><small>Consultants en mission</small><b>' + nb(I.effectif) + '</b></div><div><small>Consultations</small><b>' + nb((I.consultations || {}).total) + '</b><small>' + nb((I.consultations || {}).en_cours) + ' en cours</small></div><div><small>Propositions</small><b>' + nb((I.solutions || {}).total) + '</b><small>' + nb((I.solutions || {}).validees) + ' validée(s), ' + nb((I.solutions || {}).refusees) + ' refusée(s)</small></div><div><small>IQ7 · fin ' + h(I.iq7.finLong || '') + '</small><b>' + (tx.length ? Math.round(tx.reduce(function (a, x) { return a + x.taux; }, 0) / tx.length) + ' %' : '—') + '</b></div><div><small>Jours à poser</small><b>' + nbAP + '</b><small>collaborateurs</small></div><div><small>Sorties à 3 ans (12 mois)</small><b>' + (I.remplacements || []).length + '</b></div></div>' +
      ((I.propositions || []).length ? '<div class="defil" style="max-height:340px"><table><thead><tr><th>Num UO</th><th>Candidat</th><th>Consultation</th><th class="c">Émission</th><th class="c">Envoi</th><th class="c">Retour</th><th class="c">Présentation</th><th>État HAR</th><th>État STET</th><th class="c">IQ1</th><th class="c">IQ3</th><th class="c">IQ4</th><th class="c">IQ5</th></tr></thead><tbody>' + I.propositions.map(function (x) { var t = { 'Validé': 'b-ok', 'Refusé': 'b-bad', 'Annulé': 'b-warn', 'En cours': 'b-warn' }[x.etat_har] || 'b-neutre'; return '<tr><td>' + h(x.num_uo) + '</td><td><b>' + h(x.candidat) + '</b></td><td>' + h(x.specificite || x.typologie) + '</td><td class="c">' + fd(x.emission) + '</td><td class="c">' + fd(x.envoi) + '</td><td class="c">' + fd(x.retour) + '</td><td class="c">' + fd(x.presentation) + '</td><td><span class="badge ' + t + '">' + h(x.etat_har) + '</span></td><td>' + h(x.etat_stet) + '</td><td class="c">' + iqHtml(x.iq1, 'iq1') + '</td><td class="c">' + iqHtml(x.iq3, 'iq3') + '</td><td class="c">' + iqHtml(x.iq4, 'iq4') + '</td><td class="c">' + iqHtml(x.iq5, 'iq5', x.iq5_ok) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">Aucune proposition sur la période.</p>') + '</section>' +
    '<section class="carte"><h2>Plan d\'action du précédent COMOP</h2>' + ((I.actions_prec || []).length ? '<table><thead><tr><th>Action</th><th>Porteur</th><th class="c">Échéance</th><th class="c">Réalisée</th></tr></thead><tbody>' + I.actions_prec.map(function (a, i) { return '<tr><td>' + h(a.libelle) + '</td><td>' + h(a.porteur || '') + '</td><td class="c">' + fd(a.echeance) + '</td><td class="c"><input type="checkbox" data-ap="' + i + '"' + (a.fait ? ' checked' : '') + ro + ' aria-label="Réalisée"></td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted" style="margin:0">Pas d\'action reprise.</p>') + '</section>' +
    '<section class="carte"><h2>Relevé de décisions et plan d\'action</h2><label class="f">Décisions (une par ligne)<textarea id="dec" rows="4"' + ro + '>' + h(c.decisions || '') + '</textarea></label><h3>Actions d\'ici le prochain COMOP</h3><table><thead><tr><th>Action</th><th>Porteur</th><th>Échéance</th><th class="c">Réalisée</th>' + (H ? '<th></th>' : '') + '</tr></thead><tbody id="acts"></tbody></table>' + (H ? '<p><button class="btn sec petit" id="aa">Ajouter une action</button></p>' : '') + '</section>' +
    '<section class="carte"><h2>Compte rendu</h2><p class="muted" style="margin-top:0">Pré-rempli à partir des indicateurs ; complétez ce qui a été dit en séance.</p>' +
      '<label class="f">Message principal<input type="text" id="crT" value="' + h(CR.titre || '') + '" placeholder="Ex. : Un profil validé, deux consultations à relancer"' + ro + '></label>' +
      '<h3>L\'essentiel (3 chiffres)</h3><div class="ligne" id="crE"></div>' +
      '<h3>Suivi des consultations</h3><div id="crC"></div>' +
      '<h3>Règle des ' + (I.plafond || 213) + ' jours : ce qui a été convenu par équipe</h3><p class="muted petit" style="margin:0 0 8px">Une ligne par personne, au format « Nom : ce qui est convenu ».</p><div id="crQ"></div>' +
      '<h3>Priorités d\'ici le prochain COMOP</h3><div id="crP"></div>' + (H ? '<p><button class="btn sec petit" id="aP">Ajouter une priorité</button></p>' : '') +
      '<label class="f">À suivre également<input type="text" id="crN" value="' + h(CR.note || '') + '"' + ro + '></label>' +
    '</section>' +
    (H ? '<p><button class="btn" id="enr">Enregistrer</button> <span class="muted" id="etatEnr"></span></p>' : '');
  var A = (c.actions || []).slice(), AP = (I.actions_prec || []).slice();
  var PILL = ['Validé', 'Non retenu', 'À sourcer', 'En attente', 'En cours', 'Clôturé'];
  function sale() { var e = $('#etatEnr'); if (e) e.textContent = 'Modifications non enregistrées'; }
  function dessiner() {
    $('#acts').innerHTML = A.length ? A.map(function (a, i) { return '<tr><td><input type="text" data-i="' + i + '" data-k="libelle" value="' + h(a.libelle || '') + '" style="width:100%"' + ro + ' aria-label="Action"></td><td><input type="text" data-i="' + i + '" data-k="porteur" value="' + h(a.porteur || '') + '"' + ro + ' aria-label="Porteur"></td><td><input type="date" data-i="' + i + '" data-k="echeance" value="' + h(a.echeance || '') + '"' + ro + ' aria-label="Échéance"></td><td class="c"><input type="checkbox" data-i="' + i + '" data-k="fait"' + (a.fait ? ' checked' : '') + ro + ' aria-label="Réalisée"></td>' + (H ? '<td><button class="btn danger petit" data-del="' + i + '">Retirer</button></td>' : '') + '</tr>'; }).join('') : '<tr><td colspan="5" class="muted">Aucune action.</td></tr>';
    $$('#acts [data-k]').forEach(function (inp) { inp.addEventListener('change', function () { A[+inp.dataset.i][inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value; sale(); }); });
    $$('#acts [data-del]').forEach(function (b) { b.onclick = function () { A.splice(+b.dataset.del, 1); dessiner(); sale(); }; });
    while (CR.essentiel.length < 3) CR.essentiel.push({ chiffre: '', libelle: '', texte: '' });
    $('#crE').innerHTML = CR.essentiel.slice(0, 3).map(function (e, i) { return '<div class="bloc-cr"><input type="text" data-e="' + i + '" data-k="chiffre" value="' + h(e.chiffre) + '" placeholder="Chiffre" aria-label="Chiffre"' + ro + ' style="font-size:20px;width:90px"><input type="text" data-e="' + i + '" data-k="libelle" value="' + h(e.libelle) + '" placeholder="Libellé" aria-label="Libellé"' + ro + '><textarea data-e="' + i + '" data-k="texte" rows="2" placeholder="Détail" aria-label="Détail"' + ro + '>' + h(e.texte) + '</textarea></div>'; }).join('');
    $('#crC').innerHTML = CR.consultations.length ? CR.consultations.map(function (x, i) { return '<div class="bloc-cr" style="grid-template-columns:minmax(140px,1fr) minmax(200px,3fr) 150px"><input type="text" data-c="' + i + '" data-k="titre" value="' + h(x.titre) + '" aria-label="Consultation"' + ro + '><textarea data-c="' + i + '" data-k="texte" rows="2" placeholder="Ce qui a été dit" aria-label="Commentaire"' + ro + '>' + h(x.texte) + '</textarea><select data-c="' + i + '" data-k="statut" aria-label="Statut"' + ro + '>' + PILL.map(function (p) { return '<option' + (p === x.statut ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>'; }).join('') : '<p class="muted">Aucune consultation sur la période.</p>';
    $('#crQ').innerHTML = CR.equipes.map(function (x, i) { return '<div class="bloc-cr" style="grid-template-columns:150px 1fr"><input type="text" data-q="' + i + '" data-k="ecm" value="' + h(x.ecm) + '" aria-label="Équipe"' + ro + '><textarea data-q="' + i + '" data-k="texte" rows="' + Math.max(2, String(x.texte).split('\n').length) + '" aria-label="Ce qui a été convenu"' + ro + '>' + h(x.texte) + '</textarea></div>'; }).join('') || '<p class="muted">Personne n\'a de jours à poser.</p>';
    $('#crP').innerHTML = CR.priorites.map(function (x, i) { return '<div class="bloc-cr" style="grid-template-columns:1fr 2fr auto"><input type="text" data-p="' + i + '" data-k="titre" value="' + h(x.titre) + '" placeholder="Priorité" aria-label="Priorité"' + ro + '><input type="text" data-p="' + i + '" data-k="texte" value="' + h(x.texte || '') + '" placeholder="Précision" aria-label="Précision"' + ro + '>' + (H ? '<button class="btn danger petit" data-pdel="' + i + '" type="button">Retirer</button>' : '') + '</div>'; }).join('') || '<p class="muted">Aucune priorité.</p>';
    var liste = { e: CR.essentiel, c: CR.consultations, q: CR.equipes, p: CR.priorites };
    Object.keys(liste).forEach(function (k) { $$('[data-' + k + ']').forEach(function (inp) { inp.addEventListener('input', function () { liste[k][+inp.getAttribute('data-' + k)][inp.dataset.k] = inp.value; sale(); }); inp.addEventListener('change', function () { liste[k][+inp.getAttribute('data-' + k)][inp.dataset.k] = inp.value; sale(); }); }); });
    $$('[data-pdel]').forEach(function (b) { b.onclick = function () { CR.priorites.splice(+b.dataset.pdel, 1); dessiner(); sale(); }; });
  }
  dessiner();
  function collecter() { CR.titre = $('#crT').value.trim(); CR.note = $('#crN').value.trim(); c.cr = CR; }
  async function enregistrer(extra) {
    collecter();
    var ind = Object.assign({}, c.indicateurs || {}, { actions_prec: AP });
    var v = Object.assign({ decisions: $('#dec').value, actions: A.filter(function (a) { return (a.libelle || '').trim(); }), statut: $('#stc').value, cr: CR, indicateurs: ind, maj_le: new Date().toISOString() }, extra || {});
    await q(db.from('comops').update(v).eq('id', c.id)); Object.assign(c, v);
    var prec = S.comops.find(function (x) { return x.date_comop < c.date_comop; });
    if (prec && AP.length) { await q(db.from('comops').update({ actions: AP }).eq('id', prec.id)); prec.actions = AP; }
    var e = $('#etatEnr'); if (e) e.textContent = 'Enregistré.';
  }
  $('#dlC').onclick = async function () { var b = this; b.disabled = true; try { if (H) await enregistrer(); await telechargerPptx(c, 'comop'); } catch (er) { erreur(er); } b.disabled = false; };
  $('#dlR').onclick = async function () { var b = this; b.disabled = true; try { if (H) await enregistrer(); else collecter(); await telechargerPptx(c, 'cr'); } catch (er) { erreur(er); } b.disabled = false; };
  if (!H) return;
  $('#dec').addEventListener('input', sale); $('#crT').addEventListener('input', sale); $('#crN').addEventListener('input', sale);
  $$('[data-ap]').forEach(function (cb) { cb.onchange = function () { AP[+cb.dataset.ap].fait = cb.checked; sale(); }; });
  $('#stc').value = c.statut || 'en_preparation';
  $('#aa').onclick = function () { A.push({ libelle: '', porteur: '', echeance: '', fait: false }); dessiner(); sale(); var l = $$('#acts input[data-k=libelle]'); l[l.length - 1].focus(); };
  $('#aP').onclick = function () { CR.priorites.push({ titre: '', texte: '' }); dessiner(); sale(); var l = $$('[data-p][data-k=titre]'); l[l.length - 1].focus(); };
  $('#enr').onclick = async function () { try { await enregistrer(); toast('COMOP enregistré.'); } catch (er) { erreur(er); } };
  $('#stc').onchange = async function () { try { await enregistrer(); toast('Statut mis à jour.'); } catch (er) { erreur(er); } };
  $('#act').onclick = async function () {
    try {
      collecter();
      var I2 = photoIndicateurs(c.date_comop, (c.indicateurs || {}).depuis);
      I2.actions_prec = AP;
      var cr0 = crInitial(I2);
      // Conserver ce qui a déjà été saisi dans le compte rendu
      cr0.titre = CR.titre; cr0.note = CR.note; cr0.priorites = CR.priorites;
      if (CR.essentiel.some(function (e) { return e.texte || e.libelle; })) cr0.essentiel = CR.essentiel;
      cr0.consultations.forEach(function (x) { var o = CR.consultations.find(function (y) { return y.besoin_id === x.besoin_id; }); if (o) { x.texte = o.texte || x.texte; x.statut = o.statut || x.statut; x.titre = o.titre || x.titre; } });
      cr0.equipes.forEach(function (x) { var o = CR.equipes.find(function (y) { return y.ecm === x.ecm; }); if (o && o.texte) x.texte = o.texte; });
      await enregistrer({ indicateurs: I2, cr: cr0 }); toast('Indicateurs actualisés.'); ficheComop(c);
    } catch (er) { erreur(er); }
  };
  $('#sup').onclick = async function () { if (await confirmer('Supprimer ce COMOP ?', 'Les indicateurs figés, les décisions, les actions et le compte rendu seront supprimés.', 'Supprimer')) { try { await q(db.from('comops').delete().eq('id', c.id)); location.hash = 'comop'; rafraichir(); } catch (er) { erreur(er); } } };
}

// ---------- Droits et accès ----------
var ROLES = { admin: 'Administrateur', harington: 'Équipe Harington', stet: 'Interlocuteur STET' };
PAGES.acces = function () {
  var selR = function (v, attr) { return '<select ' + attr + '>' + Object.keys(ROLES).map(function (k) { return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + ROLES[k] + '</option>'; }).join('') + '</select>'; };
  page.innerHTML = enTete('Administration', 'Droits et accès', 'Chaque personne crée son compte puis est validée. Double authentification obligatoire pour tous.') +
    '<section class="carte"><h2>Demandes en attente</h2>' + (S.demandes.length ? '<table><thead><tr><th>Personne</th><th>Demandée le</th><th>Rôle</th><th></th></tr></thead><tbody>' + S.demandes.map(function (d) { return '<tr><td><b>' + h([d.prenom, d.nom].filter(Boolean).join(' ')) + '</b><br>' + h(d.email) + '</td><td>' + h(fdt(d.cree_le)) + '</td><td>' + selR(/@harington\.fr$/i.test(d.email) ? 'harington' : 'stet', 'data-dr="' + d.id + '" aria-label="Rôle"') + '</td><td style="white-space:nowrap"><button class="btn petit" data-ok="' + d.id + '">Valider</button> <button class="btn danger petit" data-ko="' + d.id + '">Refuser</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="vide">Aucune demande en attente.</p>') + '</section>' +
    '<section class="carte"><div class="entete" style="margin-bottom:10px;align-items:center"><h2 style="margin:0">Personnes autorisées (' + S.equipe.length + ')</h2><button class="btn" id="ajp">Autoriser une adresse</button></div><table><thead><tr><th>Personne</th><th>Rôle</th><th></th></tr></thead><tbody>' + S.equipe.map(function (m) { var moi = m.email === S.moi; return '<tr><td><b>' + h(m.nom || '') + '</b><br>' + h(m.email) + (moi ? ' <span class="badge b-info">vous</span>' : '') + '</td><td>' + (moi ? h(ROLES[m.role]) : selR(m.role, 'data-mr="' + h(m.email) + '" aria-label="Rôle"')) + '</td><td style="white-space:nowrap">' + (moi ? '' : '<button class="btn sec petit" data-mfa="' + h(m.email) + '">Réinitialiser la double authentification</button> <button class="btn danger petit" data-ret="' + h(m.email) + '">Retirer</button>') + '</td></tr>'; }).join('') + '</tbody></table>' +
    '<div class="legende"><span><b>Administrateur</b> : tout, y compris les accès</span><span><b>Équipe Harington</b> : tout sauf les accès</span><span><b>Interlocuteur STET</b> : consultation, création de consultations et retours sur les candidats (ne voit pas la présélection ni les commentaires internes)</span></div></section>' +
    '<section class="carte"><h2>Paramètres</h2><div class="ligne"><label class="f">Plafond annuel (jours)<input type="number" id="plaf" value="' + S.plafond + '" min="1" max="366"></label><label class="f">Fermeture STET fin d\'année (jours)<input type="number" id="ferm" value="' + S.fermeture + '" min="0" max="30" step="0.5"></label>' + [['iq1', 'IQ1 (j ouvrés)'], ['iq3', 'IQ3 (j ouvrés)'], ['iq4', 'IQ4 (j ouvrés)'], ['iq7', 'IQ7 (% minimum)']].map(function (k) { return '<label class="f">Engagement ' + k[1] + '<input type="number" data-sq="' + k[0] + '" value="' + S.seuils[k[0]] + '" min="0" max="100"></label>'; }).join('') + '<p class="muted petit" style="grid-column:1/-1;margin:0">IQ5 : UO disponible au plus tard 1 mois après le Go (règle fixe).</p>' + '</div><p><button class="btn sec petit" id="encP">Enregistrer les paramètres</button></p></section>';
  $$('[data-ok],[data-ko]').forEach(function (b) { b.onclick = async function () { var id = b.dataset.ok || b.dataset.ko; b.disabled = true; try { await fonction({ action: 'decider', d: id, decision: b.dataset.ok ? 'valider' : 'refuser', role: $('[data-dr="' + id + '"]').value }); toast(b.dataset.ok ? 'Accès validé.' : 'Demande refusée.'); rafraichir(); } catch (er) { b.disabled = false; erreur(er); } }; });
  $$('[data-mr]').forEach(function (s) { s.onchange = async function () { try { await q(db.from('equipe').update({ role: s.value }).eq('email', s.dataset.mr)); toast('Rôle mis à jour.'); } catch (er) { erreur(er); } }; });
  $$('[data-ret]').forEach(function (b) { b.onclick = async function () { if (await confirmer('Retirer l\'accès de ' + b.dataset.ret + ' ?', 'La personne ne pourra plus se connecter au pilotage.', 'Retirer')) { try { await fonction({ action: 'retirer', email: b.dataset.ret }); toast('Accès retiré.'); rafraichir(); } catch (er) { erreur(er); } } }; });
  $$('[data-mfa]').forEach(function (b) { b.onclick = async function () { if (await confirmer('Réinitialiser la double authentification ?', b.dataset.mfa + ' devra scanner un nouveau QR code à sa prochaine connexion.', 'Réinitialiser')) { try { await fonction({ action: 'reinit_mfa', email: b.dataset.mfa }); toast('Double authentification réinitialisée.'); } catch (er) { erreur(er); } } }; });
  $('#encP').onclick = async function () {
    var n = +$('#plaf').value, f = +$('#ferm').value, sq = {}; $$('[data-sq]').forEach(function (i) { sq[i.dataset.sq] = +i.value; });
    if (!(n > 0 && n <= 366) || !(f >= 0)) return toast('Valeur invalide.', true);
    try { await q(db.from('parametres').upsert([{ cle: 'plafond_jours', valeur: n }, { cle: 'fermeture_stet', valeur: f }, { cle: 'seuils_iq', valeur: sq }])); S.plafond = n; S.fermeture = f; S.seuils = sq; toast('Paramètres enregistrés.'); pastilles(); } catch (er) { erreur(er); }
  };
  $('#ajp').onclick = function () {
    ouvrir('<form method="dialog"><h2>Autoriser une adresse</h2><div class="ligne"><label class="f">E-mail *<input name="email" type="email" required></label><label class="f">Nom<input name="nom" type="text"></label></div><label class="f">Rôle<select name="role"><option value="stet">Interlocuteur STET</option><option value="harington">Équipe Harington</option><option value="admin">Administrateur</option></select></label><label class="chk"><input type="checkbox" name="prevenir" checked> Lui envoyer un e-mail pour créer son accès</label><div class="pied"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Autoriser</button></div></form>', function (d) {
      $('form', d).addEventListener('submit', async function (e) { e.preventDefault(); var v = valeurs(e.target); if (!v.email) return toast('Indiquez l\'e-mail.', true); try { await fonction(Object.assign({ action: 'ajouter' }, v)); dlg.close(); toast('Adresse autorisée.'); rafraichir(); } catch (er) { erreur(er); } });
    });
  };
};

// ================= Démarrage =================
function ecranEtat(titre, texte) {
  $('#app').hidden = true; var e = $('#etat'); e.hidden = false;
  e.innerHTML = '<div class="carte"><img src="assets/comop/logo-harington-carre.png" alt="" width="44" height="44"><h1 style="margin-top:12px">' + h(titre) + '</h1><p>' + texte + '</p><p><button class="btn sec" type="button" id="sortir2">Se déconnecter</button></p></div>';
  $('#sortir2').onclick = sortir;
}
async function sortir() { try { await db.auth.signOut({ scope: 'local' }); } catch (e) { try { Object.keys(localStorage).filter(function (k) { return k.indexOf('stet-pilotage') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e2) { /* rien */ } } location.replace('connexion.html'); }
var minuterie;
function inactivite() { clearTimeout(minuterie); minuterie = setTimeout(async function () { try { await db.auth.signOut({ scope: 'local' }); } catch (e) { /* rien */ } location.replace('connexion.html?expire=1'); }, 30 * 60000); }

async function demarrer() {
  if (!cfg.supabaseUrl) return ecranEtat('Configuration manquante', 'Le fichier assets/js/config.js est incomplet.');
  var s = (await db.auth.getSession()).data.session;
  if (!s) return location.replace('connexion.html');
  var niv = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!niv.data || niv.data.currentLevel !== 'aal2') return location.replace('connexion.html');
  S.moi = (s.user.email || '').toLowerCase();
  var acc = await db.rpc('mon_acces');
  if (acc.error) return ecranEtat('Connexion à la base impossible', h(acc.error.message));
  S.role = acc.data && acc.data.role;
  if (!S.role) {
    var d = {}; try { d = await fonction({ action: 'demander' }); } catch (e) { d = { statut: 'erreur', msg: e.message }; }
    if (d.membre) return location.reload();
    if (d.statut === 'refusee') return ecranEtat('Accès non accordé', 'Votre demande d\'accès au pilotage STET n\'a pas été acceptée. Contactez votre interlocuteur Harington.');
    if (d.statut === 'erreur') return ecranEtat('Demande impossible', h(d.msg));
    return ecranEtat('Demande en attente de validation', 'Votre compte <b>' + h(S.moi) + '</b> est créé. Un administrateur Harington a été prévenu : vous recevrez un e-mail dès que votre accès sera ouvert.');
  }
  try { await charger(); } catch (e) { return ecranEtat('Connexion à la base impossible', h(e.message)); }
  var m = S.equipe.find(function (x) { return x.email === S.moi; });
  $('#moi').innerHTML = '<b>' + h((m && m.nom) || S.moi) + '</b><br>' + h(ROLES[S.role]);
  $('#nav-acces').hidden = !estA();
  $('#etat').hidden = true; $('#app').hidden = false;
  $('#sortir').onclick = sortir;
  window.addEventListener('hashchange', aller);
  ['click', 'keydown', 'mousemove', 'scroll'].forEach(function (ev) { document.addEventListener(ev, inactivite, { passive: true }); }); inactivite();
  aller();
}
window.__STET = { S: S, bilan213: bilan213, indexJours: indexJours, echeance3: echeance3, kpis: kpis, photoIndicateurs: photoIndicateurs };
demarrer().catch(function (e) { ecranEtat('Erreur', h(e.message || e)); });
})();
