export default function Filters({ projects, filters, onChange }) {
  const set = (field) => (e) => onChange({ ...filters, [field]: e.target.value });

  return (
    <div className="panel">
      <h2>
        <span className="accent">⌕</span> filtres
      </h2>

      <label htmlFor="search">Recherche</label>
      <input id="search" value={filters.search} onChange={set('search')} placeholder="grep…" />

      <label htmlFor="f-priority">Priorité</label>
      <select id="f-priority" value={filters.priority} onChange={set('priority')}>
        <option value="">Toutes</option>
        <option value="high">Haute</option>
        <option value="medium">Moyenne</option>
        <option value="low">Basse</option>
      </select>

      <label htmlFor="f-sort">Tri</label>
      <select id="f-sort" value={filters.sort} onChange={set('sort')}>
        <option value="recent">Plus récentes</option>
        <option value="priority">Priorité</option>
        <option value="alpha">Alphabétique</option>
      </select>

      <p className="label">Projets</p>
      <ul className="project-list">
        <li>
          <button
            type="button"
            className={!filters.projectId ? 'active' : ''}
            onClick={() => onChange({ ...filters, projectId: '' })}
          >
            <span className="swatch" style={{ background: '#8b949e' }} /> Tous
          </button>
        </li>
        {projects.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={filters.projectId === String(p.id) ? 'active' : ''}
              onClick={() => onChange({ ...filters, projectId: String(p.id) })}
            >
              <span className="swatch" style={{ background: p.color }} /> {p.name}
              <span className="count">{p.task_count}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
