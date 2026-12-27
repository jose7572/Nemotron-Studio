/* NVIDIA Nemotron 3.5 Super VL: chave, chamadas e delegação para vários agentes. */
(function () {
  var KEY = 'nemotron-nvidia-key', DB = 'nemotron-local-db';
  var URL_ = 'https://integrate.api.nvidia.com/v1/chat/completions', MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
  var ROLES = { director: 'Diretor', designer: 'Designer', modeler: 'Modelador', programmer: 'Programador', organizer: 'Organizador', tester: 'Testador' };
  var db = function () { return JSON.parse(localStorage.getItem(DB)); };
  var save = function (d) { localStorage.setItem(DB, JSON.stringify(d)); };
  var getKey = function () { return (localStorage.getItem(KEY) || '').trim(); };

  async function ask(messages, key, maxTokens) {
    key = key || getKey();
    if (!key) throw new Error('Coloque sua API key da NVIDIA em Settings.');
    var req = { url: URL_, method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/json' },
      data: { model: MODEL, messages: messages, max_tokens: maxTokens || 8192, temperature: 0.6, stream: false }, connectTimeout: 30000, readTimeout: 300000 };
    var status, data;
    try {
      var cap = window.Capacitor;
      if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
        var r = await cap.nativePromise('CapacitorHttp', 'request', req); status = r.status; data = r.data;
      } else {
        var f = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.data) }); status = f.status; data = await f.text();
      }
    } catch (e) { throw new Error('Sem resposta da NVIDIA. Verifique a internet. (' + e.message + ')'); }
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) {} }
    if (status === 401 || status === 403) throw new Error('A NVIDIA recusou a chave (erro ' + status + ').');
    if (status === 429) throw new Error('Limite de uso da NVIDIA atingido. Espere um minuto.');
    if (status >= 300) throw new Error('Erro ' + status + ' da NVIDIA: ' + JSON.stringify(data).slice(0, 200));
    var text = String(((data.choices || [])[0] || {}).message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (!text && !maxTokens) throw new Error('A NVIDIA devolveu uma resposta vazia. Tente de novo.');
    return text;
  }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) k === 'onclick' ? n.onclick = attrs[k] : n.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { n.append(c); });
    return n;
  }
  function modal(title) {
    var box = el('div', { class: 'card', style: 'width:100%;max-width:28rem;max-height:85vh;overflow:auto;background:' + (document.documentElement.classList.contains('dark') ? '#0f172a' : '#fff') },
      [el('h3', { class: 'text-lg font-semibold text-white', style: 'margin-bottom:12px' }, [title])]);
    var wrap = el('div', { style: 'position:fixed;inset:0;z-index:100;background:#0009;display:flex;align-items:center;justify-content:center;padding:16px' }, [box]);
    document.body.append(wrap);
    return { box: box, close: function () { wrap.remove(); } };
  }
  var button = function (label, cls, fn) { return el('button', { type: 'button', class: cls + ' w-full', style: 'margin-top:8px', onclick: fn }, [label]); };
  var note = function () { return el('p', { class: 'text-sm text-dark-400', style: 'margin-top:8px;white-space:pre-wrap;overflow-wrap:anywhere' }); };

  window.__nvidiaKey = function () {
    var m = modal('API Key da NVIDIA (Nemotron 3.5 Super VL)');
    var input = el('input', { class: 'input', type: 'password', placeholder: 'nvapi-...', autocomplete: 'off' });
    input.value = getKey();
    var msg = note();
    msg.textContent = 'A chave fica salva só neste aparelho. Ela é criada em build.nvidia.com.';
    m.box.append(input, msg,
      button('Salvar e testar', 'btn-primary', async function () {
        var k = input.value.trim();
        if (!k) { msg.textContent = 'Cole a chave no campo acima.'; return; }
        localStorage.setItem(KEY, k);
        msg.textContent = 'Testando... pode levar um pouco.';
        try { await ask([{ role: 'user', content: 'Responda apenas: ok' }], k, 512); msg.textContent = 'Chave salva e funcionando!'; }
        catch (e) { msg.textContent = 'Chave salva, mas o teste falhou: ' + e.message; }
      }),
      button('Remover chave', 'btn-ghost', function () { localStorage.removeItem(KEY); input.value = ''; msg.textContent = 'Chave removida.'; }),
      button('Fechar', 'btn-ghost', m.close));
  };

  var system = function (project, agent) {
    return 'Você é ' + agent.name + ', agente ' + (ROLES[agent.agent_type] || agent.agent_type) + ' do projeto "' + project.name + '". ' +
      (project.description || '') + ' Responda em português, de forma prática, dentro da sua função.';
  };

  window.__chat = async function (projectId, agentId, text) {
    background(true);
    try { return await chat(projectId, agentId, text); } finally { background(false); }
  };
  async function chat(projectId, agentId, text) {
    var d = db(), project = d.projects.find(function (p) { return p.id === projectId; });
    var agent = d.agents.find(function (a) { return a.id === agentId; }) || { name: 'Diretor', agent_type: 'director' };
    var history = d.messages.filter(function (m) { return m.project_id === projectId && !m.error; }).slice(-20)
      .map(function (m) { return { role: m.role, content: m.content }; });
    var wait = el('div', { class: 'card', style: 'position:fixed;left:50%;transform:translateX(-50%);bottom:90px;z-index:90;padding:8px 16px;white-space:nowrap' }, [agent.name + ' está pensando...']);
    document.body.append(wait);
    var team = d.agents.filter(function (a) { return a.project_id === projectId && a.agent_type !== 'director'; });
    var prompt = system(project, agent);
    if (agent.agent_type === 'director') {
      prompt += team.length
        ? ' Você coordena a equipe e NUNCA executa o trabalho sozinho. Quando o usuário pedir algo, divida em tarefas diferentes e complementares para os agentes abaixo (use todos os que fizerem sentido; agentes da mesma função recebem partes diferentes). ' +
          'Equipe: ' + JSON.stringify(team.map(function (a) { return { agent_id: a.id, nome: a.name, funcao: ROLES[a.agent_type] }; })) +
          ' Tarefas de Testador vêm por último e revisam o trabalho dos outros. Responda SOMENTE com JSON válido neste formato: {"reply":"resumo curto da divisão","tasks":[{"agent_id":1,"title":"título","description":"o que fazer"}]}. Se for só conversa ou pergunta, use "tasks":[].'
        : ' Ainda não há equipe. Se o usuário pedir um trabalho, peça para montar a equipe na aba Agentes e não faça o trabalho.';
    }
    try {
      var out = await ask([{ role: 'system', content: prompt }].concat(history, [await withFiles(projectId, text)]));
      var plan = null, match = out.match(/\{[\s\S]*\}/);
      if (agent.agent_type === 'director' && team.length && match) { try { plan = JSON.parse(match[0]); } catch (e) {} }
      if (!plan || !Array.isArray(plan.tasks)) return { content: out };
      var tasks = plan.tasks.filter(function (t) { return t && t.title && team.some(function (a) { return a.id === Number(t.agent_id); }); });
      var lines = tasks.map(function (t) { return '• ' + team.find(function (a) { return a.id === Number(t.agent_id); }).name + ': ' + t.title; });
      return { content: (plan.reply || 'Tarefas divididas.') + (lines.length ? '\n\n' + lines.join('\n') + '\n\n' : ''), tasks: tasks };
    }
    catch (e) { return { content: '⚠️ ' + e.message, error: true }; }
    finally { wait.remove(); }
  }

  // .mcpack, .mcaddon e .zip (inclusive um pacote dentro do outro)
  async function readZip(blob, prefix, budget, depth) {
    var tail = new DataView(await blob.slice(Math.max(0, blob.size - 66000)).arrayBuffer()), e = tail.byteLength - 22;
    while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip inválido');
    var count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
    var buf = await blob.slice(start, start + size).arrayBuffer(), view = new DataView(buf), entries = [], p = 0;
    for (var i = 0; i < count && p + 46 <= size; i++) {
      var n = view.getUint16(p + 28, true);
      var entry = { method: view.getUint16(p + 10, true), packed: view.getUint32(p + 20, true), size: view.getUint32(p + 24, true), offset: view.getUint32(p + 42, true), name: new TextDecoder().decode(new Uint8Array(buf, p + 46, n)) };
      if (!/\/$/.test(entry.name)) entries.push(entry);
      p += 46 + n + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    async function open(x) {
      var h = new DataView(await blob.slice(x.offset, x.offset + 30).arrayBuffer());
      var from = x.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true), data = blob.slice(from, from + x.packed);
      if (x.method === 0) return data;
      if (x.method !== 8) throw new Error('compressão não suportada');
      return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    }
    // manifest primeiro, depois a lógica do pacote, por último modelos e traduções
    var rank = function (x) { return /manifest\.json$/i.test(x.name) ? 0 : /\.(mcfunction|js|ts)$|(^|\/)(entities|items|blocks|recipes|functions|scripts|entity)\//i.test(x.name) ? 1 : 2; };
    entries.sort(function (a, b) { return rank(a) - rank(b); });
    var out = '\n\n=== Pacote ' + prefix + ' (' + entries.length + ' arquivos) ===\n' + entries.map(function (x) { return x.name; }).join('\n').slice(0, 4000);
    budget.left -= out.length;
    for (var x of entries) {
      try {
        if (/\.(mcpack|mcaddon|zip)$/i.test(x.name)) {
          if (depth < 2 && x.size < 100 * 1024 * 1024) out += await readZip(await open(x), prefix + '/' + x.name, budget, depth + 1);
        } else if (budget.left > 0 && x.size < 2000000 && /\.(json|mcfunction|js|ts|lang|txt|md|material)$/i.test(x.name)) {
          var body = (await (await open(x)).text()).slice(0, Math.min(budget.left, 8000));
          budget.left -= body.length;
          out += '\n\n--- ' + prefix + '/' + x.name + ' ---\n' + body;
        }
      } catch (err) { out += '\n[não consegui ler ' + x.name + ']'; }
    }
    return out;
  }
  async function readFiles(pid) {
    var files = db().files.filter(function (f) { return f.project_id === pid && !f.is_directory; }).reverse(); // os enviados por último têm prioridade
    var text = '', images = [], skipped = [], left = 60000;
    for (var f of files) {
      try {
        var blob = null;
        if (f.stored) await blobs('readonly', function (st) { var r = st.get(f.id); r.onsuccess = function () { blob = r.result; }; });
        else if (String(f.content || '').indexOf('data:') === 0) blob = await (await fetch(f.content)).blob();
        else blob = new Blob([f.content || '']);
        if (/^image\//.test(f.mime_type || (blob && blob.type) || '')) {
          if (images.length >= 4) { skipped.push(f.name); continue; }
          var bmp = await createImageBitmap(blob), k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
          var canvas = el('canvas'); canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
          var ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
          images.push({ name: f.name, url: canvas.toDataURL('image/jpeg', 0.8) });
          continue;
        }
        if (/\.(mcpack|mcaddon|zip)$/i.test(f.name)) {
          if (left <= 0) { skipped.push(f.name); continue; }
          var budget = { left: left };
          text += await readZip(blob, f.name, budget, 0); left = budget.left;
          continue;
        }
        var part = await blob.slice(0, Math.max(left, 0) * 2).text();
        var bad = (part.slice(0, 4000).match(/[\u0000\uFFFD]/g) || []).length;
        if (left <= 0 || bad > 8) { skipped.push(f.name); continue; }
        var cut = part.slice(0, Math.min(left, 30000)); left -= cut.length;
        text += '\n\n=== Arquivo: ' + (f.path || f.name) + ' ===\n' + cut + (cut.length < part.length || blob.size > cut.length * 4 ? '\n[cortado]' : '');
      } catch (e) { skipped.push(f.name); }
    }
    return { text: text, images: images, skipped: skipped };
  }
  // Mensagem do usuário com os arquivos do projeto anexados
  async function withFiles(pid, prompt) {
    var f = await readFiles(pid), extra = '';
    if (f.text) extra += '\n\nArquivos do projeto (material de consulta):' + f.text;
    if (f.images.length) extra += '\n\nImagens anexadas: ' + f.images.map(function (i) { return i.name; }).join(', ');
    if (f.skipped.length) extra += '\n\nArquivos que não puderam ser lidos: ' + f.skipped.join(', ');
    var content = prompt + extra;
    if (f.images.length) content = [{ type: 'text', text: content }].concat(f.images.map(function (i) { return { type: 'image_url', image_url: { url: i.url } }; }));
    return { role: 'user', content: content };
  }

  // Designer: gera imagem com o FLUX (mesma chave da NVIDIA)
  async function makeImage(prompt) {
    var req = { url: 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein', method: 'POST',
      headers: { Authorization: 'Bearer ' + getKey(), 'Content-Type': 'application/json', Accept: 'application/json' },
      data: { prompt: prompt.slice(0, 2000), width: 1024, height: 1024, steps: 30 }, connectTimeout: 30000, readTimeout: 300000 };
    var status, data, cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
      var r = await cap.nativePromise('CapacitorHttp', 'request', req); status = r.status; data = r.data;
    } else {
      var f = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.data) }); status = f.status; data = await f.text();
    }
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) {} }
    if (status >= 300) throw new Error('erro ' + status + ': ' + JSON.stringify(data).slice(0, 200));
    var art = (data.artifacts || [])[0];
    if (!art || !art.base64 || art.finishReason !== 'SUCCESS') throw new Error(art && art.finishReason === 'CONTENT_FILTERED' ? 'o filtro de conteúdo bloqueou' : 'a NVIDIA não devolveu imagem');
    return await (await fetch('data:image/jpeg;base64,' + art.base64)).blob();
  }
  async function addImages(pid, agent, text) {
    var prompts = (text.match(/^\W*IMAGEM\W*:.+$/gim) || []).slice(0, 2).map(function (l) { return l.replace(/^\W*IMAGEM\W*:\s*/i, ''); });
    for (var i = 0; i < prompts.length; i++) {
      var wait = pill(agent.name + ' desenhando...'), d;
      try {
        var blob = await makeImage(prompts[i]);
        d = db(); var id = ++d.seq; save(d);
        await blobs('readwrite', function (st) { st.put(blob, id); });
        d = db();
        var name = 'imagem-' + id + '.jpg';
        d.files.push({ id: id, project_id: pid, name: name, path: name, size: blob.size, stored: true, mime_type: 'image/jpeg', is_directory: false, created_at: new Date().toISOString() });
        post(d, pid, agent.id, '🎨 ' + name);
        d.messages[d.messages.length - 1].image = id;
        save(d);
      } catch (e) { d = db(); post(d, pid, agent.id, '⚠️ Não consegui gerar a imagem: ' + e.message); save(d); }
      wait.remove(); refresh(pid);
    }
  }
  window.__showImage = async function (host, id) {
    if (host.dataset.ready) return;
    host.dataset.ready = '1';
    var blob = null;
    await blobs('readonly', function (st) { var r = st.get(id); r.onsuccess = function () { blob = r.result; }; });
    if (blob) host.replaceChildren(el('img', { src: URL.createObjectURL(blob), alt: 'Imagem gerada', style: 'max-width:100%;border-radius:8px;margin-top:8px' }));
  };

  var queued = {}, chain = Promise.resolve();
  function pill(text) {
    var p = el('div', { class: 'card text-dark-200', style: 'position:fixed;left:12px;right:12px;bottom:90px;z-index:90;padding:8px 16px;text-align:center;pointer-events:none;background:' + (document.documentElement.classList.contains('dark') ? '#0f172a' : '#fff') }, [text]);
    document.body.append(p);
    return p;
  }
  function post(d, pid, agentId, content) {
    d.messages.push({ id: ++d.seq, project_id: pid, role: 'assistant', agent_id: agentId, metadata: {}, content: content, created_at: new Date().toISOString() });
  }
  function setTask(taskId, fields) {
    var d = db(), t = d.tasks.find(function (x) { return x.id === taskId; });
    if (t) { Object.assign(t, fields); save(d); refresh(t.project_id); }
  }

  async function runTask(pid, taskId) {
    var d = db(), task = d.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return; // apagada enquanto esperava na fila
    var batch = (d.batches || {})[task.batch], ids = task.agent_ids || [];
    var outputs = [];
    setTask(taskId, { status: 'in_progress' });
    var wait;
    try {
      for (var i = 0; i < ids.length; i++) {
        d = db();
        var a = d.agents.find(function (x) { return x.id === ids[i]; });
        var project = d.projects.find(function (p) { return p.id === pid; });
        if (!a || !project) continue;
        var before = ((batch && (d.batches[task.batch] || {}).outputs) || []).concat(outputs);
        wait = pill(a.name + ' trabalhando em "' + task.title + '"...');
        var draws = a.agent_type === 'designer' ? ' Você consegue gerar imagens. Se a tarefa pedir arte, ícone, textura, logo ou qualquer imagem, inclua no fim até 2 linhas no formato "IMAGEM: <descrição detalhada em inglês>".' : '';
        var out = await ask([{ role: 'system', content: system(project, a) + draws },
          await withFiles(pid, (batch ? 'Pedido do usuário: ' + batch.request + '\n\n' : '') + 'Sua tarefa: ' + task.title + '\n' + (task.description || '') +
            (before.length ? '\n\nTrabalho já feito pela equipe (use como base, sem repetir):\n' + before.join('\n\n').slice(-30000) : ''))]);
        wait.remove();
        outputs.push('— ' + a.name + ' —\n' + out);
        d = db(); post(d, pid, a.id, '✅ ' + task.title + '\n\n' + out); save(d); refresh(pid);
        if (a.agent_type === 'designer') await addImages(pid, a, out);
      }
      if (!outputs.length) throw new Error('A tarefa está sem agente. Toque em ▶ e escolha um.');
      d = db();
      d.tasks = d.tasks.filter(function (t) { return t.id !== taskId; });
      if (d.batches && d.batches[task.batch]) d.batches[task.batch].outputs.push('[' + task.title + ']\n' + outputs.join('\n\n'));
      save(d); refresh(pid);
      await finishBatch(pid, task.batch);
    } catch (e) {
      if (wait) wait.remove();
      setTask(taskId, { status: 'failed' });
      d = db(); post(d, pid, ids[0], '⚠️ Falha em "' + task.title + '": ' + e.message + '\nToque em ▶ na aba Tarefas para tentar de novo.'); save(d); refresh(pid);
    }
  }

  async function finishBatch(pid, id) {
    var d = db(), batch = (d.batches || {})[id];
    if (!batch || batch.summarizing || d.tasks.some(function (t) { return t.batch === id; })) return;
    if (!batch.outputs.length) return;
    var director = d.agents.find(function (a) { return a.project_id === pid && a.agent_type === 'director'; }) || { name: 'Diretor', agent_type: 'director' };
    var project = d.projects.find(function (p) { return p.id === pid; });
    batch.summarizing = true; save(d);
    var wait = pill(director.name + ' preparando o resumo...'), size = Math.floor(60000 / batch.outputs.length), text;
    try {
      text = '📋 Resumo do Diretor\n\n' + await ask([{ role: 'system', content: system(project, director) },
        { role: 'user', content: 'Pedido original: ' + batch.request + '\n\nA equipe terminou. Resuma tudo o que foi feito, aponte problemas e pendências e pergunte o que o usuário quer fazer agora.\n\n' +
          batch.outputs.map(function (o) { return o.slice(0, size); }).join('\n\n') }]);
      d = db(); delete d.batches[id];
    } catch (e) {
      text = '⚠️ A equipe terminou, mas não consegui gerar o resumo: ' + e.message + '\nPeça "resuma o que foi feito" aqui no chat.';
      d = db(); delete d.batches[id];
    }
    wait.remove();
    post(d, pid, director.id, text); save(d); refresh(pid);
  }

  // Serviço Android que mantém o app rodando enquanto os agentes trabalham
  var busy = 0;
  function background(on) {
    busy += on ? 1 : -1;
    var cap = window.Capacitor;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
    if (busy === (on ? 1 : 0)) cap.nativePromise('AgentService', on ? 'start' : 'stop', {}).catch(console.error);
  }

  function enqueue(pid, taskId) {
    if (queued[taskId]) return;
    queued[taskId] = true;
    background(true);
    setTask(taskId, { status: 'in_progress' });
    chain = chain.then(function () { return runTask(pid, taskId); }).catch(console.error).then(function () { delete queued[taskId]; background(false); });
  }

  // Pergunta o modo antes de criar as tarefas do Diretor
  window.__plan = function (pid, tasks, request) {
    var m = modal('Como aprovar as ' + tasks.length + ' tarefas?'), info = note();
    info.textContent = tasks.map(function (t) {
      var a = db().agents.find(function (x) { return x.id === Number(t.agent_id); });
      return '• ' + (a ? a.name : '?') + ': ' + t.title;
    }).join('\n') + '\n\nManual: você aprova cada uma na aba Tarefas (▶).\nAutomático: a equipe começa agora.';
    function create(auto) {
      m.close();
      var d = db(), batch = ++d.seq;
      (d.batches = d.batches || {})[batch] = { request: request, outputs: [] };
      var testers = function (t) { var a = d.agents.find(function (x) { return x.id === Number(t.agent_id); }); return a && a.agent_type === 'tester' ? 1 : 0; };
      var ids = tasks.slice().sort(function (x, y) { return testers(x) - testers(y); }).map(function (t) {
        var task = { id: ++d.seq, project_id: pid, batch: batch, title: String(t.title), description: String(t.description || ''), agent_id: Number(t.agent_id), agent_ids: [Number(t.agent_id)], status: 'pending', created_at: new Date().toISOString() };
        d.tasks.push(task);
        return task.id;
      });
      save(d); refresh(pid);
      if (auto) {
        var fresh = db(); fresh.tasks.forEach(function (t) { if (ids.indexOf(t.id) >= 0) t.auto = true; }); save(fresh);
        ids.forEach(function (id) { enqueue(pid, id); });
      }
    }
    m.box.append(info, button('Manual', 'btn-ghost', function () { create(false); }), button('Automático', 'btn-primary', function () { create(true); }));
  };

  window.__delegate = function (projectId, task) {
    var m = modal('Aprovar: ' + task.title), list = el('div'), status = note();
    var saved = db().tasks.find(function (t) { return t.id === task.id; });
    if (!saved) { m.close(); return; }
    var chosen = new Set(saved.agent_ids || []);
    list.replaceChildren.apply(list, db().agents.filter(function (a) { return a.project_id === projectId; }).map(function (a) {
      var c = el('input', { type: 'checkbox', style: 'width:20px;height:20px' });
      c.checked = chosen.has(a.id);
      c.onchange = function () { c.checked ? chosen.add(a.id) : chosen.delete(a.id); };
      return el('label', { class: 'text-dark-200', style: 'display:flex;gap:10px;align-items:center;padding:8px 0' }, [c, a.name + ' (' + (ROLES[a.agent_type] || a.agent_type) + ')']);
    }));
    status.textContent = saved.description || '';
    m.box.append(status, list, button('Aprovar e executar', 'btn-primary', function () {
      if (!chosen.size) { status.textContent = 'Marque pelo menos um agente.'; return; }
      if (!getKey()) { status.textContent = 'Coloque sua API key da NVIDIA em Settings primeiro.'; return; }
      var ids = Array.from(chosen);
      setTask(task.id, { agent_ids: ids, agent_id: ids[0], auto: true });
      m.close();
      enqueue(projectId, task.id);
    }), button('Fechar', 'btn-ghost', m.close));
  };

  // App fechado no meio da execução: a tarefa volta para pendente
  (function () {
    var d = db();
    if (!d) return;
    var resume = d.tasks.filter(function (t) { return t.auto && t.status === 'in_progress'; });
    d.tasks.forEach(function (t) { if (t.status === 'in_progress') t.status = 'pending'; });
    Object.keys(d.batches || {}).forEach(function (k) { delete d.batches[k].summarizing; });
    save(d);
    // retoma o que foi interrompido, depois que o app terminar de abrir
    if (resume.length) setTimeout(function () { resume.forEach(function (t) { enqueue(t.project_id, t.id); }); }, 1500);
  })();

  // Arquivos grandes ficam no IndexedDB (o localStorage só aguenta ~5 MB)
  function blobs(mode, action) {
    return new Promise(function (ok, fail) {
      var open = indexedDB.open('nemotron-files', 1);
      open.onupgradeneeded = function () { open.result.createObjectStore('blobs'); };
      open.onerror = function () { fail(open.error); };
      open.onsuccess = function () {
        var tx = open.result.transaction('blobs', mode);
        action(tx.objectStore('blobs'));
        tx.oncomplete = function () { open.result.close(); ok(); };
        tx.onabort = tx.onerror = function () { open.result.close(); fail(tx.error); };
      };
    });
  }
  window.__dropBlob = function (id) { return blobs('readwrite', function (s) { s.delete(id); }).catch(console.error); };

  function refresh(pid) {
    var st = window.__store.getState();
    st.fetchTasks(pid); st.fetchAgents(pid); st.fetchFiles(pid); st.fetchChatHistory(pid);
  }
  window.__refresh = refresh;

  window.__del = function (list, id, pid) {
    if (!window.confirm(list === 'agents' ? 'Apagar este agente?' : 'Apagar esta tarefa?')) return;
    var d = db(), gone = d[list].find(function (x) { return x.id === id; });
    d[list] = d[list].filter(function (x) { return x.id !== id; });
    if (list === 'agents') dropFromTasks(d, [id]);
    save(d); refresh(pid);
    if (list === 'tasks' && gone && gone.batch) finishBatch(pid, gone.batch);
  };
  function dropFromTasks(d, ids) {
    d.tasks.forEach(function (t) {
      if (t.agent_ids) t.agent_ids = t.agent_ids.filter(function (i) { return ids.indexOf(i) < 0; });
      if (ids.indexOf(t.agent_id) >= 0) t.agent_id = (t.agent_ids || [])[0];
    });
  }

  window.__team = function (host, pid) {
    if (host.dataset.ready) return;
    host.dataset.ready = '1';
    var types = Object.keys(ROLES).slice(1), current = {}, counts = {}, names = {};
    types.forEach(function (t) {
      current[t] = db().agents.filter(function (a) { return a.project_id === pid && a.agent_type === t; });
      counts[t] = current[t].length;
      names[t] = current[t].map(function (a) { return a.name; });
    });
    var card = el('div', { class: 'card' }, [el('h3', { class: 'text-lg font-semibold text-white' }, ['Montar equipe']),
      el('p', { class: 'text-sm text-dark-400' }, ['Deslize e toque na quantidade. Depois renomeie e salve.'])]);
    types.forEach(function (t) {
      var fields = el('div'), chips = [];
      var row = el('div', { style: 'display:flex;gap:8px;overflow-x:auto;padding:6px 2px;scroll-snap-type:x mandatory' });
      function draw() {
        chips.forEach(function (c, n) { var on = n === counts[t]; c.style.background = on ? '#0284c7' : 'transparent'; c.style.color = on ? '#fff' : ''; });
        var inputs = [];
        for (var i = 0; i < counts[t]; i++) (function (i) {
          if (!names[t][i]) names[t][i] = ROLES[t] + ' ' + (i + 1);
          var input = el('input', { class: 'input', style: 'margin-top:6px', 'aria-label': 'Nome ' + ROLES[t] + ' ' + (i + 1) });
          input.value = names[t][i];
          input.oninput = function () { names[t][i] = input.value; };
          inputs.push(input);
        })(i);
        fields.replaceChildren.apply(fields, inputs);
      }
      for (var n = 0; n <= Math.max(20, counts[t]); n++) (function (n) {
        var c = el('button', { type: 'button', class: 'text-dark-200', 'aria-label': n + ' ' + ROLES[t], onclick: function () { counts[t] = n; draw(); } }, [String(n)]);
        c.style.cssText = 'flex:0 0 48px;height:44px;border:1px solid #64748b;scroll-snap-align:start';
        chips.push(c); row.append(c);
      })(n);
      card.append(el('p', { class: 'label', style: 'margin-top:14px' }, [ROLES[t]]), row, fields);
      draw();
    });
    card.append(button('Salvar equipe', 'btn-primary', function () {
      var d = db(), removed = [];
      types.forEach(function (t) {
        for (var i = 0; i < Math.max(counts[t], current[t].length); i++) {
          if (i >= counts[t]) { removed.push(current[t][i].id); continue; }
          var name = (names[t][i] || '').trim() || ROLES[t] + ' ' + (i + 1);
          if (current[t][i]) d.agents.find(function (a) { return a.id === current[t][i].id; }).name = name;
          else d.agents.push({ id: ++d.seq, project_id: pid, agent_type: t, name: name, status: 'idle', created_at: new Date().toISOString() });
        }
      });
      if (removed.length && !window.confirm('Isso vai apagar ' + removed.length + ' agente(s). Continuar?')) return;
      d.agents = d.agents.filter(function (a) { return removed.indexOf(a.id) < 0; });
      dropFromTasks(d, removed);
      save(d); delete host.dataset.ready; refresh(pid);
      window.alert('Equipe salva!');
    }));
    host.replaceChildren(card);
  };

  window.__upload = function (pid) {
    var input = el('input', { type: 'file', multiple: '', style: 'display:none' });
    input.onchange = async function () {
      var problems = [], wait = pill('Salvando arquivos...');
      for (var file of Array.from(input.files)) {
        if (file.size > 100 * 1024 * 1024) { problems.push(file.name + ': passa de 100 MB'); continue; }
        try {
          var id = db().seq + 1;
          var d = db(); d.seq = id; save(d); // reserva o número
          await blobs('readwrite', function (store) { store.put(file, id); });
          d = db();
          d.files.push({ id: id, project_id: pid, name: file.name, path: file.name, size: file.size, stored: true, mime_type: file.type, is_directory: false, created_at: new Date().toISOString() });
          save(d);
        } catch (e) { problems.push(file.name + ': sem espaço no aparelho'); }
      }
      wait.remove();
      input.remove(); refresh(pid);
      if (problems.length) window.alert(problems.join('\n'));
    };
    document.body.append(input);
    input.click();
  };

  window.__delProject = function (id, name) {
    if (Object.keys(queued).length) { window.alert('Espere os agentes terminarem antes de apagar um projeto.'); return; }
    if (!window.confirm('Apagar o projeto "' + name + '" com tarefas, chat e arquivos? Não dá para desfazer.')) return;
    var d = db();
    d.files.forEach(function (f) { if (f.project_id === id && f.stored) window.__dropBlob(f.id); });
    d.projects = d.projects.filter(function (p) { return p.id !== id; });
    ['agents', 'tasks', 'messages', 'files', 'builds'].forEach(function (l) { d[l] = d[l].filter(function (x) { return x.project_id !== id; }); });
    save(d); window.location.reload();
  };
})();
