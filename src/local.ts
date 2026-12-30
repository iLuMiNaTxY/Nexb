import Dexie, { type Table } from 'dexie'
import type { Activity, Doc, Meeting, Project, Task } from './types'

/** Banco local antigo (pré-nuvem). Somente leitura, para oferecer a importação. Nunca apagamos daqui. */
class LegacyDB extends Dexie {
  projects!: Table<Project, string>; meetings!: Table<Meeting, string>; tasks!: Table<Task, string>
  docs!: Table<Doc, string>; activities!: Table<Activity, string>; meta!: Table<{ key: string; value: unknown }, string>
  constructor() {
    super('trilha')
    this.version(1).stores({ projects: 'id', meetings: 'id, projectId', tasks: 'id, projectId', docs: 'id, projectId', activities: 'id, projectId, taskId, at', meta: 'key' })
  }
}

export interface LocalData { projects: Project[]; meetings: Meeting[]; tasks: Task[]; docs: Doc[]; activities: Activity[] }

export async function readLocalData(): Promise<LocalData | null> {
  try {
    // Não cria um banco vazio em aparelho que nunca usou a versão local.
    if (indexedDB.databases) {
      const dbs = await indexedDB.databases()
      if (!dbs.some(d => d.name === 'trilha')) return null
    }
    const db = new LegacyDB()
    const [projects, meetings, tasks, docs, activities] = await Promise.all([
      db.projects.toArray(), db.meetings.toArray(), db.tasks.toArray(), db.docs.toArray(), db.activities.toArray(),
    ])
    db.close()
    if (!projects.length && !meetings.length && !tasks.length && !docs.length) return null
    return { projects, meetings, tasks, docs, activities }
  } catch {
    return null
  }
}
