# Harry Pilot · STET

Pilotage du centre de compétences Harington chez STET — https://stet.harrypilot.fr

Site statique (GitHub Pages, branche `main`, racine). Données et sécurité : projet Supabase dédié **harrypilot-stet** (`cmuyfhcynjnyjcdzunka`, Paris).

## Modules
- **Ressources** : consultants en mission (UO, ECM, profil, date d'entrée), import d'un export VSA.
- **213 jours et IQ7** : jours travaillés par mois (saisie ou import du suivi Excel), calendrier STET (fériés, lundi de Pentecôte travaillé), objectif au prorata pour les arrivées en cours d'année, jours à poser avec et sans la fermeture STET, taux d'activité IQ7.
- **Consultations et UO** : demandes d'UO (num UO, réf. Oalia, typologie, séniorité, spécificité, prescripteur), propositions (envoi, retour, Go/NoGo, présentation, retour après entretien, début de mission), CV, KPI IQ1/IQ3/IQ4/IQ5 en jours ouvrés (calculés ou saisis), retours de STET.
- **Règle des 3 ans** : sortie en fin juin ou fin décembre qui suit les 3 ans (ajustable), suivi du remplacement (remplaçant, démarrage, prolongation, pas de remplacement), ouverture de la consultation.
- **COMOP** : indicateurs figés, plan d'action du précédent COMOP, relevé de décisions, compte rendu pré-rempli ; génération du support et du compte rendu en PowerPoint à la charte Harington (`assets/js/comop-pptx.js`, pptxgenjs dans le navigateur).
- **TJM** : TJM actuel, grille CDC, statut, cible de l'année et hausse, par ECM (visible par STET, modifiable par Harington). Consultants hors CDC : comptés dans les 213 jours uniquement.
- **Droits et accès** : demandes, rôles, retrait, réinitialisation de la double authentification, paramètres (plafond, fermeture STET, seuils IQ).

## Sécurité
- Création de compte → confirmation de l'adresse → validation par un administrateur (ou adresse autorisée à l'avance).
- Double authentification (application TOTP) obligatoire ; les règles RLS exigent `aal2`.
- Rôles : `admin`, `harington`, `stet`. STET ne voit pas les candidats en présélection Harington.
- Déconnexion après 30 minutes d'inactivité.

## Fichiers
- `index.html` + `assets/js/pilotage.js` : le pilotage · `connexion.html` : connexion, création d'accès, double authentification
- `assets/js/config.js` : URL et clé publishable Supabase (publiques)
- `supabase/schema.sql` : tables, RLS, stockage · `supabase/functions/stet-acces` : comptes et e-mails (Resend)

## Secrets Supabase à renseigner (fonction `stet-acces`)
`RESEND_API_KEY`, `NOTIFY_FROM` (ex. `Harry Pilot <pilot@harrypilot.fr>`), `STET_SITE` (facultatif, par défaut https://stet.harrypilot.fr).
