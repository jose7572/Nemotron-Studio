# 📱 NEMOTRON STUDIO - BETA v1.0.0

## 🎯 O que é o Nemotron Studio?

O Nemotron Studio é um ambiente de desenvolvimento mobile (PWA) integrado à API do **Nemotron 3 Ultra** (NVIDIA). Ele permite que você converse com um Diretor de projeto, gerencie 7 agentes de IA, delegue tarefas, acompanhe progresso, visualize arquivos e builds — tudo pela interface, sem usar CLI.

---

## 🚀 COMO ACESSAR (Tutorial Passo a Passo)

### Pré-requisitos
- Android com Termux instalado
- Conexão com internet
- Uma API Key da NVIDIA (Nemotron 3 Ultra)

---

### Passo 1: Instalar dependências no Termux

Abra o Termux e execute:

```bash
pkg update && pkg upgrade -y
pkg install -y python nodejs git
```

### Passo 2: Baixar o projeto

```bash
cd ~
# Se você já tem o repositório:
cd nemotron-studio

# Ou clone (substitua pela sua URL):
# git clone <SUA_URL> nemotron-studio
# cd nemotron-studio
```

### Passo 3: Configurar o Backend

```bash
cd backend

# Copiar arquivo de exemplo de configuração
cp .env.example .env

# Editar o .env com sua API Key da NVIDIA
nano .env
```

No arquivo `.env`, preencha:
```
NEMOTRON_API_KEY=sua-api-key-da-nvidia-aqui
```

> 🔑 **Como obter sua API Key da NVIDIA:**
> 1. Acesse https://build.nvidia.com/
> 2. Crie uma conta gratuita
> 3. Gere uma API Key para o modelo "Nemotron 3 Ultra"
> 4. Copie e cole no `.env`

### Passo 4: Iniciar o Backend

```bash
cd backend
bash start.sh
```

O backend estará rodando em: **http://localhost:8000**

Deixe este terminal aberto. Abra um **novo terminal** do Termux para o próximo passo.

### Passo 5: Iniciar o Frontend

```bash
cd frontend
bash start.sh
```

O frontend estará rodando em: **http://localhost:3000**

### Passo 6: Acessar o App

No navegador do seu Android (ou no navegador do Termux), acesse:

```
http://localhost:3000
```

Ou, se estiver acessando de outro dispositivo na mesma rede Wi-Fi:
```
http://<IP-DO-SEU-ANDROID>:3000
```

---

## 📱 INSTALAR COMO PWA (App no Android)

Para instalar como um app nativo no seu Android:

1. Abra o Chrome no Android
2. Acesse `http://localhost:3000`
3. Toque nos **3 pontos** (menu) do Chrome
4. Selecione **"Adicionar à tela inicial"**
5. Confirme o nome "Nemotron Studio"
6. O ícone do app aparecerá na sua tela inicial!

---

## 🔐 PRIMEIRO ACESSO

### Criar Conta
1. Acesse `http://localhost:3000/register`
2. Preencha: E-mail, Senha, Nome completo
3. Clique em "Criar conta"

### Fazer Login
1. Acesse `http://localhost:3000/login`
2. Digite seu e-mail e senha
3. Clique em "Entrar"

---

## 🎮 COMO USAR (Funcionalidades)

### 1. Dashboard
- Veja seus projetos ativos
- Crie novos projetos
- Acompanhe estatísticas (agentes, tarefas, limite RPM)

### 2. Chat com o Diretor
- Converse com o agente Diretor
- Explique sua ideia de projeto
- O Diretor ajuda a planejar e coordenar

### 3. Agentes (7 ao todo)
Cada projeto vem com 7 agentes pré-configurados:

| Agente | Tipo | Função |
|--------|------|--------|
| Diretor | director | Coordena o projeto |
| UI Designer | designer | Interface e UX |
| Model Architect | modeler | Modelos de dados |
| Backend Developer | programmer | Código backend |
| Frontend Developer | programmer | Código frontend |
| Project Organizer | organizer | Organização |
| DevOps Organizer | organizer | Builds e deploy |

### 4. Tarefas
- Crie tarefas para o projeto
- Delegue para agentes específicos
- Acompanhe o status (Pendente → Em Andamento → Concluído)

### 5. Arquivos
- Crie, edite e visualize arquivos
- Faça upload de arquivos
- Navegue pela árvore de arquivos

### 6. Builds
- Crie builds (APK, AAB, Web, Docker)
- Acompanhe logs do build
- Baixe o resultado

### 7. Configurações
- Gerencie sua conta
- Crie e revogue API Keys
- Alterne entre Dark/Light mode

---

## ⚡ LIMITES IMPORTANTES

### Rate Limiting (20 RPM)
O sistema tem um limite global de **20 requisições por minuto** para a API do Nemotron.

- Se você exceder: receberá erro **429 Too Many Requests**
- Aguarde o tempo indicado no cabeçalho `Retry-After`
- Isso protege sua API Key da NVIDIA

### Autenticação
- Login com JWT (expira em 7 dias)
- Senhas armazenadas com hash
- API Keys geradas com SHA-256

---

## 🛠️ COMANDOS ÚTEIS

```bash
# Ver se o backend está rodando
curl http://localhost:8000/api/health

# Parar o backend
pkill -f uvicorn

# Reiniciar tudo
cd ~/nemotron-studio/backend && bash start.sh
cd ~/nemotron-studio/frontend && bash start.sh
```

---

## 📁 ESTRUTURA DO PROJETO

```
nemotron-studio/
├── backend/           # Python/FastAPI + SQLite
│   ├── app/
│   │   ├── main.py           # Aplicação principal
│   │   ├── config.py         # Configurações
│   │   ├── models.py         # Modelos de banco
│   │   ├── auth.py           # Autenticação JWT
│   │   ├── nemotron_client.py # Cliente API NVIDIA
│   │   ├── opencode.py       # Motor OpenCode
│   │   ├── rate_limiter.py   # Limite 20 RPM
│   │   └── api/              # Rotas REST
│   │       ├── auth.py       # Login/registro/API Keys
│   │       ├── projects.py   # Projetos/agentes/tarefas
│   │       ├── chat.py       # Chat com IA
│   │       └── files.py      # Arquivos/builds
│   ├── .env                  # Suas configurações
│   └── start.sh              # Script de início
│
├── frontend/           # React + Tailwind + Vite
│   ├── src/
│   │   ├── pages/        # Login, Register, Dashboard, Project, Settings
│   │   ├── stores/       # Zustand (auth, project)
│   │   ├── components/   # UI reutilizável
│   │   └── lib/          # API client, utils
│   ├── public/           # PWA (manifest, sw, ícones)
│   └── start.sh          # Script de início
│
└── README.md
```

---

## ❓ DÚVIDAS FREQUENTES

**Q: Não consigo acessar localhost:3000**
A: Verifique se o frontend está rodando (`npm run dev`). Tente `http://127.0.0.1:3000`.

**Q: Erro 429 (Rate Limit)**
A: Aguarde cerca de 3-6 segundos e tente novamente. O limite é 20 req/min.

**Q: Erro de autenticação com a NVIDIA**
A: Verifique se sua `NEMOTRON_API_KEY` está correta no `.env` do backend.

**Q: Posso usar no iOS?**
A: Sim, via PWA (Safari → Compartilhar → Adicionar à Tela Inicial).

**Q: O backend precisa ficar aberto?**
A: Sim, o Termux deve manter o backend rodando em background.

---

## 🐛 REPORTAR BUGS

Se encontrar problemas, verifique:
1. Logs do backend: `cat /data/data/com.termux/files/usr/tmp/opencode/nemotron-backend.log`
2. Console do navegador (F12 → Console)
3. Se o banco SQLite existe: `ls nemotron-studio/backend/nemotron_studio.db`

---

**Nemotron Studio BETA v1.0.0**  
Desenvolvido para Android + Termux  
Integrado ao Nemotron 3 Ultra (NVIDIA)