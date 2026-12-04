import TaskCard from './TaskCard.jsx';

export default function Column({ column, tasks, onMove, onDelete }) {
  return (
    <div className={`column col-${column.status}`}>
      <div className="column-head">
        <h2>
          <span className="col-dot" aria-hidden="true" /> {column.label}
        </h2>
        <span className="count">{tasks.length}</span>
      </div>

      <div className="column-body">
        {tasks.length === 0 ? (
          <p className="empty muted">// aucune tâche</p>
        ) : (
          tasks.map((task) => (
            <TaskCard key={task.id} task={task} onMove={onMove} onDelete={onDelete} />
          ))
        )}
      </div>
    </div>
  );
}
