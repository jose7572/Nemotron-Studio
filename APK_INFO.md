# 📱 NEMOTRON STUDIO - APK Alpha 0.1

## 📦 INFORMAÇÕES DO APK

| Campo | Valor |
|-------|-------|
| **Nome** | Nemotron Studio |
| **Versão** | Alpha 0.1 |
| **Pacote** | com.nemotron.studio |
| **Plataforma** | Android (Capacitor + WebView) |
| **Build** | Debug |
| **Arquitetura** | arm64-v8a (Android 64-bit) |

## 📍 CAMINHO DO APK (quando gerado)

```
data/data/com.termux/files/home/nemotron-studio/frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

## 🚀 COMO GERAR O APK

### Pré-requisitos no Termux:

```bash
pkg install -y openjdk-21 android-tools
export JAVA_HOME=/data/data/com.termux/files/usr
```

### Comandos para build:

```bash
cd /data/data/com.termux/files/home/nemotron-studio/frontend/android
chmod +x gradlew
./gradlew assembleDebug
```

O APK será gerado em:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

### Instalar no Android:

```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

Ou copie o APK para o dispositivo e instale manualmente.

---

## ✅ FUNCIONALIDADES DISPONÍVEIS (Alpha 0.1)

### 1. Autenticação
- ✅ Cadastro de usuário (e-mail + senha)
- ✅ Login com JWT (expira em 7 dias)
- ✅ Logout (botão nas Configurações)
- ✅ Página "Minha Conta"

### 2. Dashboard
- ✅ Lista de projetos ativos
- ✅ Estatísticas (projetos, agentes, tarefas, limite RPM)
- ✅ Criação de novo projeto
- ✅ Estados de carregamento (– durante load)

### 3. Projeto - Chat com o Diretor
- ✅ Interface de chat em tempo real
- ✅ Envio de mensagens para o Diretor
- ✅ Resposta do agente Diretor via Nemotron 3 Ultra
- ✅ Histórico de conversas
- ✅ Indicador de digitação/streaming

### 4. Gerenciamento de Agentes (7 por projeto)
- ✅ 1 Diretor (coordenação)
- ✅ 2 Designers/UI (interface e UX)
- ✅ 2 Programadores (código backend/frontend)
- ✅ 2 Organizadores (tarefas e DevOps)
- ✅ Visualização de status (idle/working/waiting/error)
- ✅ Criação de novos agentes
- ✅ Edição de agentes existentes

### 5. Tarefas
- ✅ Criação de tarefas (título + descrição + prioridade)
- ✅ Delegação de tarefas para agentes
- ✅ Acompanhamento de status (pendente → em andamento → concluído)
- ✅ Execução de tarefas via OpenCode
- ✅ Filtro por status

### 6. Arquivos
- ✅ Árvore de arquivos do projeto
- ✅ Criação de arquivos (nome, caminho, conteúdo)
- ✅ Visualização de conteúdo
- ✅ Exclusão de arquivos (com confirmação)
- ✅ Upload de arquivos

### 7. Builds
- ✅ Criação de builds (APK, AAB, Web, Docker)
- ✅ Comando de build personalizável
- ✅ Versão do build
- ✅ Logs de build
- ✅ Status do build (pending/building/success/failed)

### 8. Configurações
- ✅ Perfil do usuário (e-mail, nome, role)
- ✅ Gerenciamento de API Keys (criar, revogar, copiar)
- ✅ Alternar Dark/Light Mode
- ✅ Botão de logout

### 9. PWA
- ✅ Service Worker para cache offline
- ✅ Manifest para instalação como app
- ✅ Ícones 192x192 e 512x512
- ✅ Adicionar à tela inicial

### 10. Segurança
- ✅ Autenticação JWT
- ✅ Senhas hasheadas (bcrypt)
- ✅ API Keys com SHA-256
- ✅ Rate limiting: 20 RPM (requisições por minuto)
- ✅ Confirmação para operações destrutivas (exclusão)
- ✅ CORS configurável

### 11. Banco de Dados
- ✅ SQLite local
- ✅ Projetos, agentes, tarefas, arquivos, builds
- ✅ Chat messages
- ✅ API Keys
- ✅ Logs de auditoria
- ✅ Logs de rate limiting

---

## ⚠️ LIMITAÇÕES CONHECIDAS (Alpha 0.1)

| Limitação | Detalhes |
|-----------|----------|
| **API Nemotron** | Requer API Key válida da NVIDIA (https://build.nvidia.com/) |
| **OpenCode** | Integração preparada, mas requer OpenCode instalado no dispositivo |
| **Builds reais** | Comando de build é executado via OpenCode; não há build nativo Android no app |
| **Rate Limit** | 20 RPM global - pode limitar uso intensivo |
| **Java/Kotlin nativo** | Não há código nativo Android; tudo roda em WebView via Capacitor |
| **Notificações push** | Não implementadas nesta versão |
| **Armazenamento** | SQLite local no dispositivo (sem sincronização cloud) |
| **Tamanho do APK** | Aproximadamente 25-40MB (inclui WebView runtime) |

---

## 🔧 ESTRUTURA DO PROJETO

```
nemotron-studio/
├── backend/           # Python/FastAPI + SQLite
│   ├── app/
│   │   ├── main.py           # Servidor FastAPI
│   │   ├── config.py         # Configurações
│   │   ├── database.py       # SQLAlchemy async
│   │   ├── models.py         # Modelos de dados
│   │   ├── auth.py           # JWT + senhas
│   │   ├── nemotron_client.py # Cliente API NVIDIA
│   │   ├── opencode.py       # Motor OpenCode
│   │   ├── rate_limiter.py   # 20 RPM
│   │   └── api/
│   │       ├── auth.py       # Login/registro/API Keys
│   │       ├── projects.py   # Projetos/agentes/tarefas
│   │       ├── chat.py       # Chat com IA
│   │       └── files.py      # Arquivos/builds
│   ├── .env                  # Configurações (NEMOTRON_API_KEY)
│   ├── test-backend.sh       # Script de testes
│   └── start.sh              # Iniciar backend
│
├── frontend/           # React + TypeScript + Tailwind + Capacitor
│   ├── dist/           # Build de produção (servido pelo backend)
│   ├── android/        # Projeto Android nativo (Capacitor)
│   │   ├── app/
│   │   │   └── src/
│   │   │       └── main/
│   │   │           ├── assets/public/  # Web assets
│   │   │           └── java/           # Código nativo
│   │   ├── build.gradle
│   │   ├── settings.gradle
│   │   └── gradlew
│   ├── src/
│   │   ├── pages/        # Login, Register, Dashboard, Project, Settings
│   │   ├── stores/       # Zustand (auth, project)
│   │   ├── components/   # UI reutilizável
│   │   ├── lib/          # API client, utils
│   │   └── types/        # TypeScript types
│   ├── capacitor.config.ts
│   ├── package.json
│   └── start.sh          # Iniciar frontend
│
├── BETA.md              # Tutorial completo
└── README.md            # Documentação técnica
```

---

## 📱 COMO ACESSAR (sem APK)

Se não quiser instalar o APK, pode usar via navegador:

```bash
# Terminal 1 - Backend
cd ~/nemotron-studio/backend
cp .env.example .env
nano .env    # coloque sua NEMOTRON_API_KEY
bash start.sh

# Terminal 2 - Frontend
cd ~/nemotron-studio/frontend
bash start.sh

# Acessar: http://localhost:3000
```

Ou instalar como PWA:
1. Abra Chrome → `http://localhost:3000`
2. Menu (3 pontos) → "Adicionar à tela inicial"

---

## 🔑 CONFIGURAÇÃO OBRIGATÓRIA

Antes de usar, configure a API Key da NVIDIA:

1. Acesse https://build.nvidia.com/
2. Crie conta gratuita
3. Gere API Key para **Nemotron 3 Ultra**
4. Cole em `backend/.env`:
   ```
   NEMOTRON_API_KEY=sua-chave-aqui
   ```

---

## 🐛 BUGS CONHECIDOS

| Bug | Status | Solução |
|-----|--------|---------|
| Erro 429 (Rate Limit) | Conhecido | Aguarde 3-6s entre requisições |
| Tela branca no projeto | Corrigido | Atualizado para Alpha 0.1 |
| Light/Dark Mode | Corrigido | Funcional nas Configurações |
| Projetos carregando | Corrigido | Estados de loading adequados |

---

**Nemotron Studio Alpha 0.1**  
Build APK para Android  
Desenvolvido para Termux + Android  
Integrado ao Nemotron 3 Ultra (NVIDIA)