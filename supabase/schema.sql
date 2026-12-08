-- Harry Pilot · STET — schéma de la base (projet Supabase harrypilot-stet)
-- Sécurité : tout passe par les règles RLS. Un membre doit être dans `equipe` ET connecté
-- avec la double authentification (aal2). Rôles : admin, harington, stet.

-- ---------- Équipe et accès ----------
create table if not exists public.equipe (
  email text primary key check (email = lower(email)),
  nom text,
  role text not null default 'stet' check (role in ('admin','harington','stet')),
  cree_le timestamptz not null default now()
);
create table if not exists public.demandes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  prenom text, nom text,
  user_id uuid,
  statut text not null default 'en_attente' check (statut in ('en_attente','acceptee','refusee')),
  cree_le timestamptz not null default now(),
  traite_le timestamptz, traite_par text
);
create unique index if not exists demandes_une_en_attente on public.demandes (lower(email)) where statut = 'en_attente';

create table if not exists public.limites (cle text primary key, n int not null default 0, debut timestamptz not null default now());

create or replace function public.limiter(p_cle text, p_max int, p_fenetre int) returns boolean
language plpgsql security definer set search_path = public as $$
declare r public.limites;
begin
  insert into public.limites(cle) values (p_cle) on conflict (cle) do nothing;
  select * into r from public.limites where cle = p_cle for update;
  if r.debut < now() - make_interval(secs => p_fenetre) then
    update public.limites set n = 1, debut = now() where cle = p_cle; return true;
  end if;
  if r.n >= p_max then return false; end if;
  update public.limites set n = n + 1 where cle = p_cle; return true;
end $$;
revoke all on function public.limiter(text,int,int) from public, anon, authenticated;

create or replace function public.mon_role() returns text
language sql stable security definer set search_path = public as $$
  select e.role from public.equipe e
  where e.email = lower(coalesce(auth.jwt()->>'email',''))
    and coalesce(auth.jwt()->>'aal','') = 'aal2'
$$;
create or replace function public.est_membre() returns boolean language sql stable as $$ select public.mon_role() is not null $$;
create or replace function public.est_harington() returns boolean language sql stable as $$ select coalesce(public.mon_role() in ('admin','harington'), false) $$;
create or replace function public.est_admin() returns boolean language sql stable as $$ select coalesce(public.mon_role() = 'admin', false) $$;

-- Rôle sans exiger la double authentification (pour orienter l'écran de connexion)
create or replace function public.mon_acces() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'role', (select role from public.equipe where email = lower(coalesce(auth.jwt()->>'email',''))),
    'demande', (select statut from public.demandes where lower(email) = lower(coalesce(auth.jwt()->>'email','')) order by cree_le desc limit 1))
$$;
revoke all on function public.mon_acces() from public, anon;
grant execute on function public.mon_acces() to authenticated;

-- ---------- Ressources (import VSA) ----------
create table if not exists public.ressources (
  id uuid primary key default gen_random_uuid(),
  matricule text unique,
  prenom text, nom text not null,
  email text,
  profil text,               -- poste / profil
  equipe_stet text,          -- équipe ou domaine chez STET
  date_demarrage date,       -- démarrage de la mission chez STET (base de l'alerte 3 ans)
  date_fin date,             -- sortie effective
  statut text not null default 'actif' check (statut in ('actif','sorti')),
  rempl_statut text not null default '' check (rempl_statut in ('','a_lancer','besoin_ouvert','remplacant_identifie','passation','termine')),
  rempl_besoin_id uuid,
  rempl_commentaire text,
  commentaire text,
  source text default 'manuel',
  maj_le timestamptz not null default now()
);

-- ---------- 213 jours travaillés : jours saisis par mois ----------
create table if not exists public.jours (
  ressource_id uuid not null references public.ressources(id) on delete cascade,
  mois text not null check (mois ~ '^\d{4}-\d{2}$'),
  jours numeric(5,2) not null default 0 check (jours >= 0 and jours <= 31),
  primary key (ressource_id, mois)
);
create table if not exists public.parametres (cle text primary key, valeur jsonb not null);
insert into public.parametres values ('plafond_jours', '213') on conflict do nothing;

-- ---------- Besoins, CV envoyés, présentations ----------
create table if not exists public.besoins (
  id uuid primary key default gen_random_uuid(),
  reference text,
  titre text not null,
  profil text,
  description text,
  demandeur text,            -- interlocuteur STET
  equipe_stet text,
  date_ouverture date not null default current_date,
  date_souhaitee date,
  priorite text not null default 'normale' check (priorite in ('haute','normale','basse')),
  statut text not null default 'ouvert' check (statut in ('ouvert','pourvu','perdu','annule','suspendu')),
  remplacement_de uuid references public.ressources(id) on delete set null,
  cree_par text default lower(auth.jwt()->>'email'),
  cree_le timestamptz not null default now()
);
create table if not exists public.positionnements (
  id uuid primary key default gen_random_uuid(),
  besoin_id uuid not null references public.besoins(id) on delete cascade,
  candidat text not null,
  cv_chemin text,
  statut text not null default 'a_envoyer' check (statut in ('a_envoyer','cv_envoye','presentation','retenu','refuse','desiste')),
  envoye_le date,
  presentation_le timestamptz,
  retour_stet text,
  commentaire text,
  cree_le timestamptz not null default now()
);

-- Retour de STET sur un candidat (rôle stet ou Harington)
create or replace function public.retour_candidat(p_id uuid, p_decision text, p_commentaire text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_membre() then raise exception 'Accès refusé'; end if;
  if p_decision not in ('presentation','retenu','refuse') then raise exception 'Décision inconnue'; end if;
  update public.positionnements set statut = p_decision,
    retour_stet = nullif(trim(coalesce(p_commentaire,'')),'')
  where id = p_id and statut <> 'a_envoyer';
  if not found then raise exception 'Candidat introuvable'; end if;
end $$;
revoke all on function public.retour_candidat(uuid,text,text) from public, anon;
grant execute on function public.retour_candidat(uuid,text,text) to authenticated;

-- ---------- COMOP ----------
create table if not exists public.comops (
  id uuid primary key default gen_random_uuid(),
  date_comop date not null,
  titre text not null default 'COMOP',
  statut text not null default 'en_preparation' check (statut in ('en_preparation','pret','tenu')),
  ordre_du_jour text,
  points text,
  decisions text,
  actions jsonb not null default '[]',
  indicateurs jsonb,          -- photo des indicateurs figée à la préparation
  maj_le timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.equipe enable row level security;
alter table public.demandes enable row level security;
alter table public.limites enable row level security;
alter table public.ressources enable row level security;
alter table public.jours enable row level security;
alter table public.parametres enable row level security;
alter table public.besoins enable row level security;
alter table public.positionnements enable row level security;
alter table public.comops enable row level security;

create policy equipe_lire on public.equipe for select to authenticated using (public.est_membre());
create policy equipe_role on public.equipe for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy demandes_lire on public.demandes for select to authenticated using (public.est_admin());

create policy ressources_lire on public.ressources for select to authenticated using (public.est_membre());
create policy ressources_ecrire on public.ressources for all to authenticated using (public.est_harington()) with check (public.est_harington());
create policy jours_lire on public.jours for select to authenticated using (public.est_membre());
create policy jours_ecrire on public.jours for all to authenticated using (public.est_harington()) with check (public.est_harington());
create policy parametres_lire on public.parametres for select to authenticated using (public.est_membre());
create policy parametres_ecrire on public.parametres for all to authenticated using (public.est_admin()) with check (public.est_admin());

create policy besoins_lire on public.besoins for select to authenticated using (public.est_membre());
create policy besoins_creer on public.besoins for insert to authenticated with check (public.est_membre());
create policy besoins_modifier on public.besoins for update to authenticated using (public.est_harington()) with check (public.est_harington());
create policy besoins_supprimer on public.besoins for delete to authenticated using (public.est_harington());

-- STET ne voit pas les candidats encore en présélection chez Harington
create policy pos_lire on public.positionnements for select to authenticated using (public.est_harington() or (public.est_membre() and statut <> 'a_envoyer'));
create policy pos_ecrire on public.positionnements for all to authenticated using (public.est_harington()) with check (public.est_harington());

create policy comops_lire on public.comops for select to authenticated using (public.est_membre());
create policy comops_ecrire on public.comops for all to authenticated using (public.est_harington()) with check (public.est_harington());

-- ---------- CV (stockage privé) ----------
insert into storage.buckets (id, name, public, file_size_limit) values ('cv', 'cv', false, 15728640) on conflict (id) do nothing;
create policy cv_lire on storage.objects for select to authenticated using (bucket_id = 'cv' and public.est_membre()
  and (public.est_harington() or exists (select 1 from public.positionnements p where p.cv_chemin = storage.objects.name and p.statut <> 'a_envoyer')));
create policy cv_ajouter on storage.objects for insert to authenticated with check (bucket_id = 'cv' and public.est_harington());
create policy cv_supprimer on storage.objects for delete to authenticated using (bucket_id = 'cv' and public.est_harington());

-- ---------- Durcissement des fonctions ----------
alter function public.est_membre() set search_path = public;
alter function public.est_harington() set search_path = public;
alter function public.est_admin() set search_path = public;
revoke all on function public.mon_role() from public, anon;
revoke all on function public.est_membre() from public, anon;
revoke all on function public.est_harington() from public, anon;
revoke all on function public.est_admin() from public, anon;
grant execute on function public.mon_role(), public.est_membre(), public.est_harington(), public.est_admin() to authenticated;

-- ---------- Premier administrateur ----------
insert into public.equipe (email, nom, role) values ('wessafi@harington.fr', 'Wadi Essafi', 'admin') on conflict do nothing;

-- ---------- Modèle COMOP STET (UO, ECM, IQ, règle des 3 ans, compte rendu) ----------
alter table public.ressources add column if not exists uo text;
alter table public.ressources add column if not exists ecm text;
alter table public.ressources add column if not exists date_sortie date;          -- sortie ajustée (sinon fin juin / fin décembre après 3 ans)
alter table public.ressources add column if not exists regle_jours numeric(6,2);  -- objectif annuel particulier (sinon 213 au prorata)
alter table public.ressources add column if not exists rempl_remplacant text;
alter table public.ressources add column if not exists rempl_demarrage date;
alter table public.ressources drop constraint if exists ressources_rempl_statut_check;
alter table public.ressources add constraint ressources_rempl_statut_check check (rempl_statut in ('','a_lancer','en_reflexion','besoin_ouvert','remplacant_identifie','effectue','prolongee','pas_de_remplacement'));
alter table public.besoins add column if not exists num_uo text;
alter table public.besoins add column if not exists ref_oalia text;
alter table public.besoins add column if not exists typologie text;
alter table public.besoins add column if not exists seniorite text;
alter table public.besoins add column if not exists specificite text;
alter table public.besoins add column if not exists suivi text;
alter table public.positionnements add column if not exists date_retour_prescripteur date;
alter table public.positionnements add column if not exists go_nogo text not null default '' check (go_nogo in ('','go','nogo'));
alter table public.positionnements add column if not exists date_retour_entretien date;
alter table public.positionnements add column if not exists date_debut_mission date;
alter table public.positionnements add column if not exists iq1 numeric(5,1);
alter table public.positionnements add column if not exists iq3 numeric(5,1);
alter table public.positionnements add column if not exists iq4 numeric(5,1);
alter table public.positionnements add column if not exists iq5 numeric(5,1);
alter table public.comops add column if not exists cr jsonb not null default '{}';
insert into public.parametres values ('fermeture_stet', '5') on conflict do nothing;
insert into public.parametres values ('seuils_iq', '{"iq1":5,"iq3":5,"iq4":10,"iq5":5}') on conflict do nothing;

-- ---------- TJM et consultants hors CDC ----------
alter table public.ressources add column if not exists hors_cdc boolean not null default false;  -- hors CDC : 213 jours seulement
create table if not exists public.tjm (
  ressource_id uuid not null references public.ressources(id) on delete cascade,
  annee int not null,
  tjm_actuel numeric(8,2), tjm_grille numeric(8,2), statut_collab text, tjm_cible numeric(8,2), commentaire text,
  maj_le timestamptz not null default now(),
  primary key (ressource_id, annee)
);
alter table public.tjm enable row level security;
create policy tjm_lire on public.tjm for select to authenticated using (public.est_membre());
create policy tjm_ecrire on public.tjm for all to authenticated using (public.est_harington()) with check (public.est_harington());
