import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { Mark, Empty, go, useUI } from './ui'
import { Dashboard } from './pages/Dashboard'
import { Projects, ProjectForm, useProjectActions } from './pages/Projects'
import { Meetings, MeetingEditor } from './pages/Meetings'
import { Tasks } from './pages/Tasks'
import { Docs } from './pages/Docs'
import { Backup } from './pages/Backup'
import { exportProject } from './export'
import { PROJECT_STATUS } from './types'

const TABS = { painel: 'Painel', reunioes: 'Reuniões', tarefas: 'Tarefas', docs: 'Documentação' }

export function App() {
  const [hash, setHash] = useState(location.hash.slice(1))
  const [menu, setMenu] = useState(false), [editing, setEditing] = useState(false)
  useEffect(() => { const f = () => { setHash(location.hash.slice(1)); setMenu(false); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const data = useLiveQuery(async () => ({
    projects: await db.projects.toArray(), tasks: await db.tasks.toArray(), docs: await db.docs.toArray(),
    activities: await db.activities.orderBy('at').reverse().limit(200).toArray(),
  }))
  const { run } = useUI()
  const actions = useProjectActions()
  if (!data) return <Empty>Carregando…</Empty>

  const [root, pid, tab = 'painel', sub] = hash.split('-')
  const project = root === 'p' ? data.projects.find(p => p.id === pid) : undefined
  const active = data.projects.filter(p => !p.archived)
  const ids = new Set(active.map(p => p.id))
  const byActive = <T extends { projectId: string }>(l: T[]) => l.filter(x => ids.has(x.projectId))
  const byProject = <T extends { projectId: string }>(l: T[]) => l.filter(x => x.projectId === pid)
  const title = project ? project.name : hash === 'projetos' ? 'Projetos' : hash === 'backup' ? 'Backup e dados' : 'Visão geral'
  const nav = (to: string, label: string, on: boolean) => <a href={'#' + to} aria-current={on ? 'page' : undefined} onClick={() => setMenu(false)}>{label}</a>

  return <div className="shell">
    <aside className={menu ? 'open' : ''}>
      <div className="brand"><Mark size={42} /><span>NexB<small>Inteligência para evoluir</small></span></div>
      <nav aria-label="Principal">
        {nav('painel', 'Visão geral', !project && hash !== 'projetos' && hash !== 'backup')}
        {nav('projetos', 'Projetos', hash === 'projetos')}
        {nav('backup', 'Backup e dados', hash === 'backup')}
        <h3>Seus projetos</h3>
        {active.map(p => <span key={p.id}>{nav(`p-${p.id}-painel`, p.name, p.id === pid)}</span>)}
      </nav>
      <small>Dados guardados somente neste navegador.</small>
    </aside>
    {menu && <div className="scrim" onClick={() => setMenu(false)} />}
    <main>
      <header className="top"><button className="menu" aria-label="Abrir menu" aria-expanded={menu} onClick={() => setMenu(true)}>☰</button><span className="logo-m"><Mark size={24} /></span><h1>{title}</h1></header>
      {project && <>
        <div className="toolbar">
          <span className="tag">{project.archived ? 'Arquivado' : PROJECT_STATUS[project.status]}</span><span className="muted">{project.client}</span><span className="spacer" />
          <button onClick={() => setEditing(true)}>Editar</button><button onClick={() => actions.archive(project)}>{project.archived ? 'Reativar' : 'Arquivar'}</button>
          <button onClick={() => run(() => exportProject('md', project))}>Exportar .md</button><button onClick={() => run(() => exportProject('pdf', project))}>Exportar PDF</button>
        </div>
        <nav className="tabs" aria-label="Seções do projeto">{Object.entries(TABS).map(([k, v]) => <a key={k} href={`#p-${pid}-${k}`} aria-current={tab === k ? 'page' : undefined}>{v}</a>)}</nav>
        {tab === 'painel' && <>
          {(project.objective || project.description) && <section className="card intro"><h2>Objetivo</h2><p className="body">{project.objective || 'Não informado'}</p><p className="body muted">{project.description}</p></section>}
          <Dashboard projects={[project]} tasks={byProject(data.tasks)} docs={byProject(data.docs)} activities={byProject(data.activities)} />
        </>}
        {tab === 'reunioes' && (sub ? <MeetingEditor id={sub} project={project} /> : <Meetings project={project} />)}
        {tab === 'tarefas' && <Tasks key={pid} project={project} tasks={byProject(data.tasks)} />}
        {tab === 'docs' && <Docs key={pid} project={project} docs={byProject(data.docs)} />}
        {editing && <ProjectForm project={project} onClose={() => setEditing(false)} />}
      </>}
      {!project && (hash === 'projetos' ? <Projects projects={data.projects} tasks={data.tasks} />
        : hash === 'backup' ? <Backup />
        : <><div className="toolbar"><span className="spacer" /><button className="primary" onClick={() => go('projetos')}>Gerenciar projetos</button></div>
          <Dashboard projects={active} tasks={byActive(data.tasks)} docs={byActive(data.docs)} activities={byActive(data.activities)} /></>)}
    </main>
  </div>
}
