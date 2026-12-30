import { jsPDF } from 'jspdf'
import { z } from 'zod'
import { db } from './db'
import { sectionsOf, meetingProgress, emptyAnswer, isAnswered } from './schema'
import { DOC_TYPES, PRIORITY, PROJECT_STATUS, TASK_STATUS, type Meeting, type Project } from './types'
import { fmtDate } from './ui'

export async function download(filename: string, data: Blob): Promise<void> {
  const host = (window as any).claude
  if (host?.use) {
    const downloads = await host.use('downloads')
    if (downloads) { await downloads.save({ filename, data }); return }
  }
  const url = URL.createObjectURL(data)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'arquivo'
const text = (s: string, type: string) => new Blob([s], { type: type + ';charset=utf-8' })

export function meetingMarkdown(m: Meeting, p: Project) {
  const pr = meetingProgress(m), pending: string[] = []
  let out = `# ${m.title}\n\n- **Projeto:** ${p.name}\n- **Cliente:** ${p.client || 'Não informado'}\n- **Data:** ${fmtDate(m.date)}\n- **Preenchimento:** ${pr.done} de ${pr.total} perguntas\n`
  for (const s of sectionsOf(m)) {
    out += `\n## ${s.title}\n`
    for (const q of s.questions) {
      const a = m.answers[q.id] ?? emptyAnswer
      const value = a.undefined ? `_Ainda não definido_${a.value ? ` (rascunho: ${a.value})` : ''}` : a.value.trim() ? (q.kind === 'date' ? fmtDate(a.value) : a.value) : '_Sem resposta_'
      if (!isAnswered(a)) pending.push(`${s.title}: ${q.label}`)
      out += `\n### ${q.label}\n\n${value}\n`
      if (a.note.trim()) out += `\n> **Observação:** ${a.note.replace(/\n/g, '\n> ')}\n`
    }
  }
  if (m.notes.trim()) out += `\n## Anotações gerais\n\n${m.notes}\n`
  out += `\n## Informações pendentes (${pending.length})\n\n${pending.map(x => `- [ ] ${x}`).join('\n') || 'Nenhuma.'}\n`
  return out
}
export const meetingJson = (m: Meeting, p: Project) => JSON.stringify({
  projeto: { nome: p.name, cliente: p.client, objetivo: p.objective },
  reuniao: { titulo: m.title, data: m.date, anotacoes: m.notes },
  secoes: sectionsOf(m).map(s => ({ titulo: s.title, perguntas: s.questions.map(q => { const a = m.answers[q.id] ?? emptyAnswer; return { pergunta: q.label, resposta: a.value, observacao: a.note, naoDefinido: a.undefined, pendente: !isAnswered(a) } }) })),
}, null, 2)

export async function projectMarkdown(p: Project) {
  const [meetings, tasks, docs] = await Promise.all([db.meetings, db.tasks, db.docs].map(t => (t as any).where('projectId').equals(p.id).toArray())) as [Meeting[], any[], any[]]
  let out = `# ${p.name}\n\n- **Cliente:** ${p.client || 'Não informado'}\n- **Status:** ${PROJECT_STATUS[p.status]}\n- **Início:** ${fmtDate(p.start)}\n- **Previsão de entrega:** ${fmtDate(p.due)}\n\n## Objetivo\n\n${p.objective || '_Não informado_'}\n\n## Descrição\n\n${p.description || '_Não informada_'}\n\n## Tarefas\n\n`
  out += tasks.map(t => `- [${t.status === 'concluida' ? 'x' : ' '}] ${t.title} (${TASK_STATUS[t.status as keyof typeof TASK_STATUS]}, prioridade ${PRIORITY[t.priority as keyof typeof PRIORITY]}, responsável: ${t.assignee || 'não definido'}, prazo: ${fmtDate(t.due)})${t.description ? `\n  ${t.description.replace(/\n/g, '\n  ')}` : ''}`).join('\n') || 'Nenhuma.'
  for (const [type, label] of Object.entries(DOC_TYPES)) {
    const items = docs.filter(d => d.type === type)
    if (items.length) out += `\n\n## ${label}\n\n` + items.map(d => `### ${d.title} (${d.status})\n\n${d.body}`).join('\n\n')
  }
  for (const m of meetings) out += '\n\n---\n\n' + meetingMarkdown(m, p)
  return out + '\n'
}

export function markdownToPdf(md: string): Blob {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' }), M = 18, W = 210 - M * 2
  let y = M
  // As fontes padrão do PDF cobrem apenas Latin-1.
  const clean = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[•●]/g, '-').replace(/[^\n\x20-\xFF]/g, '?').replace(/\*\*/g, '')
  const write = (raw: string, size: number, bold = false, gap = 1.5, color = '#14211c') => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(color)
    for (const line of pdf.splitTextToSize(clean(raw), W) as string[]) {
      if (y > 297 - M) { pdf.addPage(); y = M }
      pdf.text(line, M, y); y += size * 0.45
    }
    y += gap
  }
  for (const l of md.split('\n')) {
    if (l.startsWith('# ')) write(l.slice(2), 18, true, 4, '#0c3529')
    else if (l.startsWith('## ')) { y += 3; write(l.slice(3), 13.5, true, 2.5, '#0c3529') }
    else if (l.startsWith('### ')) write(l.slice(4), 10.5, true, 0.5)
    else if (l === '---') y += 6
    else if (l.startsWith('> ')) write(l.slice(2), 9.5, false, 1, '#55655f')
    else if (l.trim()) write(l.replace(/^_(.*)_$/, '$1'), 10.5)
  }
  return pdf.output('blob')
}

export async function exportMeeting(format: 'md' | 'json' | 'pdf', m: Meeting, p: Project) {
  const name = `${slug(m.title)}-${m.date || 'sem-data'}.${format}`
  if (format === 'md') await download(name, text(meetingMarkdown(m, p), 'text/markdown'))
  if (format === 'json') await download(name, text(meetingJson(m, p), 'application/json'))
  if (format === 'pdf') await download(name, markdownToPdf(meetingMarkdown(m, p)))
}
export const exportProject = async (format: 'md' | 'pdf', p: Project) => {
  const md = await projectMarkdown(p)
  await download(`${slug(p.name)}.${format}`, format === 'md' ? text(md, 'text/markdown') : markdownToPdf(md))
}

/* ---------- Backup ---------- */
const str = z.string(), num = z.number(), id = z.string().min(1)
const backupSchema = z.object({
  app: z.enum(['nexb', 'trilha']), version: z.literal(1), exportedAt: str,
  projects: z.array(z.object({ id, name: str, client: str, description: str, objective: str, status: z.enum(['planejamento', 'andamento', 'pausado', 'concluido']), start: str, due: str, archived: z.boolean(), createdAt: num, updatedAt: num })),
  meetings: z.array(z.object({ id, projectId: id, title: str, date: str, template: z.enum(['crm', 'geral']), answers: z.record(str, z.object({ value: str, note: str, undefined: z.boolean() })), custom: z.array(z.object({ id, label: str })), notes: str, createdAt: num, updatedAt: num })),
  tasks: z.array(z.object({ id, projectId: id, title: str, description: str, priority: z.enum(['baixa', 'media', 'alta', 'urgente']), assignee: str, due: str, status: z.enum(['pendente', 'andamento', 'concluida']), createdAt: num, updatedAt: num })),
  docs: z.array(z.object({ id, projectId: id, type: z.enum(Object.keys(DOC_TYPES) as [keyof typeof DOC_TYPES]), title: str, body: str, status: z.enum(['aberto', 'resolvido']), createdAt: num, updatedAt: num })),
  activities: z.array(z.object({ id, projectId: id, taskId: str.optional(), text: str, at: num })),
})
export type Backup = z.infer<typeof backupSchema>
const TABLES = ['projects', 'meetings', 'tasks', 'docs', 'activities'] as const

export async function createBackup(): Promise<Backup> {
  return db.transaction('r', TABLES.map(t => db.table(t)), async () => {
    const data = await Promise.all(TABLES.map(t => db.table(t).toArray()))
    return { app: 'nexb', version: 1, exportedAt: new Date().toISOString(), ...Object.fromEntries(TABLES.map((t, i) => [t, data[i]])) } as Backup
  })
}
export async function downloadBackup() {
  await download(`nexb-backup-${new Date().toISOString().slice(0, 10)}.json`, text(JSON.stringify(await createBackup()), 'application/json'))
  await db.meta.put({ key: 'lastBackup', value: Date.now() })
}
export function parseBackup(raw: string): Backup {
  let json: unknown
  try { json = JSON.parse(raw) } catch { throw new Error('O arquivo não é um JSON válido.') }
  const r = backupSchema.safeParse(json)
  if (!r.success) throw new Error(`Backup inválido (campo ${r.error.issues[0].path.join('.') || 'raiz'}). Nada foi alterado.`)
  return r.data
}
/** replace: apaga tudo antes. merge: mantém o atual e sobrescreve apenas versões mais antigas. */
export async function restoreBackup(b: Backup, mode: 'replace' | 'merge') {
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.meta], async () => {
    for (const t of TABLES) {
      const table = db.table(t)
      if (mode === 'replace') { await table.clear(); await table.bulkPut(b[t]); continue }
      for (const row of b[t] as any[]) {
        const current = await table.get(row.id)
        if (!current || (row.updatedAt ?? 0) > (current.updatedAt ?? 0)) await table.put(row)
      }
    }
    await db.meta.put({ key: 'seeded', value: true })
  })
}
