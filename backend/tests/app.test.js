const request = require('supertest');
const { createApp, validateTask } = require('../src/app');

/** Fausse base : chaque test définit ce que renvoie db.query */
function mockDb() {
  return { query: jest.fn() };
}

describe('GET /health', () => {
  it('répond 200 sans toucher à la base', async () => {
    const db = mockDb();
    const res = await request(createApp(db)).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(db.query).not.toHaveBeenCalled();
  });
});

describe('GET /ready', () => {
  it('répond 200 quand la base répond', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rows: [{ '?column?': 1 }] });
    const res = await request(createApp(db)).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('up');
  });

  it('répond 503 quand la base est injoignable', async () => {
    const db = mockDb();
    db.query.mockRejectedValue(new Error('ECONNREFUSED'));
    const res = await request(createApp(db)).get('/ready');
    expect(res.status).toBe(503);
  });
});

describe('GET /projects', () => {
  it('renvoie la liste des projets', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rows: [{ id: 1, name: 'Kubernetes', task_count: 3 }] });
    const res = await request(createApp(db)).get('/projects');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Kubernetes');
  });
});

describe('GET /tasks', () => {
  it('renvoie les tâches', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rows: [{ id: 1, title: 'Ajouter un scan SAST' }] });
    const res = await request(createApp(db)).get('/tasks');
    expect(res.status).toBe(200);
    expect(res.body[0].title).toBe('Ajouter un scan SAST');
  });

  it('filtre par projet et statut avec des requêtes paramétrées', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rows: [] });
    await request(createApp(db)).get('/tasks?project_id=2&status=done');
    const [sql, params] = db.query.mock.calls[0];
    expect(sql).toContain('t.project_id = $1');
    expect(sql).toContain('t.status = $2');
    expect(params).toEqual([2, 'done']);
  });

  it('refuse un statut inconnu', async () => {
    const res = await request(createApp(mockDb())).get('/tasks?status=nope');
    expect(res.status).toBe(400);
  });

  it('renvoie 500 si la base plante', async () => {
    const db = mockDb();
    db.query.mockRejectedValue(new Error('boom'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(createApp(db)).get('/tasks');
    expect(res.status).toBe(500);
  });
});

describe('POST /tasks', () => {
  it('crée une tâche', async () => {
    const db = mockDb();
    const created = { id: 10, title: 'Mettre en place un livenessProbe', status: 'todo' };
    db.query.mockResolvedValue({ rows: [created] });
    const res = await request(createApp(db))
      .post('/tasks')
      .send({ title: '  Mettre en place un livenessProbe ', project_id: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toEqual(created);
    expect(db.query.mock.calls[0][1]).toEqual([
      'Mettre en place un livenessProbe', null, 'todo', 'medium', 2,
    ]);
  });

  it('refuse une tâche sans titre', async () => {
    const db = mockDb();
    const res = await request(createApp(db)).post('/tasks').send({ title: '   ' });
    expect(res.status).toBe(400);
    expect(db.query).not.toHaveBeenCalled();
  });

  it('renvoie 400 si le projet n\'existe pas', async () => {
    const db = mockDb();
    db.query.mockRejectedValue(Object.assign(new Error('fk'), { code: '23503' }));
    const res = await request(createApp(db)).post('/tasks').send({ title: 'x', project_id: 99 });
    expect(res.status).toBe(400);
  });
});

describe('PATCH /tasks/:id', () => {
  it('change le statut', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rows: [{ id: 3, status: 'done' }] });
    const res = await request(createApp(db)).patch('/tasks/3').send({ status: 'done' });
    expect(res.status).toBe(200);
    expect(db.query.mock.calls[0][1]).toEqual(['done', 3]);
  });

  it('renvoie 404 si la tâche n\'existe pas', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rows: [] });
    const res = await request(createApp(db)).patch('/tasks/999').send({ status: 'done' });
    expect(res.status).toBe(404);
  });

  it('refuse une requête vide', async () => {
    const res = await request(createApp(mockDb())).patch('/tasks/1').send({});
    expect(res.status).toBe(400);
  });
});

describe('DELETE /tasks/:id', () => {
  it('supprime une tâche', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rowCount: 1 });
    const res = await request(createApp(db)).delete('/tasks/4');
    expect(res.status).toBe(204);
  });

  it('renvoie 404 si la tâche n\'existe pas', async () => {
    const db = mockDb();
    db.query.mockResolvedValue({ rowCount: 0 });
    const res = await request(createApp(db)).delete('/tasks/4');
    expect(res.status).toBe(404);
  });
});

describe('validateTask', () => {
  it('accepte une tâche valide', () => {
    expect(validateTask({ title: 'ok', status: 'done', priority: 'high', project_id: 1 })).toEqual([]);
  });

  it('signale chaque champ invalide', () => {
    const errors = validateTask({ title: '', status: 'x', priority: 'y', project_id: 'a' });
    expect(errors).toHaveLength(4);
  });
});
