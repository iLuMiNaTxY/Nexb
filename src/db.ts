import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { readLocalData, type LocalData } from './local'
import type { Activity, Doc, Meeting, Project, Task } from './types'

/**
 * Camada de dados na nuvem (Supabase/PostgreSQL com RLS por usuário).
 * As telas leem de um cache em memória; toda escrita vai primeiro ao servidor
 * e só depois atualiza a tela. Se o servidor recusar, o erro sobe para o
 * usuário — nunca fingimos que salvou.
 */

export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('')

export type TableName = 'projects' | 'meetings' | 'tasks' | 'docs'
type Entity = Project | Meeting | Task | Doc

export interface Data {
  projects: Project[]; meetings: Meeting[]; tasks: Task[]; docs: Doc[]; activities: Activity[]
  meta: Record<string, unknown>
  /** Dados antigos deste aparelho aguardando decisão de importação. */
  pendingImport: { projects: number; tasks: number; meetings: number; docs: number } | null
}

let state: Data = { projects: [], meetings: [], tasks: [], docs: [], activities: [], meta: {}, pendingImport: null }
let userId = ''
let localData: LocalData | null = null
const listeners = new Set<() => void>()
const emit = (patch: Partial<Data>) => { state = { ...state, ...patch }; listeners.forEach(f => f()) }

export function useData(): Data {
  return useSyncExternalStore(
    f => { listeners.add(f); return () => { listeners.delete(f) } },
    () => state,
  )
}
export const getData = () => state

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`${context}: ${error?.message || 'erro desconhecido do servidor'}. Verifique a conexão e tente de novo.`)
}
async function check<T>(context: string, p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) fail(context, error)
  return data
}

/* ---------- mapeamento camelCase <-> snake_case ---------- */
const toRow = (table: TableName | 'activities', item: any): any => {
  const base = { id: item.id, owner_id: userId }
  switch (table) {
    case 'projects': return { ...base, name: item.name, client: item.client, description: item.description, objective: item.objective, status: item.status, start_date: item.start, due_date: item.due, archived: item.archived, created_at: item.createdAt, updated_at: item.updatedAt }
    case 'meetings': return { ...base, project_id: item.projectId, title: item.title, date: item.date, template: item.template, answers: item.answers, custom: item.custom, notes: item.notes, created_at: item.createdAt, updated_at: item.updatedAt }
    case 'tasks': return { ...base, project_id: item.projectId, title: item.title, description: item.description, priority: item.priority, assignee: item.assignee, due_date: item.due, status: item.status, created_at: item.createdAt, updated_at: item.updatedAt }
    case 'docs': return { ...base, project_id: item.projectId, type: item.type, title: item.title, body: item.body, status: item.status, created_at: item.createdAt, updated_at: item.updatedAt }
    case 'activities': return { ...base, project_id: item.projectId, task_id: item.taskId ?? null, text: item.text, at: item.at }
  }
}
const fromRow = (table: TableName | 'activities', r: any): any => {
  switch (table) {
    case 'projects': return { id: r.id, name: r.name, client: r.client, description: r.description, objective: r.objective, status: r.status, start: r.start_date, due: r.due_date, archived: r.archived, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) }
    case 'meetings': return { id: r.id, projectId: r.project_id, title: r.title, date: r.date, template: r.template, answers: r.answers ?? {}, custom: r.custom ?? [], notes: r.notes, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) }
    case 'tasks': return { id: r.id, projectId: r.project_id, title: r.title, description: r.description, priority: r.priority, assignee: r.assignee, due: r.due_date, status: r.status, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) }
    case 'docs': return { id: r.id, projectId: r.project_id, type: r.type, title: r.title, body: r.body, status: r.status, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) }
    case 'activities': return { id: r.id, projectId: r.project_id, taskId: r.task_id ?? undefined, text: r.text, at: Number(r.at) }
  }
}

async function fetchAll() {
  const [projects, meetings, tasks, docs, activities, meta] = await Promise.all([
    check('Não foi possível carregar os projetos', supabase.from('projects').select('*')),
    check('Não foi possível carregar as reuniões', supabase.from('meetings').select('*')),
    check('Não foi possível carregar as tarefas', supabase.from('tasks').select('*')),
    check('Não foi possível carregar os documentos', supabase.from('docs').select('*')),
    check('Não foi possível carregar o histórico', supabase.from('activities').select('*').order('at', { ascending: false }).limit(500)),
    check('Não foi possível carregar as preferências', supabase.from('user_meta').select('key,value')),
  ]) as [any[], any[], any[], any[], any[], any[]]
  emit({
    projects: projects.map(r => fromRow('projects', r)),
    meetings: meetings.map(r => fromRow('meetings', r)),
    tasks: tasks.map(r => fromRow('tasks', r)),
    docs: docs.map(r => fromRow('docs', r)),
    activities: activities.map(r => fromRow('activities', r)),
    meta: Object.fromEntries(meta.map(m => [m.key, m.value])),
  })
}

/** Chamado após o login: carrega a nuvem, detecta dados locais antigos e semeia a demonstração só em conta nova e vazia. */
export async function initData(uid_: string) {
  userId = uid_
  await fetchAll()
  localData = await readLocalData()
  const decided = localStorage.getItem(`nexb-import-decided:${userId}`)
  if (localData && !decided) {
    emit({ pendingImport: { projects: localData.projects.length, tasks: localData.tasks.length, meetings: localData.meetings.length, docs: localData.docs.length } })
    return
  }
  if (!state.projects.length && !localData && !state.meta.seeded) {
    const { seedDemo } = await import('./seed')
    await seedDemo()
    await fetchAll()
  }
}

export function clearData() {
  userId = ''; localData = null
  emit({ projects: [], meetings: [], tasks: [], docs: [], activities: [], meta: {}, pendingImport: null })
}

/** Importa os dados antigos deste aparelho sem duplicar (upsert por id). Os dados locais não são apagados. */
export async function importLocalData() {
  if (!localData) return
  await bulkUpsert(localData)
  localStorage.setItem(`nexb-import-decided:${userId}`, 'imported')
  emit({ pendingImport: null })
  await fetchAll()
}
export function dismissImport() {
  localStorage.setItem(`nexb-import-decided:${userId}`, 'dismissed')
  emit({ pendingImport: null })
}

export async function bulkUpsert(data: LocalData) {
  const up = async (table: TableName | 'activities', rows: any[]) => {
    if (!rows.length) return
    await check(`Não foi possível importar ${table}`, supabase.from(table).upsert(rows.map(r => toRow(table, r))))
  }
  // Ordem respeita as chaves estrangeiras: projetos antes dos filhos.
  await up('projects', data.projects)
  await up('meetings', data.meetings)
  await up('tasks', data.tasks)
  await up('docs', data.docs)
  await up('activities', data.activities)
}

export async function log(projectId: string, text: string, taskId?: string) {
  const activity: Activity = { id: uid(), projectId, taskId, text, at: Date.now() }
  await check('Não foi possível registrar no histórico', supabase.from('activities').insert(toRow('activities', activity)))
  emit({ activities: [activity, ...state.activities] })
}

/** Grava o registro na nuvem e registra no histórico. */
export async function save<T extends Entity>(table: TableName, item: T, message: string) {
  const saved = { ...item, updatedAt: Date.now() }
  await check('Não foi possível salvar na nuvem', supabase.from(table).upsert(toRow(table, saved)))
  const list = state[table] as Entity[]
  emit({ [table]: list.some(x => x.id === saved.id) ? list.map(x => x.id === saved.id ? saved : x) : [...list, saved] } as Partial<Data>)
  const projectId = 'projectId' in saved ? (saved as Task).projectId : saved.id
  await log(projectId, message, table === 'tasks' ? saved.id : undefined)
}

/** Autosave silencioso (editor de reunião), sem histórico a cada tecla. */
export async function putMeeting(item: Meeting) {
  await check('Não foi possível salvar a reunião na nuvem', supabase.from('meetings').upsert(toRow('meetings', item)))
  emit({ meetings: state.meetings.map(m => m.id === item.id ? item : m) })
}

export async function remove(table: TableName, id: string, projectId: string, message: string) {
  await check('Não foi possível excluir na nuvem', supabase.from(table).delete().eq('id', id))
  emit({ [table]: (state[table] as Entity[]).filter(x => x.id !== id) } as Partial<Data>)
  await log(projectId, message)
}

export async function deleteProject(id: string) {
  await check('Não foi possível excluir o histórico do projeto', supabase.from('activities').delete().eq('project_id', id))
  // Reuniões, tarefas e documentos caem junto pela chave estrangeira (on delete cascade).
  await check('Não foi possível excluir o projeto na nuvem', supabase.from('projects').delete().eq('id', id))
  emit({
    projects: state.projects.filter(p => p.id !== id),
    meetings: state.meetings.filter(m => m.projectId !== id),
    tasks: state.tasks.filter(t => t.projectId !== id),
    docs: state.docs.filter(d => d.projectId !== id),
    activities: state.activities.filter(a => a.projectId !== id),
  })
}

export async function setMeta(key: string, value: unknown) {
  await check('Não foi possível salvar a preferência', supabase.from('user_meta').upsert({ owner_id: userId, key, value }))
  emit({ meta: { ...state.meta, [key]: value } })
}

/** Apaga todos os dados do usuário na nuvem (restauração de backup no modo substituir). */
export async function wipeAll() {
  for (const table of ['activities', 'docs', 'tasks', 'meetings', 'projects'] as const) {
    await check('Não foi possível limpar os dados atuais', supabase.from(table).delete().eq('owner_id', userId))
  }
}
export const refresh = fetchAll
