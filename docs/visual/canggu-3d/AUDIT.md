# Audit 3D — Island Story Canggu (lot 0, aucun changement de rendu)

Date: 2026-12-20
Branche: `feat/canggu-3d-audit` (base: `origin/feat/canggu-quality`, PR #82 ouverte)
Worktree: `/Users/noeplantier/MetaCity-canggu3d`

## Périmètre / contraintes respectées

- Aucun changement de rendu dans ce lot (outils + audit uniquement).
- Références visuelles présentes localement dans `/Users/noeplantier/MetaCity/refs/` (01,02,03,04,06 surtout) : **non commitées, non utilisées comme textures**. Je ne peux pas les afficher dans ce modèle (pas d'entrée image), donc l'audit visuel est basé sur le code, les mesures et les captures produites par le moteur.
- Aucun téléchargement, aucun push/PR, aucun `gh-pages`, aucun arrêt du serveur port 8123.
- Aucune dépendance npm ajoutée.

## Outils ajoutés / adaptés (lot 0)

- Copié `tools/story-play.mjs` et `tools/story-lib.mjs` depuis `/Users/noeplantier/MetaCity/opencode/`.
- Ajouté 21 vues story dans `tools/visual_views.mjs` (1 vue par étape des 7 quêtes Canggu, ids `*-s{0,1,2}-*`) en plus des 8 vues existantes.

## Mesures de départ (headless Chrome, Apple M3, aucune mesure iPhone réelle)

Source: `/tmp/canggu-audit-base/results.json` (36 captures: 6 vues story x 3 moods x 2 tailles).

| Vue (phone) | day ms | golden ms | evening ms | draws (day) | ktris (day) | props | glMB (day) |
|---|---:|---:|---:|---:|---:|---:|---:|
| market | 9.0 | 12.4 | 14.4 | 255 | 731 | 69 | 73.2 |
| gate | 9.4 | 11.9 | 12.6 | 256 | 795 | 27 | 73.1 |
| beach | 5.7 | 8.0 | 9.9 | 140 | 276 | 14 | 73.0 |
| procession | 9.0 | 12.2 | 12.2 | 266 | 827 | 34 | 73.1 |
| closeup | 11.3 | 12.4 | 14.1 | 277 | 1121 | 8 | 73.4 |
| warung | 7.5 | 9.0 | 15.5 | 220 | 570 | 50 | 73.4 |

| Vue (desktop 1440x900) | day ms | golden ms | evening ms | draws (day) | ktris (day) | glMB (day) |
|---|---:|---:|---:|---:|---:|---:|
| market | 7.6 | 11.6 | 10.7 | 314 | 939 | 103.0 |
| gate | 6.6 | 8.6 | 9.8 | 324 | 958 | 103.0 |
| beach | 4.4 | 5.6 | 6.2 | 147 | 276 | 102.9 |
| procession | 6.9 | 9.0 | 9.4 | 288 | 834 | 103.0 |
| closeup | 7.0 | 8.8 | 13.9 | 323 | 1155 | 103.3 |
| warung | 5.7 | 12.4 | 12.5 | 255 | 571 | 103.3 |

Observations budget:
- Frame (desktop): 4.4–13.9 ms (plafond 12 ms, quelques pics golden/evening à surveiller; closeup evening 13.9 ms).
- Triangles: 276k–1155k (plafond 2M OK).
- Mémoire GL mesurée: ~73 MB phone / ~103 MB desktop (proxy WebGL, pas mémoire textures totale iOS; le plafond demandé "mémoire de textures ajoutée" reste à mesurer précisément au lot 1).
- Assets modèles story: ~2.3 Mo sur disque (`web/assets/models`, 37 fichiers) — sous plafond 25 Mo.

Source quêtes (phone): `/tmp/canggu-audit-quests/results.json` (15 vues x 3 moods). Plage: 5.5–14.4 ms, 147–277 draws, 369–1142 ktris.

## Vérifications (lot 0)

- `node --test tools/test_web.mjs` : **32/32 pass**.
- `node tools/story-play.mjs web` : **55/55 pass** (parcours complet 7 quêtes, sauvegarde/reload, reset, pas d'erreurs console/page).
- Captures de référence story générées (pas de comparaison pixel automatisée aux 10 vues "viewer" ici; aucun changement de rendu fait).

## Défauts constatés (classés, par importance)

### D1 — Objets de quête en 2D (bloquant réalisme "quête")
- `story.js` dessine les props de quête via `drawProp()` (canvas 2D) pour `sluice/board/offering/banner/basket` (les icônes/props 2D).
- Impact: quêtes 1/3/4/5/7 montrent un objet d'objectif en dessin plat, incohérent avec la scène 3D.
- Fichiers: `web/js/story.js` (`drawProp`), `web/js/characters.js` (`drawProp` sprite 2D).

### D2 — Personnages 3D procéduraux lisses / visages simplifiés / animation limitée
- `characters.js` construit les corps en code (Crew 13 os) mais visages/mains/cheveux/matériaux restent simplifiés (formes lisses, peu de traits lisibles à 3 m).
- Deux systèmes coexistent: `characters.js` (Crew/code) et GLB people/figures via `models.js` (`man.glb`, `woman.glb`, `farmer.glb`, etc.) selon `story.js`/`story-data.js`. Il faut choisir un seul style (règle du brief).
- Animation: marche/course/repos basiques; manque clignement/regard/pieds antidérapants/gestes de quête dédiés (agenouiller, porter, remettre, travailler contextualisé).

### D3 — Matières/sols/murs plats, motifs procéduraux visibles
- `surfaces.js` fournit des textures procédurales (motifs), mais rendu proche caméra reste "pattern" (sols/murs/plage/pavage) sans relief PBR convaincant ni usure crédible.
- Plage pâle/plate, murs/plâtres sans micro-relief.

### D4 — Végétation/arbre/palmiers/toits facettés, répétition
- Arbres/palmiers/toits rendus en facettes/instances simples; feuilles non découpées individuellement, peu de vent visible proche caméra.
- Plantes traversables (collision plantes à traiter lot 10).

### D5 — Lumière/ciel/soir
- `grade.js` a un grade doré/soir basique; ciel de jour peut paraître gris/pâle selon vue (déjà noté slice-g). Soir parfois sombre/peu lisible sur personnages.
- Ombres de contact/occlusion locale limitées; cohérence soleil/ombres à valider par captures après lot 1.

### D6 — Eau/mer simplifiée
- Eau présente mais manque Fresnel/reflets nets/écume/sillage lisibles au niveau "près caméra".

### D7 — Petits éléments encore 2D/peu crédibles
- Libellules/poissons/quelques éléments de faune peuvent rester sprites 2D (`animals.js` dessine en 2D). Collisions plantes absentes.

## Défauts par quête (à traiter lots 3-9)

| Quête | Lieu / étapes (m) | Défauts spécifiques visibles/probables | Priorité lot |
|---|---|---|---|
| 1. L'eau du subak (Wayan -380,-110; vanne -292,92) | talk/goto/return | Objet vanne/bouchon de quête en 2D; rizières/terrasses peu organiques; eau de canal sans reflets/Fresnel; Wayan (habit travail, chapeau, houe) non spécifique; pas d'animation "dégager la feuille"; récompense bracelet non visible en 3D. | 3 |
| 2. Le warung de Canggu (Ayu -670,170; Putu -496,177) | talk/talk/return | Warung/étal/ardoise/bocaux simplifiés; pas de nasi campur 3D; remise à deux mains non animée; scooter/casque/sacs de Putu à vérifier en 3D dédié; récompense assiette non visible. | 4 |
| 3. Le sunset du beach club (Made -860,790; club -1066,706) | talk/goto/photo | Planche/latte/dérives en 2D ou simplifié; atelier shape absent/pauvre; plage pâle plate; mer peu scintillante; photo ne montre pas clairement "rendu réel" scénarisé; ombres longues dorées à renforcer. | 5 |
| 4. Les canang du matin (Ketut -547,23; porte -540,20) | talk/goto/return | Offrande canang en 2D; porte/candi bentar/poleng/tedung stylisés; pas d'encens/fumée; animation agenouillé + sembah + pose à deux mains manquante; ceinture récompense non visible. | 6 |
| 5. La procession (Luh -524,34; place -546,30) | talk/goto/return | Procession/proxys 3D basiques (`procession.glb` simple? à vérifier) mais pas de gebogan portés sur tête crédibles, tenues cérémonie détaillées, pas de pas varié anti-clone; besoin de respect/sobriété. | 7 |
| 6. Le panier du marché (Nengah -700,199; Ayu -670,170) | talk/talk/return | Panier/balances/fruits en 2D/instanciation simple; étals/bâches/parasols peu détaillés; portage panier absent; récompense paquet feuille non visible. | 8 |
| 7. Le filet du jukung (Gede -1062,714; filet -1072,710) | talk/goto/return | Filet en 2D; jukung/cordages/flotteurs/mailles insuffisants; sable sans empreintes/bord mouillé crédible; vagues/écume limitées; animation ramasser filet manquante; récompense "place gardée" non mise en scène. | 9 |

## Captures lot 0

Captures générées localement (non destinées aux refs, juste état actuel):
- Baseline 6 vues x 3 moods x 2 tailles: `/tmp/canggu-audit-base/` (aussi copiées dans `docs/visual/canggu-3d/` pour consultation locale pendant l'audit).
- Vues par étape de quête (15 vues x 3 moods x phone): `/tmp/canggu-audit-quests/`.

Note: je n'ai pas ajouté ces PNG au commit par défaut (volume). L'AUDIT référence les chemins locaux; les captures peuvent être régénérées avec:

```bash
node tools/visual_views.mjs web --out /tmp/canggu-audit-base --views market,gate,beach,procession,closeup,warung --moods day,golden,evening --sizes phone,desktop
node tools/visual_views.mjs web --out /tmp/canggu-audit-quests --views subak-s0-talk-wayan,subak-s1-goto,warung-s0-talk-ayu,warung-s1-talk-putu,planche-s0-talk-made,planche-s1-goto,planche-s2-photo,canang-s0-talk-ketut,canang-s1-goto,procession-s0-talk-luh,procession-s1-goto,marche-s0-talk-nengah,marche-s1-talk-ayu,filet-s0-talk-gede,filet-s1-goto --moods day,golden,evening --sizes phone
```

## Plan proposé (lots suivants, sans exécution)

- Lot 1 (matière/lumière, mode histoire uniquement): PBR simplifié, textures couleur/relief/rugosité générées par outils, AO cuite, ombres contact, shadow map personnages/objets, tone mapping jour, AA. Mesurer avant/après.
- Lot 2 (personnages): héros d'abord, puis validation utilisateur, puis voisins/figurants/procession. Unifier style (choisir Crew/code vs GLB) et ajouter animations/visages/mains.
- Lots 3-9: une quête par lot, objet 3D + animation + récompense visible + capture proche.
- Lot 10: continuité (rues, toits, palmiers, mer, ciel, animaux tous 3D, collisions plantes).

## Limites explicites

- Aucune capture/validation sur iPhone réel.
- Je n'ai pas pu inspecter visuellement les PNG de référence `refs/` via le modèle (pas d'entrée image). Les critères "réaliste" devront être vérifiés sur captures générées par comparaison humaine aux refs locales.
- Le lot 0 ne modifie pas le rendu: les défauts ci-dessus sont un audit de départ, pas des régressions.
