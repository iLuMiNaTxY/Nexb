import { useState } from 'react'
import { z } from 'zod'
import { db, save, uid, deleteProject } from '../db'
import { PROJECT_STATUS, type Project, type Task } from '../types'
import { Empty, Field, Modal, Options, Progress, fmtDate, go, today, useDraft, useUI } from '../ui'
import { progressOf } from './Dashboard'

const schema = z.object({ name: z.string().trim().min(2, 'Informe um nome com ao menos 2 letras.'), start: z.string(), due: z.string() })
  .refine(p => !p.start || !p.due || p.due >= p.start, { path: ['due'], message: 'A entrega não pode ser antes do início.' })

export function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { run } = useUI()
  const [f, set, clear] = useDraft<Project>('projeto-' + (project?.id ?? 'novo'), project ?? { id: '', name: '', client: '', description: '', objective: '', status: 'planejamento', start: today(), due: '', archived: false, createdAt: 0, updatedAt: 0 })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const close = () => { clear(); onClose() }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const r = schema.safeParse(f)
    if (!r.success) return setErrors(Object.fromEntries(r.error.issues.map(i => [i.path[0], i.message])))
    const item = { ...f, name: f.name.trim(), id: f.id || uid(), createdAt: f.createdAt || Date.now() }
    const changed = project ? (['name', 'client', 'description', 'objective', 'status', 'start', 'due'] as const).filter(k => project[k] !== item[k]) : []
    const labels = { name: 'nome', client: 'cliente', description: 'descrição', objective: 'objetivo', status: 'status', start: 'início', due: 'entrega' }
    if (await run(() => save(db.projects, item, project ? `Projeto “${item.name}” editado${changed.length ? ': ' + changed.map(k => labels[k]).join(', ') : ''}` : `Projeto “${item.name}” criado`), 'Projeto salvo')) { close(); if (!project) go(`p-${item.id}-painel`) }
  }
  return <Modal title={project ? 'Editar projeto' : 'Novo projeto'} onClose={close}>
    <form onSubmit={submit} className="form" noValidate>
      <Field label="Nome" error={errors.name} wide><input value={f.name} onChange={e => set({ name: e.target.value })} autoFocus /></Field>
      <Field label="Cliente"><input value={f.client} onChange={e => set({ client: e.target.value })} /></Field>
      <Field label="Status"><select value={f.status} onChange={e => set({ status: e.target.value as Project['status'] })}><Options map={PROJECT_STATUS} /></select></Field>
      <Field label="Data de início"><input type="date" value={f.start} onChange={e => set({ start: e.target.value })} /></Field>
      <Field label="Previsão de entrega" error={errors.due}><input type="date" value={f.due} onChange={e => set({ due: e.target.value })} /></Field>
      <Field label="Objetivo" wide><textarea value={f.objective} onChange={e => set({ objective: e.target.value })} /></Field>
      <Field label="Descrição" wide><textarea value={f.description} onChange={e => set({ description: e.target.value })} /></Field>
      <div className="actions wide"><button type="button" onClick={close}>Cancelar</button><button className="primary">Salvar projeto</button></div>
    </form>
  </Modal>
}

export function useProjectActions() {
  const { run, confirm } = useUI()
  return {
    archive: (p: Project) => run(() => save(db.projects, { ...p, archived: !p.archived }, p.archived ? `Projeto “${p.name}” reativado` : `Projeto “${p.name}” arquivado`), p.archived ? 'Projeto reativado' : 'Projeto arquivado'),
    async destroy(p: Project) {
      if (!await confirm({ title: 'Excluir projeto?', body: `“${p.name}”, suas reuniões, tarefas e documentos serão apagados. Faça um backup antes se tiver dúvida.`, action: 'Excluir definitivamente', danger: true })) return
      if (await run(() => deleteProject(p.id), 'Projeto excluído')) go('projetos')
    },
  }
}

export function Projects({ projects, tasks }: { projects: Project[]; tasks: Task[] }) {
  const [form, setForm] = useState<Project | 'new' | null>(null)
  const [query, setQuery] = useState(''), [status, setStatus] = useState(''), [archived, setArchived] = useState(false)
  const actions = useProjectActions()
  const list = projects.filter(p => p.archived === archived && (!status || p.status === status) && (p.name + p.client).toLowerCase().includes(query.toLowerCase()))
  return <>
    <div className="toolbar">
      <input type="search" placeholder="Buscar projeto ou cliente" aria-label="Buscar projetos" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Filtrar por status" value={status} onChange={e => setStatus(e.target.value)}><option value="">Todos os status</option><Options map={PROJECT_STATUS} /></select>
      <label className="check"><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} />Arquivados</label>
      <button className="primary" onClick={() => setForm('new')}>+ Novo projeto</button>
    </div>
    {!list.length && <Empty>Nenhum projeto encontrado.</Empty>}
    <div className="grid">{list.map(p => { const pct = progressOf(tasks.filter(t => t.projectId === p.id)); return <article className="card arch" key={p.id}>
      <span className="tag">{PROJECT_STATUS[p.status]}</span><h2>{p.name}</h2><small>{p.client || 'Cliente não informado'} · entrega {fmtDate(p.due)}</small>
      <Progress pct={pct} label={p.name} /><small>{pct}% das tarefas concluídas</small>
      <div className="actions start"><button className="primary" onClick={() => go(`p-${p.id}-painel`)}>Abrir</button><button onClick={() => setForm(p)}>Editar</button><button onClick={() => actions.archive(p)}>{p.archived ? 'Reativar' : 'Arquivar'}</button><button className="ghost" onClick={() => actions.destroy(p)}>Excluir</button></div>
    </article> })}</div>
    {form && <ProjectForm project={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
  </>
}
