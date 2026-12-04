#!/usr/bin/env bash
# =====================================================================
# Déploiement dans Kubernetes (Minikube)
#   ./K8S-start.sh          démarre Minikube, build les images, déploie
#   ./K8S-start.sh --stop   supprime les ressources de l'application
# =====================================================================
set -euo pipefail

cd "$(dirname "$0")"

if [ "${1:-}" = "--stop" ]; then
  kubectl delete -f infra/k8s --ignore-not-found
  kubectl delete configmap db-init-sql --ignore-not-found
  echo "✅ Ressources supprimées (Minikube tourne toujours : minikube stop)"
  exit 0
fi

# 1. Minikube
if ! minikube status >/dev/null 2>&1; then
  echo "☸️  Démarrage de Minikube..."
  # Runtime docker : nécessaire pour "minikube docker-env"
  minikube start --driver=docker --container-runtime=docker
fi

# 2 + 3. Build des images directement dans Minikube
if DOCKER_ENV="$(minikube docker-env --shell bash 2>/dev/null)"; then
  echo "🔧 Bascule sur le Docker de Minikube (minikube docker-env)..."
  eval "$DOCKER_ENV"
  echo "🐳 Build des images..."
  docker build -t tasks/backend:latest ./backend
  docker build -t tasks/frontend:latest ./frontend
else
  # Cluster en runtime containerd : build local puis chargement dans Minikube
  echo "🐳 Build local puis chargement des images dans Minikube..."
  docker build -t tasks/backend:latest ./backend
  docker build -t tasks/frontend:latest ./frontend
  minikube image load tasks/backend:latest --overwrite
  minikube image load tasks/frontend:latest --overwrite
fi

# 4. Script SQL d'initialisation -> ConfigMap montée dans le pod PostgreSQL
kubectl create configmap db-init-sql \
  --from-file=init_db.sql=infra/db/init_db.sql \
  --dry-run=client -o yaml | kubectl apply -f -

# 5. Manifests
echo "📦 Application des manifests..."
kubectl apply -f infra/k8s

# 6. Les nouvelles images (même tag :latest) doivent être reprises
kubectl rollout restart deployment/backend deployment/frontend

echo "⏳ Attente des déploiements..."
kubectl rollout status deployment/postgres --timeout=180s
kubectl rollout status deployment/backend --timeout=180s
kubectl rollout status deployment/frontend --timeout=120s

kubectl get pods
kubectl get svc

echo
echo "✅ Application déployée dans Minikube"
echo "   Ouvrir le frontend : minikube service frontend-service"
echo "   (ou)               : kubectl port-forward svc/frontend-service 8080:80  ->  http://localhost:8080"
echo "   Arrêt              : ./K8S-start.sh --stop"
