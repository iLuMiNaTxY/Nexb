import Dexie, { type Table } from 'dexie'
import type { Activity, Doc, Meeting, Project, Task } from './types'

class DB extends Dexie {
  projects!: Table<Project, string>; meetings!: Table<Meeting, string>; tasks!: Table<Task, string>
  docs!: Table<Doc, string>; activities!: Table<Activity, string>; meta!: Table<{ key: string; value: unknown }, string>
  constructor() {
    super('trilha')
    this.version(1).stores({ projects: 'id', meetings: 'id, projectId', tasks: 'id, projectId', docs: 'id, projectId', activities: 'id, projectId, taskId, at', meta: 'key' })
  }
}
export const db = new DB()
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('')

export const log = (projectId: string, text: string, taskId?: string) =>
  db.activities.add({ id: uid(), projectId, taskId, text, at: Date.now() })

type Entity = Project | Meeting | Task | Doc
/** Grava o registro e o histórico na mesma transação. */
export async function save<T extends Entity>(table: Table<T, string>, item: T, message: string) {
  await db.transaction('rw', table, db.activities, async () => {
    await table.put({ ...item, updatedAt: Date.now() })
    const projectId = 'projectId' in item ? (item as Task).projectId : item.id
    await log(projectId, message, table === (db.tasks as unknown) ? item.id : undefined)
  })
}
export async function remove(table: Table<any, string>, id: string, projectId: string, message: string) {
  await db.transaction('rw', table, db.activities, async () => { await table.delete(id); await log(projectId, message) })
}
export async function deleteProject(id: string) {
  await db.transaction('rw', [db.projects, db.meetings, db.tasks, db.docs, db.activities], async () => {
    await Promise.all([db.meetings, db.tasks, db.docs, db.activities].map(t => (t as Table).where('projectId').equals(id).delete()))
    await db.projects.delete(id)
  })
}
