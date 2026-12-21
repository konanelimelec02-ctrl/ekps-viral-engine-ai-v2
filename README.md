# EKPS VIRAL ENGINE AI V2

**Conçu et développé par EK POINT SERVICES (EKPS).**

Nouvelle base indépendante pour la création, l'organisation et l'optimisation de contenus Facebook.

## Stack technique

- Cloudflare Workers pour les routes API.
- Cloudflare Workers Static Assets pour l'interface web.
- Cloudflare D1 pour les brouillons, réglages et futures métriques.
- JavaScript natif, HTML et CSS (sans framework obligatoire).

## État de cette première livraison

- [x] Nouvelle interface responsive jaune/noir.
- [x] Routes API de santé, résumé et gestion des brouillons.
- [x] Schéma D1 initial et index.
- [x] Protection des routes privées par secret administrateur.
- [ ] Création et liaison d'une nouvelle base D1.
- [ ] Définition du secret `ADMIN_API_KEY`.
- [ ] Connexion officielle à une Page Facebook via Meta.
- [ ] Assistant IA, tendances et programmation/publication.

Les statistiques affichées proviennent des enregistrements réels. Aucune donnée fictive n'est préchargée. La connexion Facebook et les fonctions IA ne sont pas prétendues opérationnelles dans cette fondation.

## Préparation locale

1. Installer Node.js LTS.
2. Dans ce dossier : `npm install`.
3. Créer la base D1, puis ajouter son identifiant dans `wrangler.toml` en suivant la section ci-dessous.
4. Appliquer la migration : `npm run db:remote`.
5. Définir le secret : `npx wrangler secret put ADMIN_API_KEY`.
6. Lancer : `npm run dev` ; puis déployer avec `npm run deploy`.

## Configuration D1

Après avoir créé une NOUVELLE base dans Cloudflare, décommenter ce bloc dans `wrangler.toml` et remplacer l'identifiant par celui fourni par Cloudflare :

```toml
[[d1_databases]]
binding = "DB"
database_name = "ekps-viral-engine-ai-v2-db"
database_id = "IDENTIFIANT_D1_FOURNI_PAR_CLOUDFLARE"
migrations_dir = "migrations"
```

Ne pas copier l'identifiant ou la configuration de l'ancien projet.

## Secret administrateur

Créer une clé longue, unique et difficile à deviner, puis l'enregistrer comme secret Worker :

```bash
npx wrangler secret put ADMIN_API_KEY
```

Ne jamais mettre cette clé dans `wrangler.toml`, dans un fichier du dépôt GitHub, ni dans le code public. Dans l'interface, elle est conservée uniquement dans la session du navigateur.

## Endpoints

- `GET /api/health` : état non sensible de la configuration.
- `GET /api/summary` : compteurs (clé admin requise).
- `GET /api/posts` : derniers brouillons (clé admin requise).
- `POST /api/posts` : enregistrement d'un brouillon (clé admin requise).

Les routes privées attendent l'en-tête `x-ekps-admin-key`.

## Sécurité et limites

Cette première base n'implémente pas encore les comptes utilisateurs, les rôles, la connexion Meta OAuth ni la publication automatique. La clé administrateur est une protection initiale des routes privées, pas un système complet de gestion multi-utilisateur. La publication automatique sera ajoutée uniquement via les API officielles de Meta et après autorisations appropriées.
