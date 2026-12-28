/* Telegram: recebe texto ou áudio pelo bot, passa ao Diretor e devolve a resposta. */
(function () {
  var CFG = 'nemotron-telegram', DB = 'nemotron-local-db';
  var load = function () { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch (e) { return {}; } };
  var store = function (c) { localStorage.setItem(CFG, JSON.stringify(c)); };
  var patch = function (fields) { var c = load(); Object.assign(c, fields); store(c); return c; };
  var db = function () { return JSON.parse(localStorage.getItem(DB)) || { projects: [], tasks: [] }; };
  var sleep = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  var isNative = function () { var c = window.Capacitor; return !!(c && c.isNativePlatform && c.isNativePlatform()); };
  var status = 'Desligado.';

  // fetch do próprio WebView: a espera longa não trava os plugins nativos
  async function api(method, params) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 70000);
    try {
      var r = await fetch('https://api.telegram.org/bot' + load().token + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}), signal: ctl.signal });
      var j = await r.json();
      if (!j.ok) { var e = new Error(j.description || 'erro ' + r.status); e.code = j.error_code; throw e; }
      return j.result;
    } finally { clearTimeout(timer); }
  }
  async function send(text) {
    var chat = load().owner;
    if (!chat) return;
    text = String(text || '').trim() || '(sem texto)';
    for (var i = 0; i < text.length && i < 16000; i += 4000) {
      try { await api('sendMessage', { chat_id: chat, text: text.slice(i, i + 4000) }); }
      catch (e) { console.error('Telegram:', e.message); return; }
    }
  }

  async function transcribe(fileId) {
    var c = load();
    if (!c.groq) throw new Error('Falta a chave da Groq em Settings para transcrever áudio.');
    var file = await api('getFile', { file_id: fileId });
    var url = 'https://api.telegram.org/file/bot' + c.token + '/' + file.file_path;
    var name = file.file_path.split('/').pop().replace(/\.oga$/i, '.ogg');
    if (isNative()) return (await window.Capacitor.nativePromise('AgentService', 'transcribe', { url: url, key: c.groq, name: name })).text;
    var audio = await (await fetch(url)).blob(), form = new FormData();
    form.append('model', 'whisper-large-v3'); form.append('language', 'pt'); form.append('file', audio, name);
    var r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + c.groq }, body: form });
    if (!r.ok) throw new Error('A Groq recusou o áudio (erro ' + r.status + ').');
    return (await r.json()).text;
  }

  var projects = function () { return db().projects; };
  function current() {
    var list = projects(), id = load().project;
    return list.find(function (p) { return p.id === id; }) || (list.length === 1 ? list[0] : null);
  }
  var listText = function () { return projects().map(function (p, i) { return (i + 1) + '. ' + p.name; }).join('\n') || 'Nenhum projeto. Crie um no app.'; };
  var HELP = 'Mande um texto ou um áudio com o que quer que a equipe faça.\n\n/projetos — lista os projetos\n/projeto nome ou número — escolhe o projeto\n/status — o que está em andamento\n/cancelar — para as tarefas do projeto';

  async function command(text) {
    var cmd = text.split(/\s+/)[0].toLowerCase().split('@')[0], arg = text.slice(text.split(/\s+/)[0].length).trim();
    if (cmd === '/projetos') return send(listText());
    if (cmd === '/projeto') {
      var list = projects(), q = arg.toLowerCase();
      var found = list[Number(arg) - 1] || list.find(function (p) { return p.name.toLowerCase() === q; }) || (q && list.find(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; }));
      if (!found) return send('Não achei esse projeto.\n' + listText());
      patch({ project: found.id });
      return send('Projeto atual: ' + found.name);
    }
    if (cmd === '/cancelar') {
      var target = current();
      if (!target) return send('Escolha um projeto com /projeto.\n' + listText());
      return send(window.__stop(target.id) ? '⏹️ Parado: ' + target.name : 'Não há nada em andamento.');
    }
    if (cmd === '/status') {
      var p = current();
      if (!p) return send('Escolha um projeto com /projeto.\n' + listText());
      var tasks = db().tasks.filter(function (t) { return t.project_id === p.id; });
      return send(p.name + ':\n' + (tasks.map(function (t) { return (t.status === 'in_progress' ? '⏳ ' : t.status === 'failed' ? '⚠️ ' : '• ') + t.title; }).join('\n') || 'Nenhuma tarefa pendente.'));
    }
    return send(HELP);
  }

  async function handle(message) {
    var c = load(), text = String(message.text || message.caption || '').trim();
    if (message.chat.type !== 'private') return;
    if (!c.owner) {
      // só vira dono quem souber o código mostrado no app
      if (text === '/start ' + c.code) { patch({ owner: message.chat.id }); await send('✅ Pronto, só você comanda este bot.\n\n' + HELP + '\n\n' + listText()); }
      return;
    }
    if (message.chat.id !== c.owner) return;
    var audio = message.voice || message.audio;
    if (audio) {
      if (audio.file_size > 20 * 1024 * 1024) return send('Áudio grande demais (máximo 20 MB).');
      text = String(await transcribe(audio.file_id) || '').trim();
      if (!text) return send('Não entendi o áudio. Tente de novo.');
      await send('🎙️ Entendi: ' + text);
    }
    if (!text) return send('Só entendo texto e áudio.');
    if (text.charAt(0) === '/') return command(text);
    var project = current();
    if (!project) return send('Escolha o projeto com /projeto nome e mande de novo.\n' + listText());
    await send('⏳ ' + project.name + ': o Diretor está pensando...');
    var reply = await window.__remote(project.id, text);
    await send(reply.content + (reply.tasks ? '\n\nA equipe começou. Aviso quando terminar.' : ''));
  }

  var running = 0, holding = false;
  function hold(on) {
    if (on === holding) return;
    holding = on;
    window.__background(on); // serviço Android, para continuar ouvindo com o app em segundo plano
  }
  async function loop(run) {
    hold(true);
    var wait = 8000; // sem internet, espera cada vez mais (até 1 min)
    while (run === running) {
      try {
        var updates = await api('getUpdates', { offset: load().offset || 0, timeout: 50, allowed_updates: ['message'] });
        if (run !== running) return;
        wait = 8000;
        status = load().owner ? 'Conectado.' : 'Aguardando você enviar ao bot:\n/start ' + load().code;
        for (var u of updates) {
          patch({ offset: u.update_id + 1 }); // antes de executar, para não repetir o pedido se o app fechar
          if (!u.message) continue;
          try { await handle(u.message); }
          catch (e) { await send('⚠️ ' + e.message); }
        }
      } catch (e) {
        if (run !== running) return;
        if (e.code === 401 || e.code === 404) { status = 'Token do bot inválido. Confira no @BotFather.'; patch({ on: false }); hold(false); return; }
        status = e.code === 409 ? 'Este bot já está sendo usado em outro lugar.' : 'Sem conexão com o Telegram, tentando de novo...';
        await sleep(wait);
        wait = Math.min(wait * 2, 60000);
      }
    }
  }
  function start() { running++; status = 'Conectando...'; loop(running); }
  function stop() { running++; status = 'Desligado.'; hold(false); }

  window.__notifyTelegram = function (text) { if (load().on) send(text); };

  window.__telegram = function () {
    var el = function (tag, attrs, text) { var n = document.createElement(tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (text) n.textContent = text; return n; };
    var c = load();
    var box = el('div', { class: 'card', style: 'width:100%;max-width:28rem;max-height:85vh;overflow:auto;background:' + (document.documentElement.classList.contains('dark') ? '#19191c' : '#fff') });
    var wrap = el('div', { style: 'position:fixed;inset:0;z-index:100;background:#0009;display:flex;align-items:center;justify-content:center;padding:16px' });
    var token = el('input', { class: 'input', type: 'password', placeholder: 'Token do @BotFather', autocomplete: 'off', style: 'margin-top:8px' });
    var groq = el('input', { class: 'input', type: 'password', placeholder: 'Chave da Groq (para áudio)', autocomplete: 'off', style: 'margin-top:8px' });
    token.value = c.token || ''; groq.value = c.groq || '';
    var msg = el('p', { class: 'text-sm text-dark-400', style: 'margin-top:12px;white-space:pre-wrap;user-select:text' });
    var clock = setInterval(function () { msg.textContent = status; }, 500);
    msg.textContent = status;
    var button = function (label, cls, fn) { var b = el('button', { type: 'button', class: cls + ' w-full', style: 'margin-top:8px' }, label); b.onclick = fn; return b; };
    box.append(el('h3', { class: 'text-lg font-semibold text-white' }, 'Telegram'),
      el('p', { class: 'text-sm text-dark-400' }, 'As chaves ficam salvas só neste aparelho.'), token, groq, msg,
      button('Salvar e ligar', 'btn-primary', function () {
        var t = token.value.trim(), old = load();
        if (!/^\d+:[\w-]+$/.test(t)) { status = 'Cole o token completo, no formato 123456:ABC...'; msg.textContent = status; return; }
        var next = { token: t, groq: groq.value.trim(), on: true, project: old.project };
        if (t === old.token) { next.owner = old.owner; next.offset = old.offset; next.code = old.code; }
        next.code = next.code || String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
        store(next); start(); msg.textContent = status;
      }),
      button('Desligar', 'btn-ghost', function () { patch({ on: false }); stop(); msg.textContent = status; }),
      button('Fechar', 'btn-ghost', function () { clearInterval(clock); wrap.remove(); }));
    wrap.append(box); document.body.append(wrap);
  };

  // o Android encerra o serviço depois de um tempo: liga de novo quando o app volta à tela
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && holding && isNative()) window.Capacitor.nativePromise('AgentService', 'start', {}).catch(console.error);
  });
  if (load().on && load().token) setTimeout(start, 2000);
})();
