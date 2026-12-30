import type { Activity, Doc, Project, Task } from '../types'
import { DOC_TYPES, PROJECT_STATUS, TASK_STATUS, PRIORITY } from '../types'
import { Donut, Empty, Progress, fmtDate, fmtTime, today, go } from '../ui'

export const progressOf = (tasks: Task[]) => tasks.length ? Math.round(tasks.filter(t => t.status === 'concluida').length / tasks.length * 100) : 0

export function Dashboard({ projects, tasks, docs, activities }: { projects: Project[]; tasks: Task[]; docs: Doc[]; activities: Activity[] }) {
  const count = (s: Task['status']) => tasks.filter(t => t.status === s).length
  const upcoming = tasks.filter(t => t.status !== 'concluida' && t.due).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6)
  const latest = [...docs].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5)
  const name = (id: string) => projects.find(p => p.id === id)?.name ?? ''
  return <>
    <div className="stats">
      <div className="stat hero"><span>Projetos ativos</span><b>{projects.length}</b></div>
      {(['pendente', 'andamento', 'concluida'] as const).map(s => <div className="stat" key={s}><span>Tarefas: {TASK_STATUS[s].toLowerCase()}</span><b>{count(s)}</b></div>)}
    </div>
    <div className="grid">
      <section className="card"><h2>Tarefas por status</h2>
        <Donut parts={[{ label: 'Pendentes', value: count('pendente'), color: '#c9c3ae' }, { label: 'Em andamento', value: count('andamento'), color: '#0c3529' }, { label: 'Concluídas', value: count('concluida'), color: '#3ddc84' }]} /></section>
      <section className="card"><h2>Progresso dos projetos</h2>
        {!projects.length && <Empty>Nenhum projeto ativo.</Empty>}
        {projects.map(p => { const pct = progressOf(tasks.filter(t => t.projectId === p.id)); return <button className="row col" key={p.id} onClick={() => go(`p-${p.id}-painel`)}>
          <span className="between"><strong>{p.name}</strong><span>{pct}%</span></span><Progress pct={pct} label={p.name} /><small>{PROJECT_STATUS[p.status]} · entrega {fmtDate(p.due)}</small></button> })}
      </section>
      <section className="card"><h2>Próximas atividades</h2>
        {!upcoming.length && <Empty>Nada com prazo definido.</Empty>}
        {upcoming.map(t => <button className="row" key={t.id} onClick={() => go(`p-${t.projectId}-tarefas`)}><span><strong>{t.title}</strong><small>{name(t.projectId)} · {PRIORITY[t.priority]}</small></span><span className={t.due < today() ? 'tag late' : 'tag'}>{t.due < today() ? 'Atrasada ' : ''}{fmtDate(t.due)}</span></button>)}
      </section>
      <section className="card"><h2>Últimas anotações e decisões</h2>
        {!latest.length && <Empty>Nenhum registro ainda.</Empty>}
        {latest.map(d => <button className="row" key={d.id} onClick={() => go(`p-${d.projectId}-docs`)}><span><strong>{d.title}</strong><small>{DOC_TYPES[d.type]} · {name(d.projectId)}</small></span></button>)}
      </section>
      <section className="card span"><h2>Histórico de atividades</h2>
        {!activities.length && <Empty>Sem atividades.</Empty>}
        <ul className="timeline">{activities.slice(0, 10).map(a => <li key={a.id}><time>{fmtTime(a.at)}</time>{a.text}</li>)}</ul>
      </section>
    </div>
  </>
}
