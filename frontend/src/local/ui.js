/* Avisos e confirmações do próprio app, no lugar das janelas do sistema. */
(function () {
  var el = function (tag, style, text) { var n = document.createElement(tag); n.style.cssText = style || ''; if (text) n.textContent = text; return n; };
  window.alert = function (text) {
    var t = el('div', 'position:fixed;left:12px;right:12px;top:12px;z-index:200;padding:12px 16px;white-space:pre-wrap;overflow-wrap:anywhere', String(text));
    t.className = 'card'; t.setAttribute('role', 'status');
    t.style.background = document.documentElement.classList.contains('dark') ? '#232327' : '#fff';
    t.onclick = function () { t.remove(); };
    document.body.append(t);
    setTimeout(function () { t.remove(); }, 5000);
  };
  window.__confirm = function (text, action) {
    return new Promise(function (ok) {
      var wrap = el('div', 'position:fixed;inset:0;z-index:190;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:16px');
      var box = el('div', 'width:100%;max-width:28rem'); box.className = 'card'; box.setAttribute('role', 'dialog');
      box.style.background = document.documentElement.classList.contains('dark') ? '#19191c' : '#fff';
      var button = function (label, cls, value) {
        var b = el('button', 'margin-top:8px', label); b.type = 'button'; b.className = cls + ' w-full';
        b.onclick = function () { wrap.remove(); ok(value); };
        return b;
      };
      box.append(el('p', 'margin-bottom:8px', text), button(action || 'Confirmar', 'btn-danger', true), button('Voltar', 'btn-ghost', false));
      wrap.append(box); document.body.append(wrap);
    });
  };
})();
