import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import Header from './components/Header.jsx';
import TaskForm from './components/TaskForm.jsx';
import Filters from './components/Filters.jsx';
import Column from './components/Column.jsx';

export const COLUMNS = [
  { status: 'todo', label: 'À faire', prompt: 'todo' },
  { status: 'in_progress', label: 'En cours', prompt: 'running' },
  { status: 'done', label: 'Terminé', prompt: 'done' },
];

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

export default function App() {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [apiUp, setApiUp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ projectId: '', priority: '', search: '', sort: 'recent' });

  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([api.getProjects(), api.getTasks()]);
      setProjects(p);
      setTasks(t);
      setApiUp(true);
      setError('');
    } catch (err) {
      setApiUp(false);
      setError(`Impossible de joindre l'API : ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleTasks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = tasks.filter(
      (t) =>
        (!filters.projectId || String(t.project_id) === filters.projectId) &&
        (!filters.priority || t.priority === filters.priority) &&
        (!q || `${t.title} ${t.description || ''}`.toLowerCase().includes(q))
    );
    if (filters.sort === 'priority') {
      list.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    } else if (filters.sort === 'alpha') {
      list.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
    }
    return list;
  }, [tasks, filters]);

  async function handleCreate(task) {
    const created = await api.createTask(task);
    setTasks((prev) => [created, ...prev]);
    load(); // rafraîchit les compteurs de projets
  }

  async function handleMove(task, status) {
    try {
      const updated = await api.updateTask(task.id, { status });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(task) {
    try {
      await api.deleteTask(task.id);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const doneCount = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="app">
      <Header apiUp={apiUp} total={tasks.length} done={doneCount} onRefresh={load} />

      {error && (
        <div className="alert" role="alert">
          <span>[ERROR]</span> {error}
        </div>
      )}

      <main className="layout">
        <aside className="sidebar">
          <TaskForm projects={projects} onCreate={handleCreate} />
          <Filters projects={projects} filters={filters} onChange={setFilters} />
        </aside>

        <section className="board" aria-label="Tableau des tâches">
          {loading ? (
            <p className="muted blink">$ chargement des tâches_</p>
          ) : (
            COLUMNS.map((col) => (
              <Column
                key={col.status}
                column={col}
                tasks={visibleTasks.filter((t) => t.status === col.status)}
                onMove={handleMove}
                onDelete={handleDelete}
              />
            ))
          )}
        </section>
      </main>

      <footer className="footer">
        <span>devops-tasks-board</span> · React + Express + PostgreSQL · Docker · Kubernetes · Render
      </footer>
    </div>
  );
}
