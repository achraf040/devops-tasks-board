# DevOps Tasks Board

Mini-kanban de tâches DevOps : une application 3-tiers (**React + Node.js/Express + PostgreSQL**) qui suit tout le parcours d'un projet cloud-native : **développement local → Docker → Kubernetes (Minikube) → CI/CD GitHub Actions → Render**.

![CI/CD](https://github.com/achraf040/devops-tasks-board/actions/workflows/ci.yml/badge.svg)

| Environnement | URL |
|---|---|
| Frontend Render | https://devops-tasks-frontend.onrender.com *(à confirmer après déploiement)* |
| Backend Render | https://devops-tasks-backend.onrender.com/health |
| Local (Docker Compose) | http://localhost:5173 |

---

## Sommaire

1. [Architecture](#1-architecture)
2. [Structure du dépôt](#2-structure-du-dépôt)
3. [API REST](#3-api-rest)
4. [Lancement local (Docker Compose)](#4-lancement-local-docker-compose)
5. [Lancement Kubernetes (Minikube)](#5-lancement-kubernetes-minikube)
6. [Pipeline CI/CD](#6-pipeline-cicd-github-actions)
7. [Déploiement Render](#7-déploiement-render)
8. [Restauration de la base](#8-restauration-de-la-base-expiration-render)
9. [Choix techniques](#9-choix-techniques)

---

## 1. Architecture

### Vue d'ensemble

```mermaid
flowchart LR
    U([Navigateur]) -->|HTTP| F[Frontend<br/>React + Vite<br/>servi par nginx]
    F -->|/api/* proxy| B[Backend<br/>Node.js / Express<br/>:3000]
    B -->|SQL pg| D[(PostgreSQL 15)]
```

Le navigateur ne parle qu'au frontend : nginx relaie `/api/*` vers le backend. Une seule origine, donc pas de CORS en local ni dans Kubernetes, et l'adresse du backend reste interne.

### Kubernetes (Minikube)

```mermaid
flowchart TB
    U([Navigateur]) -->|NodePort 30080| FS
    subgraph Minikube
        FS[frontend-service<br/>NodePort] --> FP[Pod frontend<br/>nginx]
        FP --> BS[backend-service<br/>ClusterIP :3000]
        BS --> BP1[Pod backend 1]
        BS --> BP2[Pod backend 2]
        BP1 & BP2 --> PS[postgres-service<br/>ClusterIP :5432]
        PS --> PP[Pod postgres] --> PVC[(PVC 1Gi)]
        CM[[ConfigMap app-config]] -.-> FP & BP1 & BP2 & PP
        SE[[Secret app-secret]] -.-> BP1 & BP2 & PP
        INIT[[ConfigMap db-init-sql]] -.-> PP
    end
```

### Cycle de vie : local → CI/CD → Render

```mermaid
flowchart LR
    DEV[git push main] --> GA[GitHub Actions]
    subgraph GA[GitHub Actions]
        L[lint_backend] & T[test_backend] & FB[build_frontend] --> DI[build_docker_images]
        TD[test_database]
        DI & TD --> DR[deploy_render]
    end
    DR -->|deploy hook| RB[Render Web Service<br/>backend]
    DR -->|deploy hook| RF[Render Static Site<br/>frontend]
    RB --> RDB[(Render PostgreSQL<br/>Free Tier)]
    RF -->|VITE_API_URL| RB
```

## 2. Structure du dépôt

```
devops-tasks-board/
├── backend/                 API Express
│   ├── src/                 app.js (routes), db.js (pool pg), server.js
│   ├── tests/               tests Jest + Supertest
│   ├── scripts/init-db.js   initialisation de la base en Node
│   └── Dockerfile
├── frontend/                React + Vite
│   ├── src/                 App.jsx, components/, api.js, styles.css
│   ├── nginx.conf.template  reverse proxy /api -> backend
│   └── Dockerfile           build multi-étapes (node -> nginx)
├── infra/
│   ├── docker/docker-compose.yml
│   ├── k8s/                 Deployments, Services, ConfigMap, Secret, PVC
│   └── db/                  init_db.sql + bootstrap_db.sh
├── .github/workflows/ci.yml pipeline CI/CD
├── render.yaml              Blueprint Render
├── local-start.sh           lancement Docker Compose
└── K8S-start.sh             lancement Kubernetes
```

## 3. API REST

| Méthode | Route | Description |
|---|---|---|
| GET | `/health` | Liveness : le process répond |
| GET | `/ready` | Readiness : la base est joignable (503 sinon) |
| GET | `/projects` | Projets avec le nombre de tâches |
| GET | `/tasks` | Tâches, filtres `?project_id=` et `?status=` |
| POST | `/tasks` | Crée une tâche `{ title, description?, status?, priority?, project_id? }` |
| PATCH | `/tasks/:id` | Modifie une tâche (ex : `{ "status": "done" }`) |
| DELETE | `/tasks/:id` | Supprime une tâche |

Valeurs : `status` ∈ `todo | in_progress | done`, `priority` ∈ `low | medium | high`.

## 4. Lancement local (Docker Compose)

**Prérequis :** Docker Desktop lancé. Sous Windows, exécuter les scripts dans **Git Bash**.

```bash
./local-start.sh           # build + démarrage, attend que l'API soit prête
./local-start.sh --reset   # repart d'une base vide (rejoue init_db.sql)
./local-start.sh --stop    # arrêt
```

Équivalent manuel :

```bash
cd infra/docker
docker compose up --build
```

- Frontend : http://localhost:5173
- Backend : http://localhost:3000/tasks
- PostgreSQL : `localhost:5432` (devops / devops / tasksdb)

Au premier démarrage, PostgreSQL exécute `infra/db/init_db.sql` (tables + données de démo).

**Développement sans Docker** (hot reload) :

```bash
cd backend && npm install && DATABASE_URL=postgres://devops:devops@localhost:5432/tasksdb npm run dev
cd frontend && npm install && npm run dev      # Vite relaie /api vers localhost:3000
```

## 5. Lancement Kubernetes (Minikube)

**Prérequis :** Docker Desktop, `kubectl`, `minikube`.

```bash
./K8S-start.sh          # minikube start, build des images, kubectl apply, attente des pods
./K8S-start.sh --stop   # supprime les ressources
```

Le script :

1. démarre Minikube et bascule sur son Docker interne (`eval $(minikube docker-env)`) ;
2. construit `tasks/backend` et `tasks/frontend` dans Minikube (`imagePullPolicy: Never`) ;
3. crée la ConfigMap `db-init-sql` à partir de `infra/db/init_db.sql` ;
4. applique `infra/k8s/` et attend les rollouts.

> ℹ️ Depuis minikube 1.39, le moteur de conteneurs par défaut est `containerd`, avec lequel `minikube docker-env` ne fonctionne pas sous Windows. Le script démarre donc Minikube avec `--container-runtime=docker`. Sur un cluster déjà créé en containerd, il construit les images en local puis les charge avec `minikube image load`.

Accès : `minikube service frontend-service`, ou `kubectl port-forward svc/frontend-service 8080:80` puis http://localhost:8080.

| Ressource | Rôle |
|---|---|
| `configmap.yaml` | `PORT`, `API_URL` (frontend), `DB_HOST/DB_PORT/DB_NAME` (sans identifiants) |
| `secret.yaml` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` complète |
| `backend-deployment.yaml` | 2 réplicas, **livenessProbe `/health`**, **readinessProbe `/ready`**, limites CPU/mémoire |
| `postgres-deployment.yaml` | PostgreSQL + PVC 1 Gi, probes `pg_isready` |
| `frontend-service.yaml` | NodePort 30080 |

Commandes utiles :

```bash
kubectl get pods,svc
kubectl logs deploy/backend
kubectl describe pod -l app=backend          # voir les probes
kubectl delete pod -l app=backend            # Kubernetes recrée les pods
```

## 6. Pipeline CI/CD (GitHub Actions)

Fichier : `.github/workflows/ci.yml`, lancé à chaque push et pull request sur `main`.

| Job | Contenu |
|---|---|
| `lint_backend` | ESLint du backend |
| `test_backend` | Tests Jest + Supertest, avec couverture |
| `test_database` | Lance `bootstrap_db.sh` deux fois sur un vrai PostgreSQL (vérifie que le script est idempotent) |
| `build_frontend` | Lint + build Vite, `dist/` publié comme artefact |
| `build_docker_images` | Build des 2 images Docker (cache GitHub Actions) |
| `deploy_render` | **push sur `main` uniquement, si tous les jobs sont verts** : appelle les deploy hooks Render |

**Configurer le déploiement :** Render > service > *Settings* > *Deploy Hook*, copier l'URL, puis GitHub > *Settings* > *Secrets and variables* > *Actions* :

- `RENDER_DEPLOY_HOOK_BACKEND`
- `RENDER_DEPLOY_HOOK_FRONTEND`

## 7. Déploiement Render

### Option A : Blueprint (recommandé)

1. Render > **New > Blueprint** > sélectionner ce dépôt. `render.yaml` crée :
   - `tasks-db` : PostgreSQL managé (Free) ;
   - `devops-tasks-backend` : Web Service Node, `DATABASE_URL` injectée depuis la base ;
   - `devops-tasks-frontend` : Static Site, `VITE_API_URL` = URL du backend.
2. Vérifier l'URL réelle du backend et corriger `VITE_API_URL` du frontend si besoin, puis redéployer le frontend.
3. Ajouter les deploy hooks dans les secrets GitHub (section 6).

### Option B : manuelle

| Service | Configuration |
|---|---|
| PostgreSQL | New > PostgreSQL > Free. Récupérer l'*Internal Database URL* |
| Backend | New > Web Service. Build : `cd backend && npm ci --omit=dev`. Start : `cd backend && npm run db:init && npm start`. Variables : `DATABASE_URL`, `NODE_VERSION=20`. Health check : `/health` |
| Frontend | New > Static Site. Build : `cd frontend && npm ci && npm run build`. Publish : `frontend/dist`. Variable : `VITE_API_URL=https://<backend>.onrender.com`. Rewrite `/*` → `/index.html` |

Render fournit `PORT`, que le backend lit (`process.env.PORT`).

> ℹ️ Sur le Free Tier, le backend se met en veille après 15 min d'inactivité : la première requête peut prendre environ 30 s.

## 8. Restauration de la base (expiration Render)

La base PostgreSQL gratuite de Render **expire après 30 jours**. `infra/db/init_db.sql` est **idempotent** (`CREATE TABLE IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, données de démo insérées seulement si la table est vide). Il peut donc être rejoué à tout moment.

**Procédure :**

1. Render > **New > PostgreSQL** (Free) : créer une nouvelle base.
2. Copier son *Internal Database URL* dans la variable `DATABASE_URL` du backend.
3. **Redéployer** le backend. Le start command lance `npm run db:init` : tables et données sont recréées automatiquement.
4. Ou à la main, depuis un poste, avec l'*External Database URL* :
   ```bash
   DATABASE_URL="postgres://...render.com/tasksdb" ./infra/db/bootstrap_db.sh
   ```
   (`psql` est utilisé s'il est installé, sinon le script Node `backend/scripts/init-db.js`.)
5. **Vérifier** : `curl https://devops-tasks-backend.onrender.com/tasks`.

## 9. Choix techniques

- **nginx en reverse proxy du frontend** : image légère (environ 50 Mo contre environ 1 Go pour `node` + Vite dev), une seule origine pour le navigateur, URL du backend fixée au démarrage par variable (`BACKEND_URL`) et non à la compilation.
- **Liveness et readiness séparées** : `/health` ne dépend pas de la base, pour éviter que Kubernetes redémarre les pods quand PostgreSQL est indisponible. `/ready` retire le pod du Service tant que la base ne répond pas.
- **Base injectée dans `createApp(db)`** : les tests utilisent une fausse base, la CI n'a pas besoin de PostgreSQL pour les tests unitaires.
- **Requêtes SQL paramétrées** (`$1, $2…`) : protection contre l'injection SQL. Validation des entrées côté API.
- **Images Docker** : `npm ci --omit=dev`, utilisateur non-root, `.dockerignore`, HEALTHCHECK.
- **Secrets** : jamais dans l'image. ConfigMap pour la configuration, Secret pour les identifiants. Le `secret.yaml` versionné ne contient que des valeurs de démo Minikube.

### Fonctionnalités de l'interface

Thème sombre « terminal », kanban en 3 colonnes, déplacement des tâches (← →), suppression, filtres par projet et priorité, recherche, tri, barre de progression, indicateur d'état de l'API, design responsive, navigation au clavier et focus visibles, prise en compte de `prefers-reduced-motion`.
