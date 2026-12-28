// Escritório 3D leve: blocos desenhados em canvas 2D (sem bibliotecas)
(function () {
  var COLORS = { director: '#f59e0b', designer: '#ec4899', modeler: '#8b5cf6', programmer: '#3b82f6', organizer: '#10b981', sound: '#06b6d4', animator: '#f97316', tester: '#ef4444', supervisor: '#eab308' };
  var HAIR = ['#3b2314', '#111827', '#a16207', '#7c2d12', '#d4d4d8'];
  var BOARD = { x: -4.5, z: 2.1 };

  function desk(i) { return { x: -10.8 + (i % 8) * 1.9, z: 4 + Math.floor(i / 8) % 3 * 1.8 }; }
  function bed(i) { return { x: 5 + (i % 5) * 1.5, z: -7.8 + Math.floor(i / 5) % 3 * 2 }; }
  function seat(i) { return { x: 5.2 + (i % 4) * 1.8, z: 3.4 + Math.floor(i / 4) % 3 * 2.1 }; }
  function random(a, b) { return a + Math.random() * (b - a); }

  // caixa: centro, base, tamanho, cor e rotação em torno do eixo vertical
  function box(out, x, y, z, w, h, d, color, rot) { out.push([x, y, z, w, h, d, color, rot || 0]); }
  function wall(out, x1, z1, x2, z2) {
    var n = Math.ceil(Math.hypot(x2 - x1, z2 - z1));
    for (var i = 0; i < n; i++) box(out, x1 + (x2 - x1) * (i + 0.5) / n, 0, z1 + (z2 - z1) * (i + 0.5) / n, x1 === x2 ? 0.15 : Math.abs(x2 - x1) / n, 0.9, z1 === z2 ? 0.15 : Math.abs(z2 - z1) / n, '#94a3b8');
  }
  function furniture(team) {
    var out = [];
    wall(out, -12, -9, 12, -9); wall(out, -12, -9, -12, 9); wall(out, 12, -9, 12, 9); wall(out, -12, 9, 12, 9);
    // sala do diretor e dormitório, com porta virada para o corredor
    wall(out, -6, -9, -6, -2); wall(out, -12, -2, -9.6, -2); wall(out, -8, -2, -6, -2);
    wall(out, 4, -9, 4, -2); wall(out, 4, -2, 6.5, -2); wall(out, 8.1, -2, 12, -2);
    wall(out, 4, 2, 4, 4); wall(out, 4, 6, 4, 9);
    box(out, -9, 0, -6, 2.4, 0.75, 1, '#7c4a21'); box(out, -9, 0.75, -5.9, 0.9, 0.6, 0.1, '#0f172a'); box(out, -9, 0, -7.1, 0.6, 1.2, 0.5, '#1f2937');
    box(out, -11.4, 0, -8.4, 0.6, 1.1, 0.6, '#166534');
    var n = Math.min(24, Math.max(8, team));
    for (var i = 0; i < n; i++) {
      var p = desk(i);
      box(out, p.x, 0, p.z + 0.55, 1.3, 0.7, 0.6, '#a9744f'); box(out, p.x, 0.7, p.z + 0.7, 0.55, 0.4, 0.08, '#0f172a'); box(out, p.x, 0, p.z - 0.05, 0.45, 0.4, 0.4, '#334155');
    }
    for (var j = 0; j < Math.min(15, Math.max(5, team)); j++) {
      var b = bed(j);
      box(out, b.x, 0, b.z, 0.9, 0.35, 1.6, '#cbd5e1'); box(out, b.x, 0.35, b.z - 0.55, 0.7, 0.15, 0.35, '#ffffff'); box(out, b.x, 0.35, b.z + 0.25, 0.92, 0.08, 1, '#6366f1');
    }
    for (var k = 0; k < 6; k++) { var t = seat(k * 2); box(out, t.x + 0.9, 0, t.z + 0.6, 0.9, 0.6, 0.7, '#d6d3d1'); }
    box(out, 11.4, 0, 5.5, 0.7, 1.4, 2.4, '#e11d48');
    box(out, BOARD.x, 0.6, BOARD.z, 3.2, 1.3, 0.1, '#f8fafc'); box(out, BOARD.x - 1.5, 0, BOARD.z, 0.1, 0.6, 0.1, '#475569'); box(out, BOARD.x + 1.5, 0, BOARD.z, 0.1, 0.6, 0.1, '#475569');
    box(out, -1, 0, -7.8, 3, 0.45, 0.9, '#0ea5e9'); box(out, -1, 0.45, -8.2, 3, 0.5, 0.2, '#0284c7'); box(out, 2.6, 0, -8.3, 0.6, 1.1, 0.6, '#166534');
    return out;
  }

  function person(out, a, time) {
    var cos = Math.cos(a.face), sin = Math.sin(a.face), shirt = COLORS[a.agent_type] || '#64748b', skin = '#f1c27d';
    var part = function (lx, y, lz, w, h, d, c) { box(out, a.x + lx * cos + lz * sin, y, a.z - lx * sin + lz * cos, w, h, d, c, a.face); };
    if (a.pose === 'sleep') {
      part(0, 0.43, 0.15, 0.5, 0.22, 0.9, shirt); part(0, 0.43, -0.5, 0.36, 0.28, 0.36, skin); part(0, 0.43, 0.75, 0.4, 0.18, 0.35, '#1e293b');
      return;
    }
    var walk = a.pose === 'walk' ? Math.sin(time * 9) * 0.15 : 0, sit = a.pose === 'sit' || a.pose === 'type' || a.pose === 'draw' || a.pose === 'eat', low = sit ? -0.12 : 0;
    part(-0.12, 0, walk, 0.16, 0.45 + low, 0.18, '#1e293b'); part(0.12, 0, -walk, 0.16, 0.45 + low, 0.18, '#1e293b');
    part(0, 0.45 + low, 0, 0.46, 0.55, 0.28, shirt);
    part(0, 1.02 + low, 0, 0.38, 0.36, 0.36, skin); part(0, 1.38 + low, -0.02, 0.4, 0.1, 0.4, HAIR[a.id % HAIR.length]);
    var move = a.pose === 'type' ? Math.sin(time * 18) * 0.05 : a.pose === 'draw' || a.pose === 'board' || a.pose === 'eat' ? Math.sin(time * 6) * 0.1 : 0;
    var forward = a.pose === 'type' || a.pose === 'draw' || a.pose === 'eat', up = a.pose === 'board' || a.pose === 'angry';
    [-0.3, 0.3].forEach(function (x, n) {
      var m = n ? -move : move;
      if (forward) part(x, 0.7 + low + m, 0.22, 0.12, 0.12, 0.42, skin);
      else if (up && (n || a.pose === 'angry')) part(x, 0.9 + m, 0.15, 0.12, 0.45, 0.12, skin);
      else part(x, 0.52 + low, -m, 0.12, 0.45, 0.14, skin);
    });
    if (a.pose === 'draw') part(0, 0.62, 0.45, 0.42, 0.04, 0.3, '#ffffff');
    if (a.pose === 'eat') part(move, 0.68, 0.45, 0.22, 0.1, 0.22, '#f59e0b');
  }

  // Decide para onde cada um vai
  function plan(a, data, now) {
    var work = data.working[a.id], mode;
    if (a.agent_type === 'director') mode = 'boss';
    else if (a.complainUntil > now) mode = 'complain';
    else if (work) mode = 'work';
    else if (a.mode === 'boss' || a.mode === 'complain' || a.mode === 'work' || !a.mode || now > a.until) {
      var r = Math.random(); mode = r < 0.3 ? 'sleep' : r < 0.6 ? 'eat' : 'wander';
      a.until = now + random(15, 45) * 1000;
    } else return;
    if (mode === a.mode && mode !== 'wander') return;
    if (mode === 'wander' && a.mode === 'wander' && a.path.length) return;
    a.mode = mode;
    var to;
    if (mode === 'boss') to = { x: -9, z: -6.85, face: 0, pose: 'type' };
    else if (mode === 'complain') to = { x: -9 + random(-0.8, 0.8), z: -4.7, face: Math.PI, pose: 'angry' };
    else if (mode === 'sleep') { var b = bed(a.slot); to = { x: b.x, z: b.z, face: 0, pose: 'sleep' }; }
    else if (mode === 'eat') { var s = seat(a.slot); to = { x: s.x, z: s.z, face: 0, pose: 'eat' }; }
    else if (mode === 'wander') to = { x: random(-5, 3), z: random(-7, 1), face: random(0, 6.28), pose: 'stand' };
    else if (a.agent_type === 'organizer') to = { x: BOARD.x + (a.slot % 3 - 1) * 1.1, z: BOARD.z + 0.55, face: 0, pose: 'board' };
    else { var d = desk(a.slot); to = { x: d.x, z: d.z, face: 0, pose: a.agent_type === 'designer' ? 'draw' : 'type' }; }
    a.goal = to;
    // passa pelo corredor do meio para não atravessar paredes
    var door = function (p) { return p.z < -2 && p.x < -6 ? -8.8 : p.z < -2 && p.x > 4 ? 7.3 : p.x > 4 ? 3.4 : p.x; };
    var path = [], from = door(a), end = door(to);
    if (from !== a.x) path.push({ x: from, z: a.x > 4 && a.z > 2 ? 5 : a.z });
    if (a.x > 4 && a.z > 2) path.push({ x: 3.4, z: 5 });
    path.push({ x: from, z: 0 }, { x: end, z: 0 });
    if (to.x > 4 && to.z > 2) path.push({ x: 3.4, z: 5 }, { x: 4.6, z: 5 });
    else if (end !== to.x) path.push({ x: end, z: to.z });
    path.push(to);
    a.path = path;
  }

  function walk(a, dt) {
    var next = a.path[0];
    if (!next) { a.pose = a.goal.pose; a.face = a.goal.face; return; }
    var dx = next.x - a.x, dz = next.z - a.z, dist = Math.hypot(dx, dz), step = dt * 3;
    if (dist <= step) { a.x = next.x; a.z = next.z; a.path.shift(); return; }
    a.x += dx / dist * step; a.z += dz / dist * step; a.face = Math.atan2(dx, dz); a.pose = 'walk';
  }

  function activity(a, data) {
    if (a.agent_type === 'director') return 'Na sala dele, no computador';
    if (a.mode === 'complain') return 'Reclamando com o Diretor';
    if (a.path.length) return 'Andando pelo escritório';
    if (data.working[a.id]) return 'Trabalhando em "' + data.working[a.id] + '"';
    return { sleep: 'Dormindo no dormitório', eat: 'Comendo na cantina' }[a.mode] || 'Passeando pelo escritório';
  }
  var ICON = { sleep: '💤', eat: '🍔', type: '💻', draw: '✏️', board: '📋', angry: '😠' };

  window.__office = function (pid) {
    var wrap = document.createElement('div');
    wrap.id = 'office3d';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:95;background:#0b1220;touch-action:none';
    var canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:100%;display:block';
    var close = document.createElement('button');
    close.textContent = '✕ Fechar';
    close.className = 'btn-primary';
    close.style.cssText = 'position:absolute;top:calc(env(safe-area-inset-top) + 36px);right:12px';
    var info = document.createElement('div');
    info.style.cssText = 'position:absolute;left:12px;right:12px;bottom:24px;background:#0f172aee;color:#e2e8f0;border:1px solid #334155;border-radius:12px;padding:10px 14px;font-size:14px';
    info.textContent = 'Arraste para girar, use dois dedos para zoom e toque num agente.';
    wrap.append(canvas, close, info);
    document.body.append(wrap);

    var ctx = canvas.getContext('2d'), yaw = window.innerHeight > window.innerWidth ? -1.4 : -0.35, pitch = 0.95, dist = 25, target = { x: 0, z: 0 };
    var agents = {}, static_ = [], count = -1, data, seen = null, bubbles = [], selected = null, alive = true, last = performance.now(), refreshAt = 0;
    close.onclick = function () { alive = false; wrap.remove(); };

    var pointers = {}, moved = 0, pinch = 0;
    canvas.onpointerdown = function (e) { canvas.setPointerCapture(e.pointerId); pointers[e.pointerId] = { x: e.clientX, y: e.clientY }; moved = 0; pinch = 0; };
    canvas.onpointermove = function (e) {
      var p = pointers[e.pointerId]; if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      var all = Object.values(pointers);
      if (all.length > 1) {
        var d = Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y);
        if (pinch) dist = Math.max(7, Math.min(50, dist * pinch / d));
        pinch = d;
      } else { yaw += dx * 0.008; pitch = Math.max(0.25, Math.min(1.45, pitch + dy * 0.006)); }
    };
    canvas.onpointerup = canvas.onpointercancel = function (e) {
      delete pointers[e.pointerId]; pinch = 0;
      if (e.type !== 'pointerup' || moved > 10) return;
      var best = null, near = 45;
      Object.values(agents).forEach(function (a) { var d = a.screen ? Math.hypot(a.screen.x - e.clientX, a.screen.y + 20 - e.clientY) : 1e9; if (d < near) { near = d; best = a; } });
      selected = best;
      // aproxima do agente tocado
      target = best ? { x: best.x, z: best.z } : { x: 0, z: 0 };
      if (best) dist = Math.min(dist, 14); else info.textContent = 'Arraste para girar, use dois dedos para zoom e toque num agente.';
    };
    canvas.onwheel = function (e) { dist = Math.max(7, Math.min(50, dist * (e.deltaY > 0 ? 1.1 : 0.9))); };

    var view;
    function project(x, y, z) {
      var rx = (x - target.x) * view.cy - (z - target.z) * view.sy, rz = (x - target.x) * view.sy + (z - target.z) * view.cy;
      var depth = dist + rz * view.cp - y * view.sp, up = y * view.cp + rz * view.sp;
      return { x: view.w / 2 + rx * view.f / depth, y: view.h / 2 - up * view.f / depth, d: depth };
    }
    function shade(hex, k) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgb(' + ((n >> 16) * k | 0) + ',' + ((n >> 8 & 255) * k | 0) + ',' + ((n & 255) * k | 0) + ')';
    }
    function fill(points, color) {
      ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
      for (var i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 0.5; ctx.stroke();
    }
    function floor(x1, z1, x2, z2, color) { fill([project(x1, 0, z1), project(x2, 0, z1), project(x2, 0, z2), project(x1, 0, z2)], color); }
    function faces(list, out) {
      list.forEach(function (b) {
        var c = Math.cos(b[7]), s = Math.sin(b[7]);
        var p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { return [b[0] + k[0] * b[3] / 2 * c + k[1] * b[5] / 2 * s, b[2] - k[0] * b[3] / 2 * s + k[1] * b[5] / 2 * c]; });
        var low = p.map(function (q) { return project(q[0], b[1], q[1]); }), high = p.map(function (q) { return project(q[0], b[1] + b[4], q[1]); });
        var center = project(b[0], b[1] + b[4] / 2, b[2]);
        var add = function (pts, k) {
          // só as faces viradas para a câmera
          var area = 0; for (var i = 0; i < pts.length; i++) { var q = pts[(i + 1) % pts.length]; area += pts[i].x * q.y - q.x * pts[i].y; }
          if (area < 0) out.push({ pts: pts, color: shade(b[6], k), d: center.d * 10 + pts.reduce(function (t, v) { return t + v.d; }, 0) / pts.length });
        };
        add([high[0], high[1], high[2], high[3]], 1);
        for (var i = 0; i < 4; i++) { var j = (i + 1) % 4; add([low[i], low[j], high[j], high[i]], i % 2 ? 0.62 : 0.78); }
      });
    }
    function label(text, x, y, bg) {
      var w = ctx.measureText(text).width + 10;
      ctx.fillStyle = bg; ctx.fillRect(x - w / 2, y - 9, w, 17); ctx.fillStyle = '#fff'; ctx.fillText(text, x, y);
    }

    function load(now) {
      data = window.__officeData(pid);
      var ids = {}, slot = 0;
      data.agents.forEach(function (info_) {
        ids[info_.id] = 1;
        var mine = info_.agent_type === 'director' ? 0 : slot++;
        var a = agents[info_.id] || (agents[info_.id] = { id: info_.id, x: random(-5, 3), z: random(-1, 1), face: 0, pose: 'stand', path: [], goal: { pose: 'stand', face: 0 }, until: 0 });
        a.name = info_.name; a.agent_type = info_.agent_type; a.role = info_.role;
        if (a.slot !== mine) { a.slot = mine; a.mode = null; }
      });
      Object.keys(agents).forEach(function (id) { if (!ids[id]) delete agents[id]; });
      if (slot !== count) { count = slot; static_ = furniture(slot); }
      var newest = data.talk.length ? data.talk[data.talk.length - 1].id : 0;
      if (seen !== null) data.talk.forEach(function (m) {
        var a = agents[m.agent_id]; if (m.id <= seen || !a) return;
        bubbles.push({ a: a, text: m.content.replace(/^\W*DIRETOR:?\s*/i, '').slice(0, 60), until: now + 9000 });
        if (m.complaint) a.complainUntil = now + 16000;
      });
      seen = newest;
    }

    function frame(t) {
      if (!alive || !wrap.isConnected) return;
      requestAnimationFrame(frame);
      var dt = (t - last) / 1000;
      if (dt < 0.048) return; // 20 quadros por segundo bastam e gastam menos bateria
      last = t; dt = Math.min(dt, 0.1);
      var now = Date.now();
      if (now > refreshAt) { refreshAt = now + 1000; load(now); window.__officeChat(pid); }
      var ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      view = { w: w, h: h, f: Math.max(w, h * 0.55) * 1.05, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch) };

      floor(-12, -9, 12, 9, '#475569'); floor(-12, -9, -6, -2, '#78350f'); floor(4, -9, 12, -2, '#312e81'); floor(4, 2, 12, 9, '#9f7a4a'); floor(-12, 2.6, 4, 9, '#334155'); floor(-4, -8.8, 2, -5.5, '#0f766e');
      var solid = static_.slice();
      Object.values(agents).forEach(function (a) { plan(a, data, now); walk(a, dt); person(solid, a, t / 1000 + a.id); });
      var list = []; faces(solid, list);
      list.sort(function (x, y) { return y.d - x.d; });
      list.forEach(function (f) { fill(f.pts, f.color); });

      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      [['Diretor', -9, -8.6], ['Dormitório', 8, -8.6], ['Cantina', 8, 8.6], ['Mesas', -4.5, 8.8]].forEach(function (r) { var p = project(r[1], 1.6, r[2]); label(r[0], p.x, p.y, '#0f172acc'); });
      Object.values(agents).forEach(function (a) {
        var p = project(a.x, a.pose === 'sleep' ? 1 : 1.75, a.z); a.screen = p;
        var icon = a.path.length ? '' : ICON[a.pose] || '';
        if (dist < 19 || a === selected) label((icon ? icon + ' ' : '') + a.name, p.x, p.y, COLORS[a.agent_type] + 'cc');
        else if (icon) ctx.fillText(icon, p.x, p.y);
      });
      bubbles = bubbles.filter(function (b) { return b.until > now; });
      bubbles.slice(-4).forEach(function (b) { if (b.a.screen) label('💬 ' + b.text, Math.max(150, Math.min(w - 150, b.a.screen.x)), b.a.screen.y - 20, '#1d4ed8ee'); });
      if (selected && agents[selected.id]) {
        info.textContent = selected.name + ' · ' + selected.role + ' — ' + activity(selected, data);
      }
    }
    requestAnimationFrame(frame);
  };
})();
