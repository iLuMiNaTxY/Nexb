import { db, uid, log } from './db'
import type { Doc, Task } from './types'

const day = (offset: number) => { const d = new Date(Date.now() + offset * 864e5); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }

/** Cria os dados fictícios apenas no primeiro uso. */
export async function seed() {
  await db.transaction('rw', [db.meta, db.projects, db.meetings, db.tasks, db.docs, db.activities], async () => {
    if (await db.meta.get('seeded')) return
    const now = Date.now(), id = uid()
    await db.projects.add({ id, name: 'CRM Clínica Médica (demonstração)', client: 'Clínica Exemplo', description: 'Desenvolvimento de um CRM para atendimento, agendamento e acompanhamento.', objective: 'Centralizar o relacionamento e reduzir processos manuais.', status: 'planejamento', start: day(-7), due: day(90), archived: false, createdAt: now, updatedAt: now })
    const a = (value: string) => ({ value, note: '', undefined: false })
    await db.meetings.add({ id: uid(), projectId: id, title: 'Primeiro diagnóstico (fictício)', date: day(-3), template: 'crm', custom: [], notes: 'Dados inventados para demonstração.', createdAt: now, updatedAt: now,
      answers: { cliente: a('Cliente Fictício'), clinica: a('Clínica Exemplo'), decisor: a('Direção da clínica'), objetivo: a('Organizar atendimento e retornos.'), dataReuniao: a(day(-3)), dificuldades: a('Agenda em planilha e confirmações manuais.'), api: { value: '', note: 'Perguntar ao fornecedor atual.', undefined: true } } })
    const task = (title: string, status: Task['status'], priority: Task['priority'], due: string): Task => ({ id: uid(), projectId: id, title, description: '', priority, assignee: 'Equipe', due, status, createdAt: now, updatedAt: now })
    await db.tasks.bulkAdd([task('Realizar diagnóstico inicial', 'concluida', 'alta', day(-3)), task('Mapear fluxo de agendamento', 'andamento', 'alta', day(4)), task('Verificar exportação do sistema atual', 'pendente', 'media', day(8)), task('Elaborar proposta de escopo', 'pendente', 'urgente', day(12))])
    const doc = (type: Doc['type'], title: string, body: string): Doc => ({ id: uid(), projectId: id, type, title, body, status: 'aberto', createdAt: now, updatedAt: now })
    await db.docs.bulkAdd([doc('decisao', 'Aplicação web responsiva', 'Uma única base para computador, tablet e celular.'), doc('funcional', 'Agendar e remarcar consultas', 'Exemplo fictício de requisito.'), doc('pendencia', 'Confirmar acesso à API', 'Depende do fornecedor atual.')])
    await log(id, 'Projeto de demonstração criado')
    await db.meta.put({ key: 'seeded', value: true })
  })
}
