# Nemotron Studio

Ambiente de desenvolvimento mobile responsivo e PWA integrado à API do Nemotron 3 Ultra.

## 📱 Recursos

- **Chat com o Diretor**: Converse com o agente diretor para coordenar seu projeto
- **7 Agentes**: 1 Diretor, 2 Designers/Modeladores, 2 Programadores, 2 Organizadores
- **Delegação de Tarefas**: Delegue tarefas para agentes específicos
- **Acompanhamento de Progresso**: Veja o status de cada agente e tarefa
- **Gerenciamento de Arquivos**: Crie, edite e visualize arquivos do projeto
- **Builds**: Execute comandos de build (APK, AAB, Web, Docker)
- **PWA**: Instalável como app mobile no Android
- **SQLite**: Armazenamento local de projetos e históricos
- **Rate Limiting**: Limite global de 20 RPM
- **Autenticação**: Login, registro e gerenciamento de API Keys
- **OpenCode**: Motor de execução integrado via interface

## 🏗️ Arquitetura

- **Backend**: Python/FastAPI + SQLAlchemy (SQLite)
- **Frontend**: React + TypeScript + Tailwind CSS + Vite
- **IA**: Nemotron 3 Ultra (NVIDIA API)
- **Execução**: OpenCode (headless/server mode)
- **Mobile**: PWA + Capacitor (Android)

## 🚀 Instalação Rápida (Termux/Android)

### Pré-requisitos

```bash
# Atualizar pacotes
pkg update && pkg upgrade

# Instalar dependências
pkg install python nodejs git openssl
```

### 1. Clonar o repositório

```bash
cd ~
git clone <seu-repositorio> nemotron-studio
cd nemotron-studio
```

### 2. Configurar o Backend

```bash
cd backend

# Copiar arquivo de variáveis de ambiente
cp .env.example .env

# Editar o .env e adicionar sua NEMOTRON_API_KEY
# Obtenha em: https://build.nvidia.com/
nano .env

# Iniciar o backend
bash start.sh
```

O backend estará disponível em `http://localhost:8000`

### 3. Configurar o Frontend

Em outro terminal do Termux:

```bash
cd frontend

# Instalar dependências
npm install

# Iniciar o servidor de desenvolvimento
bash start.sh
```

O frontend estará disponível em `http://localhost:3000`

### 4. Acessar

Abra o navegador e acesse: `http://localhost:3000`

Ou para PWA, adicione à tela inicial do seu navegador mobile.

## 📦 Build para Android (Capacitor)

```bash
cd frontend

# Instalar Capacitor
npm install @capacitor/core @capacitor/cli @capacitor/android

# Inicializar Capacitor (primeira vez apenas)
npx cap init

# Adicionar plataforma Android
npx cap add android

# Build do frontend
npm run build

# Sincronizar com Capacitor
npx cap sync android

# Abrir no Android Studio
npx cap open android
```

## 🧪 Testes

### Backend

```bash
cd backend
source .venv/bin/activate
pip install pytest pytest-asyncio
pytest
```

### Frontend

```bash
cd frontend
npm run build  # Verifica se compila sem erros
```

## 📁 Estrutura do Projeto

```
nemotron-studio/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # Aplicação FastAPI
│   │   ├── config.py            # Configurações
│   │   ├── database.py          # Banco de dados SQLAlchemy
│   │   ├── models.py            # Modelos de dados
│   │   ├── auth.py              # Autenticação JWT
│   │   ├── nemotron_client.py   # Cliente da API Nemotron
│   │   ├── opencode.py          # Integração com OpenCode
│   │   ├── rate_limiter.py      # Rate limiting (20 RPM)
│   │   └── api/
│   │       ├── __init__.py
│   │       ├── auth.py          # Rotas de auth
│   │       ├── projects.py      # Rotas de projetos/agentes/tarefas
│   │       ├── chat.py          # Rotas de chat com IA
│   │       └── files.py         # Rotas de arquivos e builds
│   ├── requirements.txt
│   ├── .env
│   ├── .env.example
│   └── start.sh
├── frontend/
│   ├── public/
│   │   ├── manifest.json      # PWA manifest
│   │   ├── sw.js              # Service Worker
│   │   ├── icon-192.svg
│   │   ├── icon-512.svg
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── Toast.tsx
│   │   │   ├── ToastContainer.tsx
│   │   │   └── ui/
│   │   │       ├── Card.tsx
│   │   │       └── Badge.tsx
│   │   ├── lib/
│   │   │   ├── api.ts         # Cliente da API
│   │   │   └── utils.ts
│   │   ├── pages/
│   │   │   ├── App.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── ProjectPage.tsx
│   │   │   └── SettingsPage.tsx
│   │   ├── stores/
│   │   │   ├── authStore.ts
│   │   │   └── projectStore.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── index.css
│   │   └── main.tsx
│   ├── capacitor.config.ts
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── tsconfig.json
│   └── start.sh
└── README.md
```

## 🔑 API Keys

Após fazer login, acesse **Configurações** para gerar sua API Key da Nemotron Studio. Esta chave é usada para autenticar requisições diretamente à API do backend (útil para integrações externas).

## ⚠️ Rate Limiting

O sistema implementa um limite global de **20 RPM (requisições por minuto)** para a API do Nemotron. Se excedido, você receberá um erro HTTP 429 com o tempo de espera recomendado.

## 🛡️ Segurança

- Autenticação via JWT (access token)
- Senhas hasheadas com bcrypt
- API Keys geradas com hash SHA-256
- Rate limiting por usuário/IP
- Confirmação para operações destrutivas (exclusão)
- CORS configurável

## 📱 Compatibilidade

- ✅ Android (via PWA ou Capacitor)
- ✅ Termux
- ✅ Desktop (Chrome, Firefox, Safari, Edge)
- ✅ iOS (via PWA)

## 📄 Licença

MIT