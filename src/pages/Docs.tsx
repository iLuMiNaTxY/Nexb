import { useState } from 'react'
import { db, save, remove, uid } from '../db'
import { DOC_TYPES, type Doc, type DocType, type Project } from '../types'
import { Empty, Field, Modal, Options, fmtTime, useDraft, useUI } from '../ui'

function DocForm({ doc, type, project, onClose }: { doc?: Doc; type: DocType; project: Project; onClose: () => void }) {
  const { run } = useUI()
  const [f, set, clear] = useDraft<Doc>('doc-' + (doc?.id ?? project.id), doc ?? { id: '', projectId: project.id, type, title: '', body: '', status: 'aberto', createdAt: 0, updatedAt: 0 })
  const [error, setError] = useState('')
  const close = () => { clear(); onClose() }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!f.title.trim()) return setError('Informe o título.')
    const item = { ...f, title: f.title.trim(), id: f.id || uid(), createdAt: f.createdAt || Date.now() }
    if (await run(() => save(db.docs, item, `${DOC_TYPES[item.type]}: “${item.title}” ${doc ? 'atualizado' : 'registrado'}`), 'Registro salvo')) close()
  }
  return <Modal title={doc ? 'Editar registro' : 'Novo registro'} onClose={close}>
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Categoria"><select value={f.type} onChange={e => set({ type: e.target.value as DocType })}><Options map={DOC_TYPES} /></select></Field>
      <Field label="Situação"><select value={f.status} onChange={e => set({ status: e.target.value as Doc['status'] })}><Options map={{ aberto: 'Aberto', resolvido: 'Resolvido' }} /></select></Field>
      <Field label="Título" error={error} wide><input value={f.title} onChange={e => set({ title: e.target.value })} autoFocus /></Field>
      <Field label="Detalhes" wide><textarea rows={8} value={f.body} onChange={e => set({ body: e.target.value })} /></Field>
      <div className="actions wide"><button type="button" onClick={close}>Cancelar</button><button className="primary">Salvar registro</button></div>
    </form>
  </Modal>
}

export function Docs({ project, docs }: { project: Project; docs: Doc[] }) {
  const { run, confirm } = useUI()
  const [form, setForm] = useState<Doc | 'new' | null>(null)
  const [type, setType] = useState<DocType | ''>(''), [query, setQuery] = useState('')
  const list = docs.filter(d => (!type || d.type === type) && (d.title + d.body).toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.updatedAt - a.updatedAt)
  async function del(d: Doc) {
    if (await confirm({ title: 'Excluir registro?', body: d.title, action: 'Excluir', danger: true })) run(() => remove(db.docs, d.id, project.id, `Registro “${d.title}” excluído`), 'Registro excluído')
  }
  return <>
    <div className="toolbar">
      <input type="search" placeholder="Buscar na documentação" aria-label="Buscar documentação" value={query} onChange={e => setQuery(e.target.value)} />
      <button className="primary" onClick={() => setForm('new')}>+ Novo registro</button>
    </div>
    <div className="chips" role="group" aria-label="Categorias">
      <button aria-pressed={!type} onClick={() => setType('')}>Tudo <b>{docs.length}</b></button>
      {(Object.keys(DOC_TYPES) as DocType[]).map(k => <button key={k} aria-pressed={type === k} onClick={() => setType(k)}>{DOC_TYPES[k]} <b>{docs.filter(d => d.type === k).length}</b></button>)}
    </div>
    {!list.length && <Empty>Nenhum registro aqui.</Empty>}
    <div className="grid">{list.map(d => <article className="card" key={d.id}>
      <span className="tag">{DOC_TYPES[d.type]}{d.status === 'resolvido' ? ' · Resolvido' : ''}</span><h2>{d.title}</h2><p className="body">{d.body}</p><small>Atualizado em {fmtTime(d.updatedAt)}</small>
      <div className="actions start"><button onClick={() => setForm(d)}>Editar</button><button className="ghost" onClick={() => del(d)}>Excluir</button></div>
    </article>)}</div>
    {form && <DocForm doc={form === 'new' ? undefined : form} type={type || 'funcional'} project={project} onClose={() => setForm(null)} />}
  </>
}
