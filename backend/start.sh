#!/bin/bash
# Start Nemotron Studio Backend
# Usage: ./start.sh

set -e

cd "$(dirname "$0")"

echo "🚀 Iniciando Nemotron Studio Backend..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  Arquivo .env não encontrado. Copiando de exemplo..."
    cp .env.example .env 2>/dev/null || echo "⚠️  Crie um arquivo .env baseado no .env.example"
fi

# Check if virtual environment exists
if [ ! -d ".venv" ]; then
    echo "📦 Criando ambiente virtual Python..."
    python -m venv .venv
fi

# Activate virtual environment
source .venv/bin/activate

# Install dependencies
echo "📦 Instalando dependências..."
pip install -r requirements.txt

# Initialize database
echo "🗄️  Inicializando banco de dados..."
python -c "import asyncio; from app.database import init_db; asyncio.run(init_db())"

# Start server
echo "🌐 Iniciando servidor em http://0.0.0.0:8000"
echo "📱 Acesse pelo navegador ou Termux: http://localhost:8000"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload