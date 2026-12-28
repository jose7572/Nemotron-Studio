"""Abre o app compilado (dist/) e percorre o fluxo principal com a NVIDIA simulada."""
import io, json, mimetypes, pathlib, time, zipfile
from playwright.sync_api import sync_playwright

DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'}
state = {'reviews': 0, 'plan': None, 'updates': [], 'sent': [], 'down': False, 'bad': 0, 'posts': []}


def answer(body):
    text = json.dumps(body['messages'], ensure_ascii=False)
    last = json.dumps(body['messages'][-1], ensure_ascii=False)
    if 'Rodada ' in last and 'done' in last:
        state['reviews'] += 1
        if state['reviews'] == 1:
            return json.dumps({'done': False, 'reply': 'falta corrigir', 'tasks': [{'agent_id': state['prog'], 'title': 'Corrigir', 'description': 'x'}]})
        return json.dumps({'done': True, 'reply': 'pronto', 'tasks': []})
    if 'conversa da equipe' in text:
        return 'DIRETOR: não gostei'
    if 'Sua tarefa: Corrigir' in text:
        return 'Corrigi.\n<editar caminho="app.js"><buscar>um</buscar><trocar>dois</trocar></editar>'
    if 'Sua tarefa: Pacote' in text:
        return 'Editei.\n<editar caminho="m.mcaddon/bp.mcpack/functions/a.mcfunction"><buscar>ANTIGO</buscar><trocar>NOVO</trocar></editar>'
    if 'Sua tarefa: Codigo' in text:
        if 'Resultados da pesquisa' not in text:
            return 'PESQUISAR: javascript'
        return 'Fiz.\n<arquivo caminho="app.js">var SEGREDO = "um"</arquivo>'
    if 'Sua tarefa: Arte' in text:
        geo = json.dumps({'minecraft:geometry': [{'bones': [{'cubes': [{'origin': [0, 0, 0], 'size': [8, 12, 4]}]}]}]})
        return 'Feito.\n<textura caminho="arte.png">\na=#ff0000\naa\naa\n</textura>\n<arquivo caminho="boneco.geo.json">' + geo + '</arquivo>\n<mostrar caminho="boneco.geo.json"/>'
    if 'Sua tarefa: Som' in text:
        return 'Feito.\nSOM: {"nome":"pulo","notas":[{"f":300,"f2":600,"d":0.1}]}'
    if state['plan']:
        plan, state['plan'] = state['plan'], None
        return plan
    return 'Resumo simulado'


def route(r):
    url = r.request.url
    if 'api.telegram.org' in url or 'api.groq.com' in url:
        if r.request.method == 'OPTIONS':
            return r.fulfill(status=204, headers=CORS)
        if 'groq' in url:
            body = {'text': 'crie o arquivo pelo audio'}
        elif '/file/' in url:
            return r.fulfill(headers=CORS, content_type='audio/ogg', body=b'OggS')
        elif url.endswith('getUpdates'):
            time.sleep(0.2)
            body = {'ok': True, 'result': [state['updates'].pop(0)] if state['updates'] else []}
        elif url.endswith('getFile'):
            body = {'ok': True, 'result': {'file_path': 'voice/file_0.oga'}}
        else:
            state['sent'].append(r.request.post_data_json['text'])
            body = {'ok': True, 'result': {}}
        return r.fulfill(headers=CORS, content_type='application/json', body=json.dumps(body))
    if 'nvidia.com' in url or 'duckduckgo' in url or 'wikipedia' in url:
        if r.request.method == 'OPTIONS':
            return r.fulfill(status=204, headers=CORS)
        if 'integrate' in url and state['down'] and 'Sua tarefa: Travada' in r.request.post_data:
            return r.fulfill(status=503, headers=CORS, body='{}')
        elif 'integrate' in url and 'Sua tarefa: Reserva' in r.request.post_data and 'nemotron-3.5' in r.request.post_data_json['model']:
            return r.fulfill(status=503, headers=CORS, body='{}')
        elif 'integrate' in url and state['bad'] and 'Sua tarefa: Falha' in r.request.post_data:
            state['bad'] -= 1
            return r.fulfill(status=400, headers=CORS, body='{}')
        elif 'integrate' in url:
            state['posts'].append(json.loads(r.request.post_data).__str__())
            body = {'choices': [{'message': {'content': answer(r.request.post_data_json)}}]}
        else:
            body = {'query': {'search': [{'title': 't', 'snippet': 's'}]}}
        return r.fulfill(headers=CORS, content_type='application/json', body=json.dumps(body))
    if not url.startswith('https://localhost'):
        return r.abort()
    path = DIST / url[len('https://localhost/'):].split('?')[0]
    if not path.is_file():
        path = DIST / 'index.html'
    r.fulfill(body=path.read_bytes(), content_type=mimetypes.guess_type(str(path))[0] or 'text/html')


with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={'width': 390, 'height': 844}, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.route('**/*', route)
    db = lambda: page.evaluate("JSON.parse(localStorage['nemotron-local-db'])")
    step = lambda s: print('OK', s, flush=True)
    SHOTS = DIST.parent / 'shots'
    SHOTS.mkdir(exist_ok=True)

    def shot(name):
        page.wait_for_timeout(600)
        page.screenshot(path=str(SHOTS / (name + '.jpg')), type='jpeg', quality=55)

    page.goto('https://localhost/register')
    for i in range(page.locator('input').count()):
        field = page.locator('input').nth(i)
        field.fill('a@b.com' if field.get_attribute('type') == 'email' else 'Senha12345')
    page.locator('button[type=submit]').click()
    page.get_by_text('Meus Projetos').wait_for()
    page.get_by_text('Colar chave da NVIDIA').wait_for()
    page.evaluate("localStorage.setItem('nemotron-nvidia-key','nvapi-teste')")
    page.get_by_role('button', name='Novo Projeto').click()
    page.get_by_placeholder('Ex: Meu App Mobile').fill('Teste')
    page.get_by_role('button', name='Criar', exact=True).click()
    page.get_by_role('heading', name='Teste').click()
    shot('1-chat-vazio')
    step('cadastro e projeto')

    page.get_by_role('button', name='Equipe', exact=True).click()
    for n in ['1 Designer', '1 Programador', '1 Sound-Maker', '1 Testador', '2 Supervisor']:
        page.get_by_label(n, exact=True).click()
    assert page.get_by_label('3 Supervisor', exact=True).count() == 0
    page.get_by_text('Salvar equipe').click()
    page.wait_for_timeout(500)
    ids = {a['agent_type']: a['id'] for a in db()['agents']}
    state['prog'] = ids['programmer']
    shot('2-equipe')
    step('equipe')

    state['plan'] = json.dumps({'reply': 'Dividi', 'tasks': [{'agent_id': ids[k], 'title': t, 'description': 'x'} for k, t in [('programmer', 'Codigo'), ('designer', 'Arte'), ('sound', 'Som')]]})
    page.get_by_role('button', name='Chat', exact=True).click()
    box = page.get_by_placeholder('Peça ao Diretor...')
    box.fill('faça')
    page.keyboard.press('Enter')
    page.get_by_role('button', name='Automático').wait_for()
    page.evaluate("d=>{const x=JSON.parse(localStorage['nemotron-local-db']);x.projects[0].loop=true;localStorage['nemotron-local-db']=JSON.stringify(x)}", None)
    page.get_by_role('button', name='Automático').click()
    page.get_by_text('Baixar relatório').wait_for(timeout=60000)
    d = db()
    print([f['path'] for f in d['files']], 'reviews', state['reviews'])
    assert state['reviews'] == 2
    content = page.evaluate("""async id=>new Promise(ok=>{const o=indexedDB.open('nemotron-files',1);o.onsuccess=()=>{const r=o.result.transaction('blobs').objectStore('blobs').get(id);r.onsuccess=()=>r.result.text().then(ok)}})""", [f for f in d['files'] if f['path'] == 'app.js'][0]['id'])
    assert content == 'var SEGREDO = "dois"', content
    assert not any('SEGREDO' in m['content'] for m in d['messages'])
    assert any(f['path'] == 'pulo.wav' for f in d['files']) and any(f['path'].endswith('.png') for f in d['files'])
    assert any('Pesquisei' in m['content'] for m in d['messages'])
    assert not any('=== Arquivo: relatorio-' in p for p in state['posts'])
    assert len([m for m in d['messages'] if m['content'].startswith('📸 boneco.geo.json')]) == 1
    assert not any(f['path'].startswith('print-') for f in d['files'])
    assert d['tasks'] == []
    step('arquivos, imagem, som, pesquisa, modo contínuo e relatório')

    def mk(entries):
        b = io.BytesIO()
        with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
            for n, c in entries.items():
                z.writestr(n, c)
        return b.getvalue()
    addon = mk({'bp.mcpack': mk({'manifest.json': '{"modules":[{"type":"data"}]}', 'functions/a.mcfunction': 'say ANTIGO'}), 'rp.mcpack': mk({'manifest.json': '{"modules":[{"type":"resources"}]}', 'textures/t.png': bytes(range(256))})})
    page.get_by_role('button', name='Arquivos', exact=True).click()
    with page.expect_file_chooser() as chooser:
        page.get_by_text('Enviar arquivos').click()
    chooser.value.set_files([{'name': 'm.mcaddon', 'mimeType': 'application/octet-stream', 'buffer': addon}])
    page.get_by_role('button', name='m.mcaddon', exact=True).click()
    assert page.get_by_text('a.mcfunction').count() == 0
    page.get_by_role('button', name='BP · bp.mcpack', exact=True).click()
    page.get_by_role('button', name='RP · rp.mcpack', exact=True).wait_for()
    page.get_by_role('button', name='functions', exact=True).click()
    page.get_by_text('a.mcfunction').wait_for()
    state['plan'] = json.dumps({'reply': 'Dividi', 'tasks': [{'funcao': 'programmer', 'title': 'Pacote', 'description': 'x'}]})
    state['reviews'] = 1
    page.get_by_role('button', name='Chat', exact=True).click()
    box.fill('mude o addon')
    page.keyboard.press('Enter')
    page.get_by_role('button', name='Automático').click()
    page.get_by_text('Baixar m.mcaddon').wait_for(timeout=60000)
    with page.expect_download() as got:
        page.get_by_text('Baixar m.mcaddon').click()
    out = zipfile.ZipFile(got.value.path())
    assert out.testzip() is None and sorted(out.namelist()) == ['bp.mcpack', 'rp.mcpack'], out.namelist()
    inner = zipfile.ZipFile(io.BytesIO(out.read('bp.mcpack')))
    assert inner.read('functions/a.mcfunction') == b'say NOVO'
    assert zipfile.ZipFile(io.BytesIO(out.read('rp.mcpack'))).read('textures/t.png') == bytes(range(256))
    step('mcaddon aberto, editado e fechado')

    jar = mk({'META-INF/MANIFEST.MF': 'x', 'com/A.class': bytes(range(200)), 'assets/m/lang/en_us.json': '{}'})
    page.get_by_role('button', name='Arquivos', exact=True).click()
    with page.expect_file_chooser() as chooser:
        page.get_by_text('Enviar arquivos').click()
    chooser.value.set_files([{'name': 'mod.jar', 'mimeType': 'application/java-archive', 'buffer': jar}])
    page.get_by_role('button', name='mod.jar', exact=True).wait_for()
    assert not any(f['name'] == 'A.class' for f in db()['files'])
    pack = [f for f in db()['files'] if f['name'] == 'mod.jar'][0]['id']
    with page.expect_download() as got:
        page.evaluate('id => window.__download(id)', pack)
    out = zipfile.ZipFile(got.value.path())
    assert out.testzip() is None and out.read('com/A.class') == bytes(range(200)) and len(out.namelist()) == 3, out.namelist()
    step('pastas BP/RP e mod .jar')

    with page.expect_download() as got:
        page.get_by_text('Baixar tudo').click()
    out = zipfile.ZipFile(got.value.path())
    names = out.namelist()
    assert out.testzip() is None and 'mod.jar' in names and 'm.mcaddon' in names, names
    assert not any(n.startswith(('mod.jar/', 'm.mcaddon/', 'relatorio-')) for n in names), names
    shot('3-arquivos')
    step('baixar tudo em zip')

    # desfazer o último pedido (o do mcaddon)
    def mcfunction():
        f = [x for x in db()['files'] if x['path'].endswith('functions/a.mcfunction')][0]
        return page.evaluate("""async id=>new Promise(ok=>{const o=indexedDB.open('nemotron-files',1);o.onsuccess=()=>{const r=o.result.transaction('blobs').objectStore('blobs').get(id);r.onsuccess=()=>r.result.text().then(ok)}})""", f['id'])
    assert mcfunction() == 'say NOVO'
    page.get_by_role('button', name='Arquivos', exact=True).click()
    page.get_by_role('button', name='Desfazer', exact=True).click()
    page.get_by_role('dialog').get_by_role('button', name='Desfazer').click()
    page.wait_for_function("JSON.parse(localStorage['nemotron-local-db']).messages.some(m => m.content.includes('desfeitas'))")
    assert mcfunction() == 'say ANTIGO', mcfunction()
    assert any('Verificação automática' in m['content'] for m in db()['messages'])
    step('desfazer e verificação do addon')

    page.get_by_role('button', name='Chat', exact=True).click()
    with page.expect_download():
        page.get_by_text('Baixar relatório').first.click()
    page.get_by_role('button', name='Debate').click()
    page.get_by_text('DIRETOR: não gostei').first.wait_for(timeout=15000)
    page.get_by_role('button', name='3D', exact=True).click()
    page.wait_for_timeout(1500)
    page.mouse.move(200, 300); page.mouse.down(); page.mouse.move(300, 340); page.mouse.up()
    page.get_by_role('button', name='✕ Fechar').click()
    assert page.locator('#office3d').count() == 0
    page.get_by_role('button', name='Tarefas', exact=True).click()
    page.get_by_role('switch').click()
    assert not db()['projects'][0]['loop']
    assert not errors, errors
    step('download, debate e interruptor')

    state['down'] = True
    state['plan'] = json.dumps({'reply': 'Dividi', 'tasks': [{'funcao': 'programmer', 'title': 'Travada', 'description': 'x'}]})
    page.get_by_role('button', name='Chat', exact=True).click()
    box.fill('tarefa que trava')
    page.keyboard.press('Enter')
    page.get_by_role('button', name='Automático').click()
    page.get_by_role('button', name='Cancelar tarefa').click()
    page.get_by_role('button', name='Cancelar tarefa').wait_for(state='detached')
    page.get_by_role('button', name='Tarefas', exact=True).click()
    shot('4-tarefas')
    page.get_by_role('button', name='Chat', exact=True).click()
    shot('5-chat')
    page.get_by_role('button', name='Voltar aos projetos').click()
    shot('6-projetos')
    page.get_by_role('heading', name='Teste').click()
    task = [x for x in db()['tasks'] if x['title'] == 'Travada'][0]
    assert task['status'] == 'pending' and not task['auto'], task
    state['down'] = False
    step('cancelar tarefa')

    state['bad'] = 1
    state['plan'] = json.dumps({'reply': 'Dividi', 'tasks': [{'funcao': 'programmer', 'title': 'Falha', 'description': 'x'}]})
    box = page.get_by_placeholder('Peça ao Diretor...')
    box.fill('tarefa que falha')
    page.keyboard.press('Enter')
    page.get_by_role('button', name='Automático').click()
    page.get_by_role('button', name='Tentar de novo').click()
    page.wait_for_function("!JSON.parse(localStorage['nemotron-local-db']).tasks.some(t => t.title === 'Falha')")
    step('tentar de novo')
    page.wait_for_timeout(8000)  # o resumo do lote anterior não pode consumir o próximo plano

    state['plan'] = json.dumps({'reply': 'Dividi', 'tasks': [{'funcao': 'programmer', 'title': 'Reserva', 'description': 'x'}]})
    box.fill('tarefa que usa o reserva')
    page.keyboard.press('Enter')
    page.get_by_role('button', name='Automático').click()
    page.wait_for_function("!JSON.parse(localStorage['nemotron-local-db']).tasks.some(t => t.title === 'Reserva')", timeout=60000)
    assert any('Sua tarefa: Reserva' in x and 'nemotron-3.5-lightning' in x for x in state['posts'])
    step('modelo reserva')

    page.get_by_role('button', name='Tarefas', exact=True).click()
    page.get_by_role('button', name='Atividade', exact=True).click()
    page.get_by_role('button', name='Programador 1: Pacote').click()
    page.get_by_text('Pedido enviado à NVIDIA').first.wait_for()
    page.get_by_text('+ say NOVO').wait_for()
    shot('8-atividade')
    page.get_by_role('button', name='Fechar').click()
    page.get_by_role('button', name='Chat', exact=True).click()
    step('ver atividade')

    page.evaluate("history.pushState({}, '', '/settings'); dispatchEvent(new PopStateEvent('popstate'))")
    page.get_by_text('Fazer backup').wait_for()
    shot('7-ajustes')
    page.wait_for_function("!document.querySelector('#progresso')?.children.length")
    page.wait_for_timeout(3000)
    before = db()
    with page.expect_download() as got:
        page.get_by_text('Fazer backup').click()
    saved = got.value.path()
    assert 'nvapi' not in zipfile.ZipFile(saved).read('backup.json').decode()
    page.evaluate("()=>{const d=JSON.parse(localStorage['nemotron-local-db']);d.projects=[];d.files=[];localStorage['nemotron-local-db']=JSON.stringify(d)}")
    with page.expect_file_chooser() as chooser:
        page.get_by_text('Restaurar backup').click()
    chooser.value.set_files(str(saved))
    with page.expect_navigation():
        page.get_by_role('dialog').get_by_role('button', name='Restaurar').click()
    after = db()
    assert [p['name'] for p in after['projects']] == ['Teste'] and len(after['files']) == len(before['files'])
    page.get_by_text('Fazer backup').wait_for()
    step('backup e restauração')

    page.get_by_role('button', name='Conectar ao Telegram').click()
    page.get_by_placeholder('Token do @BotFather').fill('123:abc')
    page.get_by_placeholder('Chave da Groq (para áudio)').fill('gsk_teste')
    page.get_by_role('button', name='Salvar e ligar').click()
    code = page.evaluate("JSON.parse(localStorage['nemotron-telegram']).code")

    page.get_by_text('/start ' + code).wait_for()

    def message(n, chat, **kw):
        return {'update_id': n, 'message': {'chat': {'id': chat, 'type': 'private'}, **kw}}

    def wait_sent(start):
        for _ in range(300):
            if any(s.startswith(start) for s in state['sent']):
                return
            page.wait_for_timeout(200)
        raise AssertionError(state['sent'])
    state['plan'] = json.dumps({'reply': 'Dividi', 'tasks': [{'funcao': 'programmer', 'title': 'Codigo', 'description': 'x'}]})
    state['updates'] = [message(1, 999, text='/start 000000'), message(2, 7, text='/start ' + code), message(3, 999, text='intruso'), message(4, 7, voice={'file_id': 'v', 'file_size': 4})]
    wait_sent('📋 Teste')
    assert any(s == '🎙️ Entendi: crie o arquivo pelo audio' for s in state['sent']), state['sent']
    assert not any(m['content'] == 'intruso' for m in db()['messages'])
    assert not errors, errors
    step('telegram: pareamento, áudio, tarefas e resumo')
