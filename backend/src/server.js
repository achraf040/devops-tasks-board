const { createApp } = require('./app');
const { createPool } = require('./db');

const PORT = Number(process.env.PORT) || 3000;

const pool = createPool();
const app = createApp(pool);

const server = app.listen(PORT, () => {
  console.log(`DevOps Tasks Board API à l'écoute sur le port ${PORT}`);
});

// Arrêt propre (Kubernetes envoie SIGTERM avant de tuer le pod)
function shutdown(signal) {
  console.log(`${signal} reçu, arrêt en cours...`);
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
