import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { downloadBackup, parseBackup, restoreBackup, createBackup, type Backup as B } from '../export'
import { fmtTime, useUI } from '../ui'

export function Backup() {
  const { run, confirm } = useUI()
  const last = useLiveQuery(() => db.meta.get('lastBackup'))
  const [file, setFile] = useState<B | null>(null), [pasted, setPasted] = useState('')
  const load = (raw: () => Promise<string> | string) => run(async () => setFile(parseBackup(await raw())))
  async function restore(mode: 'merge' | 'replace') {
    if (mode === 'replace' && !await confirm({ title: 'Substituir todos os dados?', body: 'Tudo o que está neste aparelho será trocado pelo conteúdo do backup.', action: 'Substituir', danger: true })) return
    if (await run(() => restoreBackup(file!, mode), 'Backup restaurado')) setFile(null)
  }
  return <div className="grid">
    <section className="card"><h2>Fazer backup</h2>
      <p>Um arquivo com projetos, reuniões, tarefas, documentos e histórico. Guarde fora deste aparelho.</p>
      <small>{last ? `Último backup baixado: ${fmtTime(last.value as number)}` : 'Você ainda não baixou um backup.'}</small>
      <div className="actions start"><button className="primary" onClick={() => run(downloadBackup)}>Baixar backup</button>
        <button onClick={() => run(async () => navigator.clipboard.writeText(JSON.stringify(await createBackup())), 'Backup copiado')}>Copiar como texto</button></div>
    </section>
    <section className="card"><h2>Restaurar</h2>
      <label className="field"><span>Arquivo de backup (.json)</span><input type="file" accept=".json,application/json" onChange={e => { const f = e.target.files?.[0]; if (f) load(() => f.text()); e.target.value = '' }} /></label>
      <details><summary>Colar o texto do backup</summary><textarea aria-label="Texto do backup" value={pasted} onChange={e => setPasted(e.target.value)} /><button onClick={() => load(() => pasted)}>Ler texto</button></details>
      {file && <div className="preview"><strong>Backup de {new Date(file.exportedAt).toLocaleString('pt-BR')}</strong>
        <small>{file.projects.length} projetos · {file.meetings.length} reuniões · {file.tasks.length} tarefas · {file.docs.length} registros</small>
        <div className="actions start"><button className="primary" onClick={() => restore('merge')}>Mesclar</button><button className="danger" onClick={() => restore('replace')}>Substituir tudo</button></div></div>}
    </section>
  </div>
}
