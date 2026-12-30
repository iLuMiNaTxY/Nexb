import { bulkUpsert, setMeta, uid } from './db'
import type { Doc, Task } from './types'

const day = (offset: number) => { const d = new Date(Date.now() + offset * 864e5); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }

/** Dados fictícios, só para conta nova, vazia e sem dados locais importáveis. */
export async function seedDemo() {
  const now = Date.now(), id = uid()
  const a = (value: string) => ({ value, note: '', undefined: false })
  const task = (title: string, status: Task['status'], priority: Task['priority'], due: string): Task => ({ id: uid(), projectId: id, title, description: '', priority, assignee: 'Equipe', due, status, createdAt: now, updatedAt: now })
  const doc = (type: Doc['type'], title: string, body: string): Doc => ({ id: uid(), projectId: id, type, title, body, status: 'aberto', createdAt: now, updatedAt: now })
  await bulkUpsert({
    projects: [{ id, name: 'CRM Clínica Médica (demonstração)', client: 'Clínica Exemplo', description: 'Desenvolvimento de um CRM para atendimento, agendamento e acompanhamento.', objective: 'Centralizar o relacionamento e reduzir processos manuais.', status: 'planejamento', start: day(-7), due: day(90), archived: false, createdAt: now, updatedAt: now }],
    meetings: [{ id: uid(), projectId: id, title: 'Primeiro diagnóstico (fictício)', date: day(-3), template: 'crm', custom: [], notes: 'Dados inventados para demonstração.', createdAt: now, updatedAt: now,
      answers: { cliente: a('Cliente Fictício'), clinica: a('Clínica Exemplo'), decisor: a('Direção da clínica'), objetivo: a('Organizar atendimento e retornos.'), dataReuniao: a(day(-3)), dificuldades: a('Agenda em planilha e confirmações manuais.'), api: { value: '', note: 'Perguntar ao fornecedor atual.', undefined: true } } }],
    tasks: [task('Realizar diagnóstico inicial', 'concluida', 'alta', day(-3)), task('Mapear fluxo de agendamento', 'andamento', 'alta', day(4)), task('Verificar exportação do sistema atual', 'pendente', 'media', day(8)), task('Elaborar proposta de escopo', 'pendente', 'urgente', day(12))],
    docs: [doc('decisao', 'Aplicação web responsiva', 'Uma única base para computador, tablet e celular.'), doc('funcional', 'Agendar e remarcar consultas', 'Exemplo fictício de requisito.'), doc('pendencia', 'Confirmar acesso à API', 'Depende do fornecedor atual.')],
    activities: [{ id: uid(), projectId: id, text: 'Projeto de demonstração criado', at: now }],
  })
  await setMeta('seeded', true)
}
