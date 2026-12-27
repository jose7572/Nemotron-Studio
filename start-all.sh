#!/bin/bash
# Nemotron Studio - Start Both Backend and Frontend
# Usage: ./start-all.sh

set -e

BASE_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║         🚀 NEMOTRON STUDIO - BETA v1.0.0                    ║"
echo "║         Ambiente de Dev com Nemotron 3 Ultra               ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Check if .env exists
if [ ! -f "$BASE_DIR/backend/.env" ]; then
    echo "⚠️  AVISO: Arquivo .env não encontrado no backend!"
    echo "   Copie .env.example para .env e configure sua NEMOTRON_API_KEY"
    echo ""
    read -p "   Deseja continuar mesmo assim? (s/n): " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Ss]$ ]]; then
        exit 1
    fi
fi

# Check if node_modules exists
if [ ! -d "$BASE_DIR/frontend/node_modules" ]; then
    echo "📦 Instalando dependências do frontend (primeira vez)..."
    cd "$BASE_DIR/frontend"
    npm install
fi

# Start Backend
echo "🐍 Iniciando Backend (Python/FastAPI)..."
cd "$BASE_DIR/backend"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

# Wait for backend to be ready
echo "   Aguardando backend ficar disponível..."
for i in $(seq 1 30); do
    if curl -s http://localhost:8000/api/health > /dev/null 2>&1; then
        echo "   ✅ Backend online em http://localhost:8000"
        break
    fi
    sleep 1
done

# Start Frontend
echo ""
echo "⚛️  Iniciando Frontend (React/Vite)..."
cd "$BASE_DIR/frontend"
npm run dev &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║   ✅ NEMOTRON STUDIO ESTÁ RODANDO!                          ║"
echo "║                                                              ║"
echo "║   📱 Frontend:  http://localhost:3000                       ║"
echo "║   🐍 Backend:   http://localhost:8000                       ║"
echo "║   📚 API Docs:  http://localhost:8000/api/docs              ║"
echo "║                                                              ║"
echo "║   Para instalar como PWA:                                   ║"
echo "║   1. Abra http://localhost:3000 no Chrome                   ║"
echo "║   2. Menu → Adicionar à tela inicial                        ║"
echo "║                                                              ║"
echo "║   Pressione Ctrl+C para parar ambos os servidores           ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Wait for user to stop
wait $BACKEND_PID $FRONTEND_PID