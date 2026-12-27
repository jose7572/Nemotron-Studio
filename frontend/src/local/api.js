/* Backend local: o APK não tem servidor, então a API roda aqui e salva no aparelho. */
(function () {
  var KEY = 'nemotron-local-db';
  function load() {
    var d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    return d || { seq: 0, users: [], keys: [], projects: [], agents: [], tasks: [], messages: [], files: [], builds: [] };
  }
  function now() { return new Date().toISOString(); }
  var OFFLINE = 'Use o botão Delegar na aba Tarefas.';
  function fail(config, status, msg) {
    var e = new Error(msg); e.config = config; e.response = { status: status, data: { detail: msg }, headers: {}, config: config };
    throw e;
  }
  function hash(s) {
    var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h);
  }
  window.__localApi = async function (config) {
    var db = load();
    var method = (config.method || 'get').toLowerCase();
    var path = String(config.url || '').split('?')[0].replace(/^\/?(api\/)?/, '').replace(/\/$/, '');
    var p = path.split('/');
    var body = {};
    if (typeof config.data === 'string') {
      try { body = JSON.parse(config.data); } catch (e) { body = Object.fromEntries(new URLSearchParams(config.data)); }
    } else if (config.data instanceof URLSearchParams) body = Object.fromEntries(config.data);
    var auth = config.headers && (config.headers.Authorization || (config.headers.get && config.headers.get('Authorization')));
    var uid = Number(String(auth || '').replace('Bearer local-', '')) || 0;
    var user = db.users.find(function (u) { return u.id === uid; });
    var publicUser = function (u) { return { id: u.id, email: u.email, full_name: u.full_name, role: 'user', is_active: true }; };
    function add(list, obj) { obj.id = ++db.seq; obj.created_at = obj.updated_at = now(); db[list].push(obj); return obj; }
    function done(data) {
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { fail(config, 507, 'Sem espaço para salvar no aparelho'); }
      return { data: JSON.parse(JSON.stringify(data)), status: 200, statusText: 'OK', headers: {}, config: config, request: {} };
    }
    var email = String(body.email || body.username || '').trim().toLowerCase();

    if (path === 'health') return done({ status: 'ok' });
    if (path === 'auth/register') {
      if (db.users.some(function (u) { return u.email === email; })) fail(config, 400, 'Este e-mail já está cadastrado');
      return done(publicUser(add('users', { email: email, password: hash(String(body.password)), full_name: body.full_name || '' })));
    }
    if (path === 'auth/login') {
      var f = db.users.find(function (u) { return u.email === email; });
      if (!f) fail(config, 400, 'Conta não encontrada. Toque em "Cadastre-se" primeiro.');
      if (f.password !== hash(String(body.password))) fail(config, 400, 'Senha incorreta');
      return done({ access_token: 'local-' + f.id, token_type: 'bearer' });
    }
    if (!user) fail(config, 401, 'Sessão expirada');
    if (path === 'auth/me') return done(publicUser(user));

    if (p[0] === 'auth' && p[1] === 'api-keys') {
      if (p[2]) { db.keys = db.keys.filter(function (k) { return !(k.id === +p[2] && k.user_id === uid); }); return done({}); }
      if (method === 'post') {
        var secret = 'nm_' + Array.from(crypto.getRandomValues(new Uint8Array(24)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        var k = add('keys', { user_id: uid, name: body.name, key_prefix: secret.slice(0, 8), is_active: true });
        return done(Object.assign({ key: secret }, k));
      }
      return done(db.keys.filter(function (k) { return k.user_id === uid; }));
    }

    var owned = function (id) {
      var pr = db.projects.find(function (x) { return x.id === +id && x.user_id === uid; });
      if (!pr) fail(config, 404, 'Projeto não encontrado');
      return pr;
    };
    var of = function (list, pid) { return db[list].filter(function (x) { return x.project_id === +pid; }); };
    var view = function (pr) { return Object.assign({}, pr, { agent_count: of('agents', pr.id).length, task_count: of('tasks', pr.id).length }); };
    var patch = function (list, id, pid) {
      var item = of(list, pid).find(function (x) { return x.id === +id; });
      if (!item) fail(config, 404, 'Não encontrado');
      return Object.assign(item, body, { updated_at: now() });
    };

    if (p[0] === 'projects') {
      if (!p[1]) {
        if (method === 'post') {
          var pr = add('projects', { user_id: uid, name: body.name, description: body.description || '', status: 'active', settings: {} });
          add('agents', { project_id: pr.id, name: 'Diretor', agent_type: 'director', description: 'Agente director', status: 'idle' });
          return done(view(pr));
        }
        return done(db.projects.filter(function (x) { return x.user_id === uid; }).map(view));
      }
      var proj = owned(p[1]);
      if (!p[2]) {
        if (method === 'patch') { Object.assign(proj, body, { updated_at: now() }); }
        if (method === 'delete') {
          db.projects = db.projects.filter(function (x) { return x !== proj; });
          ['agents', 'tasks', 'messages', 'files', 'builds'].forEach(function (l) { db[l] = db[l].filter(function (x) { return x.project_id !== proj.id; }); });
        }
        return done(view(proj));
      }
      var list = p[2];
      if (list === 'agents' || list === 'tasks') {
        if (p[3]) return done(patch(list, p[3], proj.id));
        if (method === 'post') return done(add(list, Object.assign({ status: list === 'agents' ? 'idle' : 'pending' }, body, { project_id: proj.id })));
        return done(of(list, proj.id));
      }
    }

    if (p[0] === 'chat') {
      if (path === 'chat/completion') {
        var pid = owned(body.project_id).id;
        var reply = await window.__chat(pid, body.agent_id, body.message);
        db = load(); // outras ações podem ter salvo enquanto a NVIDIA respondia
        add('messages', { project_id: pid, role: 'user', content: body.message, metadata: {}, agent_id: body.agent_id, error: reply.error });
        var m = add('messages', { project_id: pid, role: 'assistant', content: reply.content, metadata: {}, agent_id: body.agent_id, error: reply.error });
        var response = done({ message_id: m.id, content: reply.content });
        if (reply.tasks && reply.tasks.length) window.__plan(pid, reply.tasks, body.message);
        return response;
      }
      owned(p[1]);
      if (p[2] === 'history') return done(of('messages', p[1]).reverse());
      fail(config, 503, OFFLINE);
    }

    if (p[0] === 'files') {
      var fp = owned(p[1]).id;
      if (p[2] === 'tree') return done(of('files', fp));
      if (p[2] === 'builds') {
        if (method === 'post') return done(add('builds', Object.assign({}, body, { project_id: fp, status: 'pending', logs: 'Build não executado: não há servidor de build conectado.' })));
        return done(of('builds', fp).reverse());
      }
      if (!p[2] && method === 'post') return done(add('files', Object.assign({}, body, { project_id: fp })));
      if (p[2] === 'upload') fail(config, 503, 'Upload indisponível sem servidor');
      if (method === 'delete') { window.__dropPackage(+p[2]); db = load(); window.__dropBlob(+p[2]); db.files = db.files.filter(function (x) { return !(x.id === +p[2] && x.project_id === fp); }); return done({}); }
      if (method === 'patch') return done(patch('files', p[2], fp));
      var file = of('files', fp).find(function (x) { return x.id === +p[2]; });
      if (file) return done(file);
    }
    fail(config, 404, 'Função não disponível');
  };
})();
