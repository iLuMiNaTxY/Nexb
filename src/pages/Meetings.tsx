import { useEffect, useRef, useState } from 'react'
import { save, remove, uid, log, putMeeting, useData } from '../db'
import { TEMPLATES, sectionsOf, meetingProgress, emptyAnswer, isAnswered, type Question } from '../schema'
import type { Answer, Meeting, Project } from '../types'
import { Empty, Field, Options, Progress, fmtDate, go, today, useUI } from '../ui'
import { exportMeeting, meetingMarkdown } from '../export'

export function Meetings({ project }: { project: Project }) {
  const { run, confirm } = useUI()
  const list = useData().meetings.filter(m => m.projectId === project.id)
  const [template, setTemplate] = useState<Meeting['template']>('crm'), [query, setQuery] = useState('')
  async function create() {
    const now = Date.now(), a = (value: string) => ({ ...emptyAnswer, value })
    const m: Meeting = { id: uid(), projectId: project.id, title: template === 'crm' ? 'Diagnóstico inicial' : 'Nova reunião', date: today(), template, answers: { dataReuniao: a(today()), ...(project.client ? { clinica: a(project.client) } : {}) }, custom: [], notes: '', createdAt: now, updatedAt: now }
    if (await run(() => save('meetings', m, `Reunião “${m.title}” criada`))) go(`p-${project.id}-reunioes-${m.id}`)
  }
  async function del(m: Meeting) {
    if (await confirm({ title: 'Excluir reunião?', body: `As respostas de “${m.title}” serão apagadas.`, action: 'Excluir', danger: true })) run(() => remove('meetings', m.id, project.id, `Reunião “${m.title}” excluída`), 'Reunião excluída')
  }
  const shown = (list ?? []).filter(m => (m.title + m.notes + Object.values(m.answers).map(a => a.value + a.note).join(' ')).toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date))
  return <>
    <div className="toolbar">
      <input type="search" placeholder="Buscar nas respostas" aria-label="Buscar reuniões" value={query} onChange={e => setQuery(e.target.value)} />
      <select aria-label="Modelo da reunião" value={template} onChange={e => setTemplate(e.target.value as Meeting['template'])}>{Object.entries(TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.name}</option>)}</select>
      <button className="primary" onClick={create}>+ Nova reunião</button>
    </div>
    {list && !shown.length && <Empty>Nenhuma reunião encontrada.</Empty>}
    <div className="grid">{shown.map(m => { const p = meetingProgress(m); return <article className="card" key={m.id}>
      <h2>{m.title}</h2><small>{fmtDate(m.date)} · {TEMPLATES[m.template].name}</small><Progress pct={p.pct} label="Preenchimento" /><small>{p.done} de {p.total} respondidas</small>
      <div className="actions start"><button className="primary" onClick={() => go(`p-${project.id}-reunioes-${m.id}`)}>Abrir e editar</button><button className="ghost" onClick={() => del(m)}>Excluir</button></div>
    </article> })}</div>
  </>
}

export function MeetingEditor({ id, project }: { id: string; project: Project }) {
  const stored = useData().meetings.find(m => m.id === id)
  if (!stored) return <Empty>Reunião não encontrada.</Empty>
  return <Editor key={stored.id} initial={stored} project={project} />
}

function Editor({ initial, project }: { initial: Meeting; project: Project }) {
  const { run, toast } = useUI()
  const [m, setM] = useState(initial)
  const ref = useRef(initial), logged = useRef(false)
  const [state, setState] = useState<'salvo' | 'salvando' | 'erro'>('salvo')
  const [filter, setFilter] = useState<'todas' | 'pendentes'>('todas'), [extra, setExtra] = useState('')
  // Autosave na nuvem com pequena espera para agrupar teclas: não há botão “salvar”.
  const timer = useRef(0)
  const flush = () => {
    const next = ref.current
    putMeeting(next).then(() => {
      if (ref.current === next) setState('salvo')
      if (!logged.current) { logged.current = true; return log(project.id, `Reunião “${next.title}” editada`) }
    }).catch(e => { setState('erro'); toast((e as Error).message || 'Falha ao salvar na nuvem. Copie o texto e verifique a conexão.', true) })
  }
  useEffect(() => () => { clearTimeout(timer.current) }, [])
  function change(patch: Partial<Meeting>) {
    const next = { ...ref.current, ...patch, updatedAt: Date.now() }
    ref.current = next; setM(next); setState('salvando')
    clearTimeout(timer.current); timer.current = window.setTimeout(flush, 700)
  }
  const answer = (qid: string, patch: Partial<Answer>) => change({ answers: { ...ref.current.answers, [qid]: { ...emptyAnswer, ...ref.current.answers[qid], ...patch } } })
  const sections = sectionsOf(m), prog = meetingProgress(m)
  const input = (q: Question, a: Answer) => {
    const props = { id: 'q-' + q.id, value: a.value, onChange: (e: { target: { value: string } }) => answer(q.id, { value: e.target.value }) }
    if (q.kind === 'yesno') return <select {...props}><option value="">Selecione</option>{['Sim', 'Não', 'Parcialmente'].map(v => <option key={v}>{v}</option>)}</select>
    if (q.kind === 'date') return <input type="date" {...props} />
    if (q.kind === 'text') return <input {...props} />
    return <textarea {...props} />
  }
  return <>
    <div className="toolbar">
      <button onClick={() => go(`p-${project.id}-reunioes`)}>← Reuniões</button>
      <span className={'tag ' + (state === 'erro' ? 'late' : '')} role="status">{state === 'salvo' ? 'Salvo na nuvem' : state === 'salvando' ? 'Salvando na nuvem…' : 'Erro ao salvar'}</span>
      <span className="spacer" />
      {(['md', 'json', 'pdf'] as const).map(f => <button key={f} onClick={() => run(() => exportMeeting(f, ref.current, project))}>Baixar {f === 'md' ? 'Markdown' : f.toUpperCase()}</button>)}
      <button onClick={() => run(() => navigator.clipboard.writeText(meetingMarkdown(ref.current, project)), 'Markdown copiado. Cole na IA.')}>Copiar para IA</button>
    </div>
    <section className="card form">
      <Field label="Título da reunião"><input value={m.title} onChange={e => change({ title: e.target.value })} /></Field>
      <Field label="Data"><input type="date" value={m.date} onChange={e => change({ date: e.target.value })} /></Field>
      <div className="wide"><Progress pct={prog.pct} label="Preenchimento" /><small>{prog.done} de {prog.total} respondidas · não use dados reais de pacientes</small></div>
      <Field label="Mostrar"><select value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><Options map={{ todas: 'Todas as perguntas', pendentes: 'Somente pendentes' }} /></select></Field>
    </section>
    <nav className="chips" aria-label="Seções">{sections.map(s => <button key={s.id} onClick={() => document.getElementById('s-' + s.id)?.scrollIntoView({ behavior: 'smooth' })}>{s.title} <b>{s.questions.filter(q => isAnswered(m.answers[q.id])).length}/{s.questions.length}</b></button>)}</nav>
    {sections.map(s => {
      const qs = s.questions.filter(q => filter === 'todas' || !isAnswered(m.answers[q.id]) || document.activeElement?.id === 'q-' + q.id)
      return <section className="card section" id={'s-' + s.id} key={s.id}><h2>{s.title}</h2>
        {!qs.length && <Empty>Seção completa.</Empty>}
        {qs.map(q => { const a = m.answers[q.id] ?? emptyAnswer; return <div className="question" key={q.id}>
          <label htmlFor={'q-' + q.id}>{q.label}</label>{input(q, a)}
          <div className="qfoot">
            <label className="check"><input type="checkbox" checked={a.undefined} onChange={e => answer(q.id, { undefined: e.target.checked })} />Ainda não definido</label>
            {s.id === 'extras' && <button className="ghost" onClick={() => change({ custom: m.custom.filter(c => c.id !== q.id) })}>Remover pergunta</button>}
          </div>
          <details open={!!a.note || undefined}><summary>Observações</summary><textarea aria-label={'Observações: ' + q.label} value={a.note} onChange={e => answer(q.id, { note: e.target.value })} /></details>
        </div> })}
      </section>
    })}
    <section className="card section"><h2>Extras</h2>
      <form className="toolbar" onSubmit={e => { e.preventDefault(); if (!extra.trim()) return; change({ custom: [...m.custom, { id: uid(), label: extra.trim() }] }); setExtra('') }}>
        <input value={extra} onChange={e => setExtra(e.target.value)} placeholder="Nova pergunta personalizada" aria-label="Nova pergunta" /><button>Adicionar pergunta</button></form>
      <Field label="Anotações gerais"><textarea rows={6} value={m.notes} onChange={e => change({ notes: e.target.value })} /></Field>
    </section>
  </>
}
