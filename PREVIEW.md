# MetaCity Preview V2

Preview commercial de la WebApp : visite 3D embarquable, CTA de réservation, événements anonymes, demande de démo et statistiques agrégées. **Tarifs et démo : [business.html](business.html) · Statistiques : [stats.html](stats.html).**

## Intégrer une iframe

```html
<iframe
  src="https://noeplantier.github.io/MetaCity/?embed=1&city=paris&district=LeMarais"
  title="Visite 3D du Marais"
  loading="lazy"
  allow="fullscreen"
  style="width:100%;height:520px;border:0;overflow:hidden"
  referrerpolicy="strict-origin-when-cross-origin"></iframe>
```

`?embed=1` masque le header, la recherche, l'installation, À propos et les grands panneaux. Le canvas occupe 100 % du conteneur ; seuls subsistent le nom du quartier, le sélecteur de mode compact et la carte partenaire active. Aucun scroll horizontal.

## Paramètres disponibles

| Paramètre | Exemple | Effet |
|---|---|---|
| `embed` | `?embed=1` | Active le mode intégrable. |
| `city` | `?city=tokyo` | Ouvre la ville ; inconnue → première ville. |
| `district` | `?district=Shibuya` | Ouvre le quartier ; inconnu → premier quartier de la ville. |
| `golden` | `?golden=1` | Démarre en Golden Hour. |
| `#city/district` | `#paris/LeMarais` | Deep link conservé par l'historique. |

Bali s'appelle `denpasar` dans l'URL (`?city=denpasar&district=Canggu`). Les quatre modes, le drone, le hors-ligne et les deep links restent disponibles.

## Ajouter un partenaire

Éditez `web/data/partners.json`. Une carte n'apparaît **que si `active: true`** et qu'une URL réelle est fournie ; aucune donnée n'est inventée. Les trois entrées livrées sont désactivées.

```json
{
  "Canggu": {
    "active": false,
    "name": "À remplacer",
    "category": "Villa",
    "url": "",
    "cta": "Réserver cette villa",
    "disclosure": "Partenaire",
    "utm": "?utm_source=metacity&utm_medium=preview&utm_campaign=canggu"
  }
}
```

L'URL de réservation est construite automatiquement comme `url + utm`. Le CTA s'ouvre dans un nouvel onglet avec `rel="noopener"`. Sans partenaire actif, rien n'est affiché ; le canvas n'est jamais bloqué. `partners.json` est dans le shell du service worker : recharger la page après un changement.

## Brancher le backend

Le site reste pleinement utilisable sans backend. Pour activer la collecte, déployez le Worker Cloudflare décrit dans [`server/README.md`](../server/README.md), puis remplacez la valeur vide de :

```html
<meta name="metacity-api" content="">
```

dans `index.html`, `business.html` et `stats.html` par l'URL du Worker, par exemple `https://metacity-api.<compte>.workers.dev`. Sans cette meta, les événements restent en `sessionStorage` (50 max) et sont repris dès qu'un endpoint est configuré.

## Format des événements

`track(name, props)` ajoute `{ name, props, t }` dans une file `sessionStorage` (50 max). Envoi toutes les 10 secondes ou après 10 événements vers `${API}/api/events` avec `fetch(..., { keepalive: true })`, corps JSON et `Content-Type: text/plain;charset=UTF-8` (pas de prévol CORS). `sendBeacon` sert uniquement de repli same-origin. La file n'est vidée qu'après un envoi accepté ; en cas d'échec, les 50 derniers événements sont conservés. Aucun cookie, identifiant ou fingerprint.

| Événement | Propriétés |
|---|---|
| `preview_open` | `city`, `district`, `embed`, `referrer` |
| `embed_open` | `city`, `district` |
| `partner_impression` | `district` (une seule fois par quartier et par session) |
| `mode_change` | `mode` |
| `poi_open` | `poi`, `district` |
| `booking_click` | `partner`, `district` |
| `share_click` | `method` (`native` ou `clipboard`) |
| `lead_submit` | `city`, `type` |
| `session_end` | `duration` (secondes), `districts` (nombre vu) |

Le partage utilise `navigator.share` quand il existe, sinon le presse-papiers, avec `?utm_source=share&utm_medium=web` et une confirmation de 2 secondes.

## Limites et confidentialité

- Données anonymes : aucun compte, cookie, identifiant personnel ou empreinte ; le formulaire n'envoie rien sans consentement explicite.
- Le formulaire ne recharge pas la page, garde la saisie en cas d'erreur et affiche « Le service est momentanément indisponible. » sans backend.
- `stats.html` demande un token et n'affiche que des agrégats ; un 401 affiche « Token invalide », une API absente affiche « Backend non configuré ».
- Le site fonctionne hors ligne : cache `metacity-web-5` pour le shell web ; le Worker Cloudflare n'est pas mis en cache.
- Le CTA est un lien sortant : la réservation est traitée par le site du partenaire, pas par MetaCity.
- Données cartographiques © contributeurs OpenStreetMap (ODbL).
