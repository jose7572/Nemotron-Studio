# Changelog

## 2.1.0

- Modelo reserva: quando a NVIDIA falha no Nemotron 3.5 Super VL, o app tenta o Nemotron 3.5 Lightning (só texto)

## 2.0.1

- Corrigido: a tarefa falhava com "Cannot redefine property: job" quando a NVIDIA dava erro 503 três vezes seguidas

## 2.0.0 (2026-12-28)

Grande atualização: o app Android passa a funcionar sozinho no celular, com uma equipe de agentes que trabalha de verdade nos arquivos.

### Equipe e agentes
- IA: Nemotron 3.5 Super VL, com a sua própria chave da NVIDIA (botão nos Ajustes)
- Funções: Diretor, Designer, Modelador, Programador, Organizador, Sound-Maker, Animador, Testador e Supervisor (máx. 2); vários por função, com nome editável
- O Diretor divide o pedido entre os agentes, no modo Manual ou Automático, e entrega um resumo com relatório de alterações
- Os agentes criam, editam e apagam arquivos do projeto, inclusive dentro de .zip, .mcpack, .mcaddon e .jar
- Modo contínuo (até 40 rodadas), com testadores revisando o trabalho
- Debate da equipe, reclamações ao Diretor e pesquisa na internet
- Continuação automática de respostas cortadas

### Arte, modelos e sons
- Designers desenham em pixel art (o gerador de imagens foi removido)
- Modeladores criam modelos em JSON editável (Bedrock e Java)
- Prévias de texturas e modelos no chat
- Efeitos sonoros sintetizados

### Telegram
- Pedidos por texto ou áudio (transcrição pela Groq), resposta e resumo no chat do bot
- Pareamento por código; comandos /projetos, /projeto, /status e /cancelar

### Interface
- Visual novo, neutro e em português, com navegação embaixo (Chat, Tarefas, Arquivos, Equipe)
- Painel de progresso, tela "Ver atividade" e escritório 3D
- Equipe pronta com um toque, janelas do próprio app e Ajustes reorganizados

### Arquivos e segurança do trabalho
- Envio de arquivos (até 100 MB), pastas BP/RP e "Baixar tudo" em .zip
- Desfazer as alterações do último pedido
- Backup e restauração (sem as chaves)
- Verificação automática de addons do Minecraft

### Estabilidade e correções
- Loading infinito após o login, criação de projetos, tela preta nos Ajustes e tema claro/escuro corrigidos
- Login mantido ao reabrir
- Novas tentativas quando a NVIDIA está instável, pedidos espaçados e mais leves
- Cancelar tarefa ou parar tudo
- Diretor não assume mais o trabalho dos agentes nem cria tarefa de "distribuir tarefas"
- Agentes continuam trabalhando com o app em segundo plano
- Menos gasto de bateria e de pedidos

### Limites conhecidos
- O celular precisa estar ligado; o Android limita o segundo plano (cerca de 6 h por dia)
- Os testadores revisam código e imagens, mas não executam o jogo
- Prévias de modelos sem textura e sem rotações
- Os testes automáticos usam IA e Telegram simulados

### Instalação
Baixe o `.apk` na página de Releases. Se a instalação por cima falhar por assinatura diferente, **faça um backup em Ajustes antes de desinstalar** (versões antigas não têm essa opção, e desinstalar apaga os projetos).
