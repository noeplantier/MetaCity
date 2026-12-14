# MetaCity API (Cloudflare Worker + D1)

Backend optionnel de MetaCity Preview V2. Le site fonctionne sans lui : le frontend garde ses événements en `sessionStorage` et les formulaires affichent un message clair.

## Routes

| Route | Rôle |
|---|---|
| `GET /api/health` | `{ "ok": true }` |
| `POST /api/events` | Tableau de 1 à 50 événements anonymes. |
| `POST /api/leads` | Demande de démo avec `consent: true`. |
| `GET /api/stats` | Agrégats des 30 derniers jours, token requis. |
| `OPTIONS` | Prévol CORS sur toutes les routes. |

CORS : `https://noeplantier.github.io` et `http://localhost:8017` (ou `ALLOWED_ORIGIN`). Corps limité à 32 Ko. Aucune IP, aucun User-Agent, aucun cookie et aucun contenu de lead dans les événements ou les logs.

## Déploiement

```bash
cd server
wrangler login
wrangler d1 create metacity
```

Copiez l'`database_id` renvoyée dans `wrangler.toml` (`database_id = "..."`), puis, depuis la racine du dépôt, créez les tables :

```bash
wrangler d1 execute metacity --file=server/schema.sql --config server/wrangler.toml
wrangler secret put STATS_TOKEN --config server/wrangler.toml
wrangler deploy --config server/wrangler.toml
```

Le secret `STATS_TOKEN` ne doit jamais être écrit dans le dépôt. `wrangler deploy` affiche l'URL du Worker, par exemple `https://metacity-api.<compte>.workers.dev`.

## Brancher le frontend

Remplacez la valeur vide de `<meta name="metacity-api" content="">` dans `index.html`, `business.html` et `stats.html` par l'URL du Worker, puis publiez `gh-pages`. Laissez-la vide pour rester en mode hors-ligne sans backend.

Le tableau de bord `stats.html` accepte le token soit dans le champ, soit en `Authorization: Bearer <STATS_TOKEN>`.

## Vérification

```bash
curl https://metacity-api.<compte>.workers.dev/api/health
curl -H "Authorization: Bearer $STATS_TOKEN" https://metacity-api.<compte>.workers.dev/api/stats
```

Le service worker du site ne contient pas le Worker : celui-ci est hébergé par Cloudflare, pas mis en cache par la PWA.
