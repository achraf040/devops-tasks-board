import { useState } from 'react';

const EMPTY = { title: '', description: '', priority: 'medium', project_id: '' };

export default function TaskForm({ projects, onCreate }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Le titre est obligatoire');
      return;
    }
    setSending(true);
    try {
      await onCreate({
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        project_id: form.project_id ? Number(form.project_id) : null,
      });
      setForm(EMPTY);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>
        <span className="accent">+</span> nouvelle tâche
      </h2>

      <label htmlFor="title">Titre</label>
      <input
        id="title"
        value={form.title}
        onChange={update('title')}
        placeholder="Ex : Ajouter un scan SAST"
        maxLength={200}
      />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        value={form.description}
        onChange={update('description')}
        rows={2}
        placeholder="Optionnel"
      />

      <div className="row">
        <div>
          <label htmlFor="priority">Priorité</label>
          <select id="priority" value={form.priority} onChange={update('priority')}>
            <option value="high">Haute</option>
            <option value="medium">Moyenne</option>
            <option value="low">Basse</option>
          </select>
        </div>
        <div>
          <label htmlFor="project">Projet</label>
          <select id="project" value={form.project_id} onChange={update('project_id')}>
            <option value="">Aucun</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn primary" disabled={sending}>
        {sending ? 'envoi…' : '$ git commit -m "task"'}
      </button>
    </form>
  );
}
