// @ts-nocheck
// Harry Pilot · STET — comptes et accès.
//   POST { action: "inscription", prenom, nom, email, password } → crée le compte, e-mail de confirmation
//   POST { action: "oubli", email }                             → e-mail pour choisir un nouveau mot de passe
//   POST { action: "demander" }              (connecté)         → crée la demande d'accès et prévient les administrateurs
//   POST { action: "decider", d, decision, role? } (admin aal2) → valide ou refuse une demande
//   POST { action: "ajouter", email, nom?, role } (admin aal2)  → autorise directement une adresse
//   POST { action: "retirer", email }        (admin aal2)       → retire l'accès (et supprime le compte créé pour le pilotage)
//   POST { action: "reinit_mfa", email }     (admin aal2)       → supprime la double authentification (téléphone perdu)
// Secrets : RESEND_API_KEY, NOTIFY_FROM (ex. « Harry Pilot <pilot@harrypilot.fr> »), STET_SITE (facultatif). « Verify JWT » désactivé.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const NOTIFY_FROM = Deno.env.get("NOTIFY_FROM") ?? "";
const SITE = ((Deno.env.get("STET_SITE") ?? "").trim() || "https://stet.harrypilot.fr").replace(/\/?$/, "/");
const ORIGINES = ["https://stet.harrypilot.fr", "http://localhost:8000", "http://127.0.0.1:8000"];

function serverKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const vals = Array.isArray(keys) ? keys : Object.values(keys);
    return vals.map((v) => typeof v === "string" ? v : v?.key).find(Boolean) ?? "";
  } catch { return ""; }
}
const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", serverKey(), { auth: { persistSession: false } });

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ROLES = ["admin", "harington", "stet"];
const P = (t: string) => `<p style="margin:0 0 14px">${t}</p>`;

function gabarit(titre: string, corps: string, bouton?: { texte: string; url: string }) {
  const b = bouton ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 8px"><tr><td style="background:#21324E;border-radius:999px"><a href="${esc(bouton.url)}" style="display:inline-block;padding:13px 26px;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">${esc(bouton.texte)}</a></td></tr></table>` : "";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title></head>
<body style="margin:0;padding:0;background:#F1F4F7"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F4F7"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#21324E;padding:22px 32px"><span style="font-family:Arial,sans-serif;font-size:17px;font-weight:bold;letter-spacing:2px;color:#ffffff">HARRY PILOT · STET</span><div style="width:36px;height:3px;background:#C187A1;margin-top:8px;border-radius:2px"></div></td></tr>
<tr><td style="padding:32px 32px 28px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1B1C1C"><h1 style="margin:0 0 18px;font-size:21px;color:#21324E">${esc(titre)}</h1>${corps}${b}</td></tr>
<tr><td style="background:#F7F8FA;padding:16px 32px;font-family:Arial,sans-serif;font-size:12px;color:#6B7385">E-mail envoyé automatiquement par le pilotage du centre de compétences Harington chez STET.</td></tr>
</table></td></tr></table></body></html>`;
}

async function envoyer(to: string[], sujet: string, html: string) {
  if (!RESEND_API_KEY || !NOTIFY_FROM) { console.error("Secrets RESEND_API_KEY / NOTIFY_FROM manquants"); return false; }
  const from = (NOTIFY_FROM.match(/<([^>]+)>/)?.[1] ?? NOTIFY_FROM).trim();
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `Harry Pilot STET <${from}>`, to, subject: sujet, html }),
  });
  if (!r.ok) { console.error("Resend", r.status, await r.text()); return false; }
  return true;
}
async function autorise(cle: string, max: number, fenetre: number) {
  const { data, error } = await admin.rpc("limiter", { p_cle: cle, p_max: max, p_fenetre: fenetre });
  return error ? true : data === true;
}
async function admins(): Promise<string[]> {
  const { data } = await admin.from("equipe").select("email").eq("role", "admin");
  return (data ?? []).map((x) => x.email).filter((e) => EMAIL_OK.test(e));
}
function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": ORIGINES.includes(o) ? o : ORIGINES[0], "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
const json = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

async function utilisateur(req: Request) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data: u, error } = await admin.auth.getUser(jwt);
  if (error || !u?.user?.email) return null;
  let aal = "";
  try { aal = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal ?? ""; } catch { aal = ""; }
  return { user: u.user, email: u.user.email.toLowerCase(), aal };
}
async function adminConnecte(req: Request): Promise<string> {
  const u = await utilisateur(req);
  if (!u || u.aal !== "aal2") return "";
  const { data } = await admin.from("equipe").select("email").eq("email", u.email).eq("role", "admin").maybeSingle();
  return data ? u.email : "";
}
async function idCompte(email: string) {
  for (let page = 1; page <= 20; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const u = (data?.users ?? []).find((x) => (x.email ?? "").toLowerCase() === email);
    if (u) return u;
    if (!data?.users?.length || data.users.length < 200) return null;
  }
  return null;
}
const lienJeton = (h: string, type: string) => `${SITE}connexion.html?token_hash=${encodeURIComponent(h)}&type=${type}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const b = await req.json().catch(() => ({}));
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  try {
    if (b.action === "inscription") {
      const email = String(b.email ?? "").trim().toLowerCase(), prenom = String(b.prenom ?? "").trim().slice(0, 100), nom = String(b.nom ?? "").trim().slice(0, 100), password = String(b.password ?? "");
      if (!EMAIL_OK.test(email) || !prenom || !nom) return json(req, { erreur: "Merci de compléter tous les champs." }, 400);
      if (password.length < 10) return json(req, { erreur: "Le mot de passe doit faire au moins 10 caractères." }, 400);
      if (!(await autorise("inscr-ip:" + ip, 5, 3600)) || !(await autorise("inscr:" + email, 3, 86400))) return json(req, { erreur: "Trop de tentatives : réessayez plus tard." }, 429);
      const { data: refus } = await admin.from("demandes").select("id").ilike("email", email).eq("statut", "refusee").gt("traite_le", new Date(Date.now() - 7 * 86400000).toISOString()).limit(1).maybeSingle();
      if (refus) return json(req, { erreur: "Une demande avec cette adresse a été refusée récemment. Contactez votre interlocuteur Harington." }, 403);
      const { data, error } = await admin.auth.admin.generateLink({ type: "signup", email, password, options: { data: { prenom, nom, app: "stet" } } });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) return json(req, { erreur: "Un compte existe déjà avec cette adresse : connectez-vous, ou utilisez « Mot de passe oublié »." }, 409);
        console.error(error); return json(req, { erreur: "Création du compte impossible. Réessayez." }, 500);
      }
      const ok = await envoyer([email], "Confirmez votre adresse — Harry Pilot STET", gabarit("Confirmez votre adresse e-mail",
        P(`Bonjour ${esc(prenom)},`) + P("Vous avez demandé un accès au pilotage du centre de compétences Harington chez STET. Confirmez votre adresse avec le bouton ci-dessous.") +
        P("Votre demande sera ensuite transmise pour validation, sauf si votre adresse a déjà été autorisée."),
        { texte: "Confirmer mon adresse", url: lienJeton(data.properties.hashed_token, "signup") }));
      if (!ok) return json(req, { erreur: "Le compte est créé mais l'e-mail de confirmation n'a pas pu partir. Prévenez l'équipe Harington." }, 502);
      return json(req, { ok: true });
    }

    if (b.action === "oubli") {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!EMAIL_OK.test(email)) return json(req, { erreur: "Indiquez votre e-mail." }, 400);
      if (!(await autorise("oubli-ip:" + ip, 10, 3600)) || !(await autorise("oubli:" + email, 3, 3600))) return json(req, { erreur: "Trop de tentatives : réessayez plus tard." }, 429);
      const { data: eq } = await admin.from("equipe").select("email").eq("email", email).maybeSingle();
      const { data: dm } = eq ? { data: null } : await admin.from("demandes").select("id").ilike("email", email).limit(1).maybeSingle();
      if (!eq && !dm) return json(req, { ok: true });
      const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
      if (!error && data?.properties?.hashed_token) await envoyer([email], "Nouveau mot de passe — Harry Pilot STET", gabarit("Choisissez un nouveau mot de passe",
        P("Bonjour,") + P("Vous avez demandé à changer votre mot de passe. Le lien ci-dessous est valable une heure.") +
        P(`<span style="color:#6B7385;font-size:13px">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</span>`),
        { texte: "Choisir mon mot de passe", url: lienJeton(data.properties.hashed_token, "recovery") }));
      return json(req, { ok: true });
    }

    if (b.action === "demander") {
      const u = await utilisateur(req);
      if (!u) return json(req, { erreur: "Connexion requise." }, 401);
      const { data: m } = await admin.from("equipe").select("role").eq("email", u.email).maybeSingle();
      if (m) return json(req, { ok: true, membre: true });
      const { data: d } = await admin.from("demandes").select("statut").ilike("email", u.email).order("cree_le", { ascending: false }).limit(1).maybeSingle();
      if (d && d.statut !== "acceptee") return json(req, { ok: true, statut: d.statut });
      const md = u.user.user_metadata ?? {};
      const { error } = await admin.from("demandes").insert({ email: u.email, prenom: md.prenom ?? null, nom: md.nom ?? null, user_id: u.user.id });
      if (error && !/duplicate/i.test(error.message)) { console.error(error); return json(req, { erreur: "Demande impossible." }, 500); }
      const dest = await admins();
      const qui = [md.prenom, md.nom].filter(Boolean).join(" ") || u.email;
      if (dest.length) await envoyer(dest, `Demande d'accès — Harry Pilot STET — ${qui}`, gabarit("Nouvelle demande d'accès",
        P(`<strong>${esc(qui)}</strong> (${esc(u.email)}) demande l'accès au pilotage STET.`) +
        P(`<span style="color:#6B7385;font-size:13px">La décision se prend dans le pilotage, après connexion avec votre code de double authentification.</span>`),
        { texte: "Valider ou refuser", url: SITE + "#acces" }));
      return json(req, { ok: true, statut: "en_attente" });
    }

    const par = await adminConnecte(req);
    if (["decider", "ajouter", "retirer", "reinit_mfa"].includes(b.action) && !par) return json(req, { erreur: "Action réservée aux administrateurs connectés avec la double authentification." }, 403);

    if (b.action === "decider") {
      const { data: d } = await admin.from("demandes").select("*").eq("id", b.d).maybeSingle();
      if (!d) return json(req, { erreur: "Demande introuvable." }, 404);
      if (d.statut !== "en_attente") return json(req, { ok: true, deja: true, statut: d.statut });
      const valider = b.decision === "valider";
      const nom = [d.prenom, d.nom].filter(Boolean).join(" ");
      if (valider) {
        const role = ROLES.includes(b.role) ? b.role : (/@harington\.fr$/i.test(d.email) ? "harington" : "stet");
        const { error } = await admin.from("equipe").upsert({ email: d.email.toLowerCase(), nom: nom || null, role }, { onConflict: "email", ignoreDuplicates: true });
        if (error) { console.error(error); return json(req, { erreur: "Enregistrement impossible." }, 500); }
      }
      await admin.from("demandes").update({ statut: valider ? "acceptee" : "refusee", traite_le: new Date().toISOString(), traite_par: par }).eq("id", d.id);
      if (valider) await envoyer([d.email], "Votre accès Harry Pilot STET est ouvert", gabarit("Votre accès est ouvert",
        P(`Bonjour${d.prenom ? " " + esc(d.prenom) : ""},`) + P("Votre demande a été validée : vous pouvez vous connecter au pilotage STET."),
        { texte: "Accéder au pilotage", url: SITE + "connexion.html" }));
      else {
        const u = d.user_id ? (await admin.auth.admin.getUserById(d.user_id)).data?.user : await idCompte(d.email.toLowerCase());
        if (u && u.user_metadata?.app === "stet") await admin.auth.admin.deleteUser(u.id);
        await envoyer([d.email], "Votre demande d'accès — Harry Pilot STET", gabarit("Votre demande n'a pas été acceptée",
          P(`Bonjour${d.prenom ? " " + esc(d.prenom) : ""},`) + P("Votre demande d'accès au pilotage STET n'a pas été acceptée. Si c'est une erreur, contactez votre interlocuteur Harington.")));
      }
      return json(req, { ok: true, statut: valider ? "acceptee" : "refusee" });
    }

    if (b.action === "ajouter") {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!EMAIL_OK.test(email)) return json(req, { erreur: "Adresse e-mail invalide." }, 400);
      const role = ROLES.includes(b.role) ? b.role : "stet";
      const { error } = await admin.from("equipe").upsert({ email, nom: String(b.nom ?? "").trim().slice(0, 120) || null, role }, { onConflict: "email" });
      if (error) { console.error(error); return json(req, { erreur: "Enregistrement impossible." }, 500); }
      await admin.from("demandes").update({ statut: "acceptee", traite_le: new Date().toISOString(), traite_par: par }).ilike("email", email).eq("statut", "en_attente");
      if (b.prevenir) await envoyer([email], "Votre accès Harry Pilot STET", gabarit("Vous avez accès au pilotage STET",
        P("Bonjour,") + P("L'équipe Harington vous a ouvert l'accès au pilotage du centre de compétences STET. Créez votre accès avec cette adresse e-mail, puis connectez-vous."),
        { texte: "Créer mon accès", url: SITE + "connexion.html?inscription=1" }));
      return json(req, { ok: true });
    }

    if (b.action === "retirer") {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (email === par) return json(req, { erreur: "Vous ne pouvez pas retirer votre propre accès." }, 400);
      const { error } = await admin.from("equipe").delete().eq("email", email);
      if (error) { console.error(error); return json(req, { erreur: "Retrait impossible." }, 500); }
      let supprime = false;
      const u = await idCompte(email);
      if (u && u.user_metadata?.app === "stet") { const { error: e2 } = await admin.auth.admin.deleteUser(u.id); supprime = !e2; }
      console.log("Accès retiré", email, "par", par);
      return json(req, { ok: true, supprime });
    }

    if (b.action === "reinit_mfa") {
      const email = String(b.email ?? "").trim().toLowerCase();
      const u = await idCompte(email);
      if (!u) return json(req, { erreur: "Aucun compte créé avec cette adresse." }, 404);
      const { data: lf } = await admin.auth.admin.mfa.listFactors({ userId: u.id });
      for (const f of lf?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: u.id, id: f.id });
      console.log("Double authentification réinitialisée", email, "par", par);
      return json(req, { ok: true, n: (lf?.factors ?? []).length });
    }
  } catch (e) { console.error(e); return json(req, { erreur: "Erreur inattendue. Réessayez." }, 500); }
  return json(req, { erreur: "Action inconnue." }, 400);
});
