# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commandes

```bash
npm run dev      # serveur de développement → http://localhost:5173
npm run build    # build de production (vérifie aussi les erreurs de compilation)
npm run preview  # prévisualiser le build de production
```

Pas de linter ni de tests configurés. `npm run build` est le moyen le plus rapide de détecter les erreurs.

## Prérequis

L'API cible est `gpf-warehouse` qui doit tourner sur `http://localhost:8080` (via `docker-compose-full.yml` dans `/home/GJatteau/git/gpf-warehouse`). Le proxy Vite redirige `/api/*` → `http://localhost:8080/*` pour éviter les problèmes CORS en dev.

## Architecture

### Authentification

Pas d'OAuth2. Chaque requête API porte le header `X-Keycloak-Id` avec l'UUID du compte sélectionné. Les 4 comptes provisionnés sont définis dans `src/auth/identity.js` — `identity.accountId` est un objet `reactive` Vue lu à chaque appel dans `src/api/client.js`.

### Couche API (`src/api/`)

- `client.js` : fonction `request(method, path, body)` centrale — lit `identity.accountId`, préfixe le path avec `/api`, gère la désérialisation JSON. Exposé via `api.get/post/put/patch/delete`. `api.uploadFile(path, file)` envoie un `multipart/form-data` (sans `Content-Type` JSON) pour le dépôt de fichiers de livraison.
- `configTemplates.js` : templates JSON par défaut pour chacun des 10 types de configuration (`WFS`, `WMS-VECTOR`, `WMTS-TMS`, `WMS-RASTER`, `DOWNLOAD`, `ITINERARY-ISOCURVE`, `ALTIMETRY`, `SEARCH`, `VECTOR-TMS`, `API-FEATURES`). L'API utilise `SNAKE_CASE` globalement (stratégie Jackson configurée dans gpf-warehouse).

### Navigation (`src/router/`)

- `index.js` : routes Vue Router
- `nav.js` : configuration du sidebar — tableau `NAV_GROUPS` avec `label` (catégorie Swagger) et `links[]`. **C'est ici qu'on ajoute une nouvelle page** : ajouter le lien dans `nav.js` et la route dans `index.js`.

Le sidebar (`SideNav.vue`) ouvre automatiquement le groupe qui contient la route active. Les groupes correspondent aux catégories du Swagger de gpf-warehouse (`http://localhost:8080/swagger-ui.html`).

### Composants

- `JsonEditor.vue` : textarea JSON réutilisable avec validation parse-time. Expose un slot `#actions` recevant `{ parsedJson, isValid }` pour les boutons d'action. La prop `modelValue` (v-model) est l'objet JS, pas la string.
- `DatastoreSelect.vue` : `<select>` v-model qui charge automatiquement la liste des datastores via `GET /administrator/datastores`. Utilisé dans les pages nécessitant un contexte datastore.
- `EndpointSelect.vue` : `<select>` v-model qui charge automatiquement la liste des endpoints via `GET /administrator/endpoints`.
- `NavBar.vue` : header avec sélecteur de compte.
- `SideNav.vue` : sidebar avec groupes repliables.

### Pages existantes

| Route | Section Swagger | Endpoints API utilisés |
|-------|----------------|------------------------|
| `/datastores` | Accès administrateur | `GET/POST/PATCH/DELETE /administrator/datastores` |
| `/configurations` | Accès administrateur | `GET /administrator/configurations`, `POST/PUT/DELETE /datastores/{id}/configurations` |
| `/endpoints` | Accès administrateur | `GET/POST/PATCH/DELETE /administrator/endpoints` |
| `/storages` | Accès administrateur | `GET/POST/PATCH/DELETE /administrator/storages` — création avec `type_infos` polymorphe par type (POSTGRESQL, S3, FILESYSTEM, OPENSEARCH) ; PATCH limité à `name`, `labels`, `writable` |
| `/traitements` | Accès administrateur | `GET/POST/PATCH/DELETE /administrator/processings` — PATCH limité à `name`, `description`, `orchestrator_job_name`, `priority` ; création par JsonEditor avec template complet |
| `/admin/livraisons` | Accès administrateur | `GET /administrator/uploads` (cross-datastore), `GET /administrator/uploads/{id}`, `DELETE /datastores/{id}/uploads/{id}` — vue admin des livraisons avec filtre datastore optionnel |
| `/traitements/executions` | Traitements | `GET/POST /datastores/{id}/processings/executions`, `POST .../launch`, `POST .../abort`, `DELETE`, `GET .../logs` — sélection datastore + traitement, table guide des paramètres, JsonEditor pré-rempli, actions lancer/annuler/supprimer |
| `/entrepot` | Entrepôt | `GET /administrator/datastores` puis `GET /datastores/{id}` pour chaque |
| `/donnees-stockees` | Données stockées | `GET /datastores/{id}/stored_data`, `POST /technical/stored_data`, `PATCH/DELETE /datastores/{id}/stored_data/{id}` — CRUD avec filtre datastore ; types : VECTOR-DB, ARCHIVE, ROK4-PYRAMID-RASTER, ROK4-PYRAMID-VECTOR, GRAPH-DB, GRAPH-OSRM, GRAPH-VALHALLA, INDEX, PYRAMID-3D-COPC, PYRAMID-3D-EPT ; PATCH limité à `name`, `description`, `open` |
| `/livraisons` | Livraisons et vérifications | `GET/POST /administrator/uploads`, `POST /datastores/{id}/uploads`, `open/close/data/checks`, `DELETE /datastores/{id}/uploads/{uploadId}/data?path=…` |
| `/verifications` | Livraisons et vérifications | `GET/POST/PATCH/DELETE /administrator/checks` |
| `/executions` | Livraisons et vérifications | `GET/DELETE /datastores/{id}/checks/executions`, `logs` |
| `/permissions` | Gestion des permissions | `GET/POST/PATCH/DELETE /datastores/{id}/permissions`, `GET /datastores/{id}/offerings`, `GET /administrator/users`, `GET /administrator/communities` |
| `/scenarios` | — | Outil de test : exécute des scénarios définis dans `src/scenarios/index.js` |

La page `/livraisons` suit un wizard 3 étapes : créer la livraison → déposer les fichiers (via `api.uploadFile`) → fermer et lancer les vérifications. Au listing, l'arborescence de chaque livraison est chargée automatiquement (`GET /data`) avec affichage inline des fichiers (taille formatée) et suppression à la volée fichier par fichier.

La page `/permissions` permet de créer des permissions de type `ACCOUNT` ou `COMMUNITY` avec sélecteur d'offerings, d'utilisateurs et de communautés chargés depuis l'API.

### Scénarios de test (`src/scenarios/index.js`)

Tableau `SCENARIOS` — chaque scénario expose `{ id, label, description, params[], run }`. La fonction `run(call, poll, params, onCleanup, upload)` exécute les appels API pas à pas et enregistre les ressources créées via `onCleanup` pour garantir leur suppression même en cas d'erreur. `poll` attend qu'une condition soit vraie sur un endpoint (maxAttempts + intervalMs).

Scénarios disponibles :
- `livraison-lifecycle` : crée, ferme et lance les vérifications d'une livraison, puis la supprime
- `livraison-verification-complete` : idem + attend la fin de chaque exécution de vérification et affiche le bilan
- `configuration-publication` : crée endpoint WFS + configuration + offering + permission ACCOUNT, puis nettoie tout

### Ajouter une nouvelle page

1. Créer `src/views/MaPage.vue`
2. Ajouter la route dans `src/router/index.js`
3. Ajouter le lien dans le bon groupe de `src/router/nav.js` (ou créer un nouveau groupe avec le label de la catégorie Swagger)
