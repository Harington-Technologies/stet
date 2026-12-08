# Harry Pilot · STET

Pilotage du centre de compétences Harington chez STET — https://stet.harrypilot.fr

Site statique (GitHub Pages, branche `main`, racine). Données et sécurité : projet Supabase dédié **harrypilot-stet** (`cmuyfhcynjnyjcdzunka`, Paris).

## Modules
- **Ressources** : consultants en mission, import d'un export VSA (Excel/CSV, colonnes choisies à l'import), date de démarrage de mission.
- **213 jours** : jours travaillés par consultant et par mois, projection sur l'année avec les jours ouvrés (fériés français), jours de congés à poser pour rester sous le plafond.
- **Besoins et candidats** : besoins STET, CV (stockage privé), CV envoyés, présentations, retours de STET.
- **Remplacements 3 ans** : alerte à l'approche des 3 ans de mission (rouge < 3 mois ou dépassé, orange < 6 mois), suivi du remplacement et ouverture du besoin.
- **COMOP** : préparation (indicateurs figés, ordre du jour), points, décisions, actions reprises d'un COMOP à l'autre, impression PDF.
- **Droits et accès** : demandes, rôles, retrait, réinitialisation de la double authentification, plafond de jours.

## Sécurité
- Création de compte → confirmation de l'adresse → validation par un administrateur (ou adresse autorisée à l'avance).
- Double authentification (application TOTP) obligatoire ; les règles RLS exigent `aal2`.
- Rôles : `admin`, `harington`, `stet`. STET ne voit pas les candidats en présélection Harington.
- Déconnexion après 30 minutes d'inactivité.

## Fichiers
- `index.html` : le pilotage · `connexion.html` : connexion, création d'accès, double authentification
- `assets/js/config.js` : URL et clé publishable Supabase (publiques)
- `supabase/schema.sql` : tables, RLS, stockage · `supabase/functions/stet-acces` : comptes et e-mails (Resend)

## Secrets Supabase à renseigner (fonction `stet-acces`)
`RESEND_API_KEY`, `NOTIFY_FROM` (ex. `Harry Pilot <pilot@harrypilot.fr>`), `STET_SITE` (facultatif, par défaut https://stet.harrypilot.fr).
