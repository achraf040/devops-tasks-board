-- =====================================================================
-- DevOps Tasks Board - Initialisation de la base PostgreSQL
-- Script IDEMPOTENT : peut être rejoué sans risque (restauration Render)
-- =====================================================================

CREATE TABLE IF NOT EXISTS projects (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    color       VARCHAR(7)   NOT NULL DEFAULT '#39d353',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
    id          SERIAL PRIMARY KEY,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    status      VARCHAR(20)  NOT NULL DEFAULT 'todo'
                CHECK (status IN ('todo', 'in_progress', 'done')),
    priority    VARCHAR(10)  NOT NULL DEFAULT 'medium'
                CHECK (priority IN ('low', 'medium', 'high')),
    project_id  INTEGER REFERENCES projects(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status  ON tasks(status);

-- ---------------------------------------------------------------------
-- Données de démonstration
-- ---------------------------------------------------------------------
INSERT INTO projects (name, description, color) VALUES
    ('Plateforme CI/CD',  'Pipelines GitHub Actions, build et tests automatisés', '#39d353'),
    ('Kubernetes',        'Déploiement Minikube : manifests, probes, secrets',     '#58a6ff'),
    ('Sécurité DevSecOps','Scans SAST, dépendances, gestion des secrets',          '#f778ba'),
    ('Cloud Render',      'Déploiement cloud et base PostgreSQL managée',          '#d29922')
ON CONFLICT (name) DO NOTHING;

-- Les tâches de démo ne sont insérées que si la table est vide
INSERT INTO tasks (title, description, status, priority, project_id)
SELECT v.title, v.description, v.status, v.priority, p.id
FROM (VALUES
    ('Créer le pipeline GitHub Actions', 'Jobs lint, test, build', 'done', 'high', 'Plateforme CI/CD'),
    ('Ajouter le build des images Docker', 'Build backend + frontend dans la CI', 'in_progress', 'medium', 'Plateforme CI/CD'),
    ('Mettre en place un livenessProbe', 'Probe HTTP sur /health du backend', 'done', 'high', 'Kubernetes'),
    ('Ajouter un readinessProbe', 'Vérifier la connexion à la base via /ready', 'in_progress', 'medium', 'Kubernetes'),
    ('Externaliser la config en ConfigMap', 'PORT, API_URL, hôte de la base', 'todo', 'low', 'Kubernetes'),
    ('Ajouter un scan SAST', 'Analyse statique du code dans la CI', 'todo', 'high', 'Sécurité DevSecOps'),
    ('Stocker les credentials en Secret', 'Mot de passe PostgreSQL et DATABASE_URL', 'done', 'high', 'Sécurité DevSecOps'),
    ('Déployer le backend sur Render', 'Web Service + variable DATABASE_URL', 'todo', 'medium', 'Cloud Render'),
    ('Script de restauration de la base', 'bootstrap_db.sh en cas d''expiration Free Tier', 'todo', 'high', 'Cloud Render')
) AS v(title, description, status, priority, project_name)
JOIN projects p ON p.name = v.project_name
WHERE NOT EXISTS (SELECT 1 FROM tasks);
