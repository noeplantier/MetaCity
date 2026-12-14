# MetaCity API (Cloudflare Worker + D1)

Backend optionnel de MetaCity Preview V2.5 / Studio V1. Le site fonctionne sans lui : le frontend garde ses événements en `sessionStorage`, les formulaires affichent un message clair et les partenaires retombent sur `data/partners.json`.

## Routes

| Route | Auth | Rôle |
|---|---|---|
| `GET /api/health` | non | `{ "ok": true }` |
| `POST /api/events` | non | Tableau de 1 à 50 événements anonymes. |
| `POST /api/leads` | non | Demande de démo avec `consent: true`. |
| `GET /api/stats` | `STATS_TOKEN` | Agrégats des 30 derniers jours. |
| `GET /api/partners` | non | Partenaires `active=1` uniquement, groupés par district. |
| `GET /api/partners/:district` | non | Partenaire actif d'un district ou 404. |
| `GET /api/admin/partners` | `STUDIO_TOKEN` | Tous les partenaires (actifs et inactifs). |
| `PUT /api/admin/partners/:district` | `STUDIO_TOKEN` | Crée ou met à jour un partenaire. |
| `DELETE /api/admin/partners/:district` | `STUDIO_TOKEN` | Désactive un partenaire (`active=0`), sans supprimer la ligne. |
| `GET /api/admin/leads?limit=50` | `STUDIO_TOKEN` | Derniers leads (max 100). |
| `GET /api/admin/stats` | `STUDIO_TOKEN` | Mêmes agrégats que `/api/stats`. |
| `OPTIONS` | non | Prévol CORS sur toutes les routes. |

CORS : `https://noeplantier.github.io` et `http://localhost:8017` (ou `ALLOWED_ORIGIN`). Corps limité à 32 Ko. Aucune IP, aucun User-Agent, aucun cookie et aucun contenu de lead dans les événements ou les logs. Les tokens ne sont jamais loggés.

## Déploiement

```bash
cd server
wrangler login
```

La base D1 `metacity` existe déjà (`database_id` dans `wrangler.toml`). Appliquer les migrations depuis la racine du dépôt :

```bash
wrangler d1 execute metacity --file=server/schema.sql --config server/wrangler.toml
wrangler d1 execute metacity --file=server/migrations/002_partners.sql --config server/wrangler.toml
```

Configurer les secrets (jamais dans le dépôt) :

```bash
wrangler secret put STATS_TOKEN --config server/wrangler.toml
wrangler secret put STUDIO_TOKEN --config server/wrangler.toml
```

Déployer :

```bash
wrangler deploy --config server/wrangler.toml
```

`wrangler deploy` affiche l'URL du Worker, par exemple `https://metacity-api.<compte>.workers.dev`.

## Brancher le frontend

Remplacez la valeur vide de `<meta name="metacity-api" content="">` dans `index.html`, `business.html`, `stats.html` et `studio.html` par l'URL du Worker, puis publiez `gh-pages`. Laissez-la vide pour rester en mode hors-ligne sans backend.

- `stats.html` accepte le token dans le champ (`STATS_TOKEN`).
- `studio.html` stocke le token en `sessionStorage` sous `mc-studio-token` (`STUDIO_TOKEN`), jamais en `localStorage`, jamais dans l'URL.

## Vérification

```bash
curl https://metacity-api.<compte>.workers.dev/api/health
curl https://metacity-api.<compte>.workers.dev/api/partners
curl -H "Authorization: Bearer $STATS_TOKEN" https://metacity-api.<compte>.workers.dev/api/stats
curl -H "Authorization: Bearer $STUDIO_TOKEN" https://metacity-api.<compte>.workers.dev/api/admin/partners
```

Le service worker du site ne contient pas le Worker : celui-ci est hébergé par Cloudflare, pas mis en cache par la PWA. Les routes admin ne sont jamais mises en cache.
