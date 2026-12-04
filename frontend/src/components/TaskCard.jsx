const ORDER = ['todo', 'in_progress', 'done'];
const PRIORITY_LABEL = { high: 'HIGH', medium: 'MED', low: 'LOW' };

function formatDate(value) {
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

export default function TaskCard({ task, onMove, onDelete }) {
  const index = ORDER.indexOf(task.status);
  const prev = ORDER[index - 1];
  const next = ORDER[index + 1];

  return (
    <article className={`card prio-${task.priority}`}>
      <div className="card-top">
        <span className={`badge prio-${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
        <span className="muted small">#{task.id}</span>
      </div>

      <h3>{task.title}</h3>
      {task.description && <p className="card-desc">{task.description}</p>}

      <div className="card-bottom">
        {task.project_name ? (
          <span className="project-tag" style={{ '--tag': task.project_color }}>
            {task.project_name}
          </span>
        ) : (
          <span className="muted small">sans projet</span>
        )}
        <span className="muted small">{formatDate(task.created_at)}</span>
      </div>

      <div className="card-actions">
        <button
          type="button"
          className="btn icon"
          disabled={!prev}
          onClick={() => onMove(task, prev)}
          aria-label={`Reculer « ${task.title} »`}
        >
          ←
        </button>
        <button
          type="button"
          className="btn icon danger"
          onClick={() => onDelete(task)}
          aria-label={`Supprimer « ${task.title} »`}
        >
          ✕
        </button>
        <button
          type="button"
          className="btn icon"
          disabled={!next}
          onClick={() => onMove(task, next)}
          aria-label={`Avancer « ${task.title} »`}
        >
          →
        </button>
      </div>
    </article>
  );
}
