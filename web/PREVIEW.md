# MetaCity Preview V1

Preview commercial de la WebApp : un quartier 3D, un CTA partenaire, un partage et un tracking anonyme. Aucun backend n'est nécessaire.

## Intégrer une iframe

```html
<iframe
  src="https://metacity.example/?embed=1&city=paris&district=LeMarais"
  title="Visite 3D du Marais"
  loading="lazy"
  allow="fullscreen"
  style="width:100%;height:520px;border:0;overflow:hidden"
  referrerpolicy="strict-origin-when-cross-origin"></iframe>
```

`?embed=1` masque le header, la recherche, l'installation, À propos et les grands panneaux. Le canvas occupe 100 % du conteneur ; seuls subsistent le nom du quartier, le sélecteur de mode compact et la carte partenaire. Aucun scroll horizontal.

## Paramètres disponibles

| Paramètre | Exemple | Effet |
|---|---|---|
| `embed` | `?embed=1` | Active le mode intégrable. |
| `city` | `?city=tokyo` | Ouvre la ville ; inconnue → première ville. |
| `district` | `?district=Shibuya` | Ouvre le quartier ; inconnu → premier quartier de la ville. |
| `golden` | `?golden=1` | Démarre en Golden Hour. |
| `#city/district` | `#paris/LeMarais` | Deep link conservé par l'historique. |

Les quatre modes (Ensemble, Lieux, Drone, Rue), le drone, le hors-ligne et les deep links restent disponibles.

## Ajouter un partenaire

Éditez `web/data/partners.json` avec une clé par identifiant de quartier (`Canggu`, `LeMarais`, `Shibuya` inclus) :

```json
{
  "Canggu": {
    "name": "Villa Example",
    "category": "Villa",
    "url": "https://example.com/book",
    "cta": "Réserver cette villa",
    "disclosure": "Partenaire"
  }
}
```

La carte compacte s'affiche uniquement pour le quartier courant, en bas à droite sur desktop et au-dessus de la navigation sur mobile. Le CTA s'ouvre dans un nouvel onglet avec `rel="noopener"`. Sans partenaire, rien n'est affiché ; le canvas n'est jamais bloqué. Le fichier est dans le shell du service worker : recharger la page après un changement.

## Format des événements

`track(name, props)` ajoute un événement `{ name, props, t }` dans une file `sessionStorage` (50 max). Envoi toutes les 10 secondes ou après 10 événements via `navigator.sendBeacon` vers `/api/events`, sinon `fetch(..., { keepalive: true })`. Si l'endpoint n'existe pas, la file est vidée silencieusement. Aucun cookie, identifiant ou fingerprint.

| Événement | Propriétés |
|---|---|
| `preview_open` | `city`, `district`, `embed`, `referrer` |
| `mode_change` | `mode` |
| `poi_open` | `poi`, `district` |
| `booking_click` | `partner`, `district` |
| `share_click` | `method` (`native` ou `clipboard`) |
| `session_end` | `duration` (secondes), `districts` (nombre vu) |

Le partage utilise `navigator.share` quand il existe, sinon le presse-papiers, avec `?utm_source=share&utm_medium=web` et une confirmation de 2 secondes.

## Limites et confidentialité

- Données anonymes : aucun compte, cookie, identifiant personnel ou empreinte du navigateur ; seul le referrer fourni par le navigateur est transmis avec `preview_open`.
- Le tracking est non bloquant, silencieux en cas d'erreur 404 ou hors ligne ; le rendu 3D reste prioritaire.
- Le mode embed est un habillage de la même page, sans build ni dépendance : l'iframe charge le shell existant (cache `metacity-web-4`).
- Le CTA est un lien sortant : la réservation est traitée par le site du partenaire, pas par MetaCity.
- Les données cartographiques restent © contributeurs OpenStreetMap (ODbL) ; les partenaires sont des exemples et doivent être remplacés avant production.
