import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, save, remove, uid } from '../db'
import { PRIORITY, TASK_STATUS, type Project, type Task, type TaskStatus } from '../types'
import { Empty, Field, Modal, Options, fmtDate, fmtTime, today, useDraft, useUI } from '../ui'

function TaskForm({ task, project, onClose }: { task?: Task; project: Project; onClose: () => void }) {
  const { run, confirm } = useUI()
  const [f, set, clear] = useDraft<Task>('tarefa-' + (task?.id ?? project.id), task ?? { id: '', projectId: project.id, title: '', description: '', priority: 'media', assignee: '', due: '', status: 'pendente', createdAt: 0, updatedAt: 0 })
  const [error, setError] = useState('')
  const history = useLiveQuery(() => task ? db.activities.where('taskId').equals(task.id).toArray() : [], [task?.id]) ?? []
  const close = () => { clear(); onClose() }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!f.title.trim()) return setError('Informe o título.')
    const item = { ...f, title: f.title.trim(), id: f.id || uid(), createdAt: f.createdAt || Date.now() }
    if (await run(() => save(db.tasks, item, `Tarefa “${item.title}” ${task ? 'atualizada' : 'criada'} (${TASK_STATUS[item.status]})`), 'Tarefa salva')) close()
  }
  async function del() {
    if (!await confirm({ title: 'Excluir tarefa?', body: f.title, action: 'Excluir', danger: true })) return
    if (await run(() => remove(db.tasks, task!.id, project.id, `Tarefa “${task!.title}” excluída`), 'Tarefa excluída')) close()
  }
  return <Modal title={task ? 'Editar tarefa' : 'Nova tarefa'} onClose={close}>
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Título" error={error} wide><input value={f.title} onChange={e => set({ title: e.target.value })} autoFocus /></Field>
      <Field label="Status"><select value={f.status} onChange={e => set({ status: e.target.value as TaskStatus })}><Options map={TASK_STATUS} /></select></Field>
      <Field label="Prioridade"><select value={f.priority} onChange={e => set({ priority: e.target.value as Task['priority'] })}><Options map={PRIORITY} /></select></Field>
      <Field label="Responsável"><input value={f.assignee} onChange={e => set({ assignee: e.target.value })} /></Field>
      <Field label="Prazo"><input type="date" value={f.due} onChange={e => set({ due: e.target.value })} /></Field>
      <Field label="Descrição" wide><textarea value={f.description} onChange={e => set({ description: e.target.value })} /></Field>
      <div className="actions wide">{task && <button type="button" className="ghost" onClick={del}>Excluir</button>}<span className="spacer" /><button type="button" onClick={close}>Cancelar</button><button className="primary">Salvar tarefa</button></div>
    </form>
    {history.length > 0 && <><h3>Histórico</h3><ul className="timeline">{history.sort((a, b) => b.at - a.at).map(h => <li key={h.id}><time>{fmtTime(h.at)}</time>{h.text}</li>)}</ul></>}
  </Modal>
}

export function Tasks({ project, tasks }: { project: Project; tasks: Task[] }) {
  const { run } = useUI()
  const [form, setForm] = useState<Task | 'new' | null>(null)
  const [query, setQuery] = useState(''), [priority, setPriority] = useState(''), [who, setWho] = useState('')
  const people = [...new Set(tasks.map(t => t.assignee).filter(Boolean))]
  const list = tasks.filter(t => (!priority || t.priority === priority) && (!who || t.assignee === who) && (t.title + t.description).toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  const move = (id: string, status: TaskStatus) => { const t = tasks.find(x => x.id === id); if (t && t.status !== status) run(() => save(db.tasks, { ...t, status }, `Tarefa “${t.title}” movida para ${TASK_STATUS[status]}`)) }
  return <>
    <div className="toolbar">
      <input type="search" placeholder="Buscar tarefa" aria-label="Buscar tarefas" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Filtrar prioridade" value={priority} onChange={e => setPriority(e.target.value)}><option value="">Toda prioridade</option><Options map={PRIORITY} /></select>
      <select aria-label="Filtrar responsável" value={who} onChange={e => setWho(e.target.value)}><option value="">Todos os responsáveis</option>{people.map(p => <option key={p}>{p}</option>)}</select>
      <button className="primary" onClick={() => setForm('new')}>+ Nova tarefa</button>
    </div>
    <div className="kanban">{(Object.keys(TASK_STATUS) as TaskStatus[]).map(s => <section key={s} className="column" aria-label={TASK_STATUS[s]} onDragOver={e => e.preventDefault()} onDrop={e => move(e.dataTransfer.getData('text'), s)}>
      <h2>{TASK_STATUS[s]} <span>{list.filter(t => t.status === s).length}</span></h2>
      {!list.some(t => t.status === s) && <Empty>Vazio</Empty>}
      {list.filter(t => t.status === s).map(t => <article key={t.id} className="task" draggable onDragStart={e => e.dataTransfer.setData('text', t.id)}>
        <button className="title" onClick={() => setForm(t)}>{t.title}</button>
        <div className="meta"><span className={'prio ' + t.priority}>{PRIORITY[t.priority]}</span><span className={t.due && t.due < today() && s !== 'concluida' ? 'late' : ''}>{t.due ? fmtDate(t.due) : 'Sem prazo'}</span><span>{t.assignee || 'Sem responsável'}</span></div>
        <select aria-label={'Mover ' + t.title} value={t.status} onChange={e => move(t.id, e.target.value as TaskStatus)}><Options map={TASK_STATUS} /></select>
      </article>)}
    </section>)}</div>
    {form && <TaskForm task={form === 'new' ? undefined : form} project={project} onClose={() => setForm(null)} />}
  </>
}
