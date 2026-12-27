#!/bin/bash
# Start Nemotron Studio Frontend
# Usage: ./start.sh

set -e

cd "$(dirname "$0")"

echo "🚀 Iniciando Nemotron Studio Frontend..."

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Instalando dependências Node.js..."
    npm install
fi

# Start development server
echo "🌐 Iniciando servidor de desenvolvimento em http://localhost:3000"
npm run dev