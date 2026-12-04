const express = require('express');
const cors = require('cors');

const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];

const TASK_COLUMNS = `t.id, t.title, t.description, t.status, t.priority, t.project_id,
  p.name AS project_name, p.color AS project_color, t.created_at, t.updated_at`;

/** Valide le corps d'une tâche. `partial` = mise à jour (champs optionnels). */
function validateTask(body, { partial = false } = {}) {
  const errors = [];
  const { title, status, priority, project_id: projectId } = body || {};

  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) errors.push('title est obligatoire');
    else if (title.trim().length > 200) errors.push('title : 200 caractères maximum');
  }
  if (status !== undefined && !STATUSES.includes(status)) {
    errors.push(`status doit valoir : ${STATUSES.join(', ')}`);
  }
  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    errors.push(`priority doit valoir : ${PRIORITIES.join(', ')}`);
  }
  if (projectId !== undefined && projectId !== null && !Number.isInteger(projectId)) {
    errors.push('project_id doit être un entier');
  }
  return errors;
}

/**
 * Crée l'application Express.
 * @param {{ query: Function }} db  objet compatible pg.Pool (injecté pour les tests)
 */
function createApp(db) {
  const app = express();

  const origins = (process.env.CORS_ORIGIN || '*').split(',').map((o) => o.trim());
  app.use(cors({ origin: origins.includes('*') ? '*' : origins }));
  app.use(express.json());

  // --- Liveness : le process répond (ne dépend pas de la base) ---
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
  });

  // --- Readiness : la base est joignable ---
  app.get('/ready', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ready', database: 'up' });
    } catch {
      res.status(503).json({ status: 'not_ready', database: 'down' });
    }
  });

  app.get('/projects', async (req, res, next) => {
    try {
      const { rows } = await db.query(
        `SELECT p.id, p.name, p.description, p.color, p.created_at,
                COUNT(t.id)::int AS task_count
         FROM projects p LEFT JOIN tasks t ON t.project_id = p.id
         GROUP BY p.id ORDER BY p.id`
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  app.get('/tasks', async (req, res, next) => {
    try {
      const where = [];
      const params = [];
      if (req.query.project_id) {
        params.push(Number(req.query.project_id));
        where.push(`t.project_id = $${params.length}`);
      }
      if (req.query.status) {
        if (!STATUSES.includes(req.query.status)) {
          return res.status(400).json({ errors: ['status invalide'] });
        }
        params.push(req.query.status);
        where.push(`t.status = $${params.length}`);
      }
      const { rows } = await db.query(
        `SELECT ${TASK_COLUMNS} FROM tasks t LEFT JOIN projects p ON p.id = t.project_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY t.created_at DESC, t.id DESC`,
        params
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  app.post('/tasks', async (req, res, next) => {
    const errors = validateTask(req.body);
    if (errors.length) return res.status(400).json({ errors });

    const { title, description = null, status = 'todo', priority = 'medium' } = req.body;
    const projectId = req.body.project_id ?? null;
    try {
      const { rows } = await db.query(
        `WITH inserted AS (
           INSERT INTO tasks (title, description, status, priority, project_id)
           VALUES ($1, $2, $3, $4, $5) RETURNING *
         )
         SELECT ${TASK_COLUMNS} FROM inserted t LEFT JOIN projects p ON p.id = t.project_id`,
        [title.trim(), description, status, priority, projectId]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23503') return res.status(400).json({ errors: ['project_id inconnu'] });
      next(err);
    }
  });

  app.patch('/tasks/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ errors: ['id invalide'] });

    const errors = validateTask(req.body, { partial: true });
    if (errors.length) return res.status(400).json({ errors });

    const fields = ['title', 'description', 'status', 'priority', 'project_id'].filter(
      (f) => req.body[f] !== undefined
    );
    if (!fields.length) return res.status(400).json({ errors: ['aucun champ à modifier'] });

    const sets = fields.map((f, i) => `${f} = $${i + 1}`);
    const values = fields.map((f) => (f === 'title' ? req.body.title.trim() : req.body[f]));
    try {
      const { rows } = await db.query(
        `WITH updated AS (
           UPDATE tasks SET ${sets.join(', ')}, updated_at = NOW()
           WHERE id = $${fields.length + 1} RETURNING *
         )
         SELECT ${TASK_COLUMNS} FROM updated t LEFT JOIN projects p ON p.id = t.project_id`,
        [...values, id]
      );
      if (!rows.length) return res.status(404).json({ errors: ['tâche introuvable'] });
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/tasks/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ errors: ['id invalide'] });
    try {
      const { rowCount } = await db.query('DELETE FROM tasks WHERE id = $1', [id]);
      if (!rowCount) return res.status(404).json({ errors: ['tâche introuvable'] });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  app.use((req, res) => res.status(404).json({ errors: ['route introuvable'] }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ errors: ['erreur interne du serveur'] });
  });

  return app;
}

module.exports = { createApp, validateTask, STATUSES, PRIORITIES };
