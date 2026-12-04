// URL de l'API :
//  - Docker / Kubernetes / dev : "/api" (nginx ou Vite redirige vers le backend)
//  - Render (Static Site)      : VITE_API_URL=https://<backend>.onrender.com, fixée au build
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.errors?.join(', ') || `Erreur HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  getProjects: () => request('/projects'),
  getTasks: () => request('/tasks'),
  createTask: (task) => request('/tasks', { method: 'POST', body: JSON.stringify(task) }),
  updateTask: (id, changes) =>
    request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};

export { API_URL };
