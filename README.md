# Nemotron Studio

App Android em que uma equipe de agentes de IA (NVIDIA Nemotron) trabalha nos arquivos dos seus projetos. Tudo roda no próprio celular, sem servidor seu.

**[Baixar o APK](../../releases/latest)** · [O que mudou](CHANGELOG.md)

## Recursos

- Diretor que divide o pedido entre programadores, designers, modeladores, testadores e outros
- Edição de arquivos, inclusive dentro de .zip, .mcpack, .mcaddon e .jar
- Pixel art, modelos em JSON com prévia e efeitos sonoros
- Modo contínuo, debate da equipe, "Ver atividade" e escritório 3D
- Controle pelo Telegram, por texto ou áudio
- Desfazer, backup e verificação de addons do Minecraft

Se o modelo principal (Nemotron 3.5 Super VL) falhar, o app tenta o reserva (Nemotron 3.5 Lightning), que não enxerga imagens.

## Como começar

1. Instale o APK e crie sua conta (ela fica só no aparelho).
2. Crie uma chave em [build.nvidia.com](https://build.nvidia.com) e cole no app.
3. Crie um projeto e toque em **Usar equipe pronta**.
4. Peça ao Diretor o que você quer.

Telegram (opcional): crie um bot no @BotFather e, para áudio, uma chave em [console.groq.com](https://console.groq.com). Depois vá em **Ajustes → Conectar ao Telegram**.

## Privacidade

Projetos e chaves ficam no aparelho. O conteúdo dos pedidos e arquivos é enviado à NVIDIA; com o Telegram ligado, mensagens passam pelo Telegram e os áudios pela Groq; pesquisas usam DuckDuckGo ou Wikipédia.

## Limites

- Até 30 pedidos por minuto à NVIDIA
- O Android limita o trabalho em segundo plano (cerca de 6 h por dia)
- Os testadores não executam o jogo

## Desenvolvimento

O app está em `frontend/` (React, TypeScript, Vite, Capacitor). A lógica local fica em `frontend/src/local/`. A pasta `backend/` é da versão antiga e não entra no APK.

O GitHub Actions (`.github/workflows/android.yml`) compila, roda `frontend/tests/smoke.py` com IA simulada e gera o APK.

```bash
cd frontend
npm ci
npm run build
python tests/smoke.py
```

## Licença

MIT
