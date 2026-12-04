export default function Header({ apiUp, total, done, onRefresh }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  const statusLabel = apiUp === null ? 'connexion…' : apiUp ? 'API en ligne' : 'API hors ligne';

  return (
    <header className="header">
      <div className="brand">
        <span className="logo" aria-hidden="true">&gt;_</span>
        <div>
          <h1>DevOps Tasks Board</h1>
          <p className="muted">
            <span className="prompt">user@devops</span>:~$ kubectl get tasks
          </p>
        </div>
      </div>

      <div className="header-stats">
        <div className="progress" aria-label={`${percent}% des tâches terminées`}>
          <div className="progress-label">
            <span>progression</span>
            <span>
              {done}/{total} · {percent}%
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <span className={`status-pill ${apiUp ? 'up' : apiUp === false ? 'down' : ''}`}>
          <span className="dot" aria-hidden="true" /> {statusLabel}
        </span>
        <button type="button" className="btn ghost" onClick={onRefresh} title="Rafraîchir">
          ⟳ refresh
        </button>
      </div>
    </header>
  );
}
