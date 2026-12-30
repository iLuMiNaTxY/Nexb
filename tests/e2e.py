"""Critérios de aceitação em navegador real. Uso: npm run build && python3 tests/e2e.py"""
import pathlib, json
from playwright.sync_api import sync_playwright
url = (pathlib.Path(__file__).parent.parent / 'dist/index.html').resolve().as_uri()
out = pathlib.Path('/tmp/trilha-e2e'); out.mkdir(exist_ok=True)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(str(out/'profile'), executable_path='/usr/bin/google-chrome', accept_downloads=True, viewport={'width':1280,'height':850})
    pg = ctx.new_page(); errors=[]; pg.on('pageerror', lambda e: errors.append(str(e)))
    btn = lambda n: pg.get_by_role('button', name=n, exact=True)
    def save_dl(name):
        with pg.expect_download() as d: btn(name).click()
        path = out/d.value.suggested_filename; d.value.save_as(path); return path
    pg.goto(url); pg.get_by_text('Projetos ativos').wait_for(); pg.screenshot(path=out/'desk.png')
    pg.goto(url+'#projetos'); btn('+ Novo projeto').click()
    btn('Salvar projeto').click(); pg.get_by_role('alert').wait_for()                       # validação
    pg.get_by_label('Nome').fill('Projeto Teste'); btn('Salvar projeto').click()
    pg.get_by_role('heading', name='Projeto Teste', level=1).wait_for(); print('1-2 ok')
    base = pg.url.rsplit('-',1)[0]
    pg.goto(base+'-reunioes'); btn('+ Nova reunião').click()
    pg.locator('#q-crmAtual').fill('Sistema Fictício — “ação” ✓'); pg.wait_for_timeout(300)
    pg.reload(); assert 'Fictício' in pg.locator('#q-crmAtual').input_value()
    meeting_url = pg.url; pg.close(); pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.goto(meeting_url)
    pg.locator('#q-crmAtual').fill('Resposta editada'); pg.wait_for_timeout(300); pg.reload()
    assert pg.locator('#q-crmAtual').input_value()=='Resposta editada'; print('3-5 ok')
    md = save_dl('Baixar Markdown').read_text(); assert 'Resposta editada' in md and 'Informações pendentes' in md
    assert json.loads(save_dl('Baixar JSON').read_text())['secoes']
    assert save_dl('Baixar PDF').read_bytes()[:4]==b'%PDF'
    pg.screenshot(path=out/'meeting.png'); print('8 ok')
    pg.goto(base+'-tarefas'); btn('+ Nova tarefa').click(); pg.get_by_label('Título').fill('Tarefa A'); btn('Salvar tarefa').click()
    pg.get_by_label('Mover Tarefa A').select_option('concluida'); pg.wait_for_timeout(300); pg.reload()
    assert pg.get_by_label('Mover Tarefa A').input_value()=='concluida'
    btn('Tarefa A').click(); pg.get_by_text('movida para').wait_for(); btn('Cancelar').click(); print('6 ok')
    pg.goto(base+'-docs')
    for cat,t in [('decisao','Decisão X'),('funcional','Requisito Y')]:
        btn('+ Novo registro').click(); pg.get_by_role('dialog').locator('select').first.select_option(cat); pg.get_by_label('Título').fill(t); btn('Salvar registro').click(); pg.get_by_role('heading', name=t).wait_for()
    print('7 ok')
    pg.goto(url+'#backup'); bk = save_dl('Baixar backup')
    pg.goto(url+'#projetos'); card = pg.locator('article', has_text='Projeto Teste')
    card.get_by_role('button', name='Excluir').click(); btn('Excluir definitivamente').click(); card.wait_for(state='detached')
    pg.goto(url+'#backup'); pg.locator('input[type=file]').set_input_files(str(bk)); btn('Substituir tudo').click(); btn('Substituir').click()
    pg.get_by_text('Backup restaurado').wait_for(); pg.goto(meeting_url); assert pg.locator('#q-crmAtual').input_value()=='Resposta editada'
    bad = out/'ruim.json'; bad.write_text('{"app":"x"}'); pg.goto(url+'#backup'); pg.locator('input[type=file]').set_input_files(str(bad)); pg.get_by_text('Backup inválido').wait_for(); print('9 ok')
    for w,h in [(390,844),(820,1180)]:
        pg.set_viewport_size({'width':w,'height':h})
        for r in ['painel','projetos','backup']+[base.split('#')[1]+'-'+t for t in ['painel','reunioes','tarefas','docs']]+[meeting_url.split('#')[1]]:
            pg.goto(url+'#'+r); pg.wait_for_timeout(250)
            over = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); assert over<=0, (w,r,over)
        pg.goto(url+'#painel'); pg.wait_for_timeout(300); pg.screenshot(path=out/f'w{w}.png')
    print('10 ok; erros:', errors); ctx.close()
