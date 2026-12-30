import type { Meeting, Answer } from './types'
export interface Question { id: string; label: string; kind?: 'text' | 'long' | 'date' | 'yesno' }
export interface Section { id: string; title: string; questions: Question[] }
const q = (id: string, label: string, kind: Question['kind'] = 'long'): Question => ({ id, label, kind })

const gerais: Section = { id: 'gerais', title: 'Informações gerais', questions: [
  q('cliente', 'Nome do cliente', 'text'), q('clinica', 'Nome da empresa ou clínica', 'text'), q('decisor', 'Responsável pela decisão', 'text'), q('objetivo', 'Objetivo principal'), q('dataReuniao', 'Data da reunião', 'date')] }
const comercial: Section = { id: 'comercial', title: 'Comercial e expectativas', questions: [
  q('orcamento', 'Orçamento disponível', 'text'), q('prazo', 'Prazo desejado', 'text'), q('indispensaveis', 'Funcionalidades indispensáveis'), q('futuras', 'Funcionalidades futuras'), q('expectativa', 'Expectativa do cliente'), q('manutencao', 'Possibilidade de manutenção e evolução')] }

export const TEMPLATES: Record<Meeting['template'], { name: string; sections: Section[] }> = {
  crm: { name: 'Diagnóstico de CRM para clínica médica', sections: [
    gerais,
    { id: 'atual', title: 'Sistema atual', questions: [
      q('crmAtual', 'Qual CRM utiliza?', 'text'), q('proprio', 'O sistema é próprio ou contratado?', 'text'), q('funcAtuais', 'Quais funcionalidades possui?'), q('bom', 'O que funciona bem?'), q('ruim', 'O que apresenta problemas?'), q('dificuldades', 'Quais são as principais dificuldades?'), q('api', 'Existe acesso à API?', 'yesno'), q('exporta', 'É possível exportar os dados?', 'yesno'), q('fonte', 'Existe acesso ao código-fonte?', 'yesno')] },
    { id: 'necessidades', title: 'Necessidades e funcionalidades', questions: [
      q('melhorar', 'Quais funcionalidades precisam ser melhoradas?'), q('novas', 'Quais novas funcionalidades deseja?'), q('atendimento', 'Como funciona o atendimento atualmente?'), q('pacientes', 'Como são organizados os pacientes? (sem dados reais)'), q('agendamentos', 'Como são realizados agendamentos e acompanhamentos?'), q('manuais', 'Quais processos são manuais?'), q('prioridades', 'Quais são as prioridades?')] },
    { id: 'ia', title: 'Inteligência artificial', questions: [
      q('porqueIa', 'Por que deseja implementar IA?'), q('automatizar', 'Quais atividades gostaria de automatizar?'), q('assistente', 'Deseja um assistente inteligente?', 'yesno'), q('relatorios', 'Deseja relatórios e análises?', 'yesno'), q('resumos', 'Deseja resumos automáticos?', 'yesno'), q('preocupacoes', 'Existem preocupações com decisões automatizadas?')] },
    { id: 'usuarios', title: 'Usuários e permissões', questions: [
      q('qtdUsuarios', 'Quantos usuários utilizarão o sistema?', 'text'), q('tiposUsuarios', 'Quais são os tipos de usuários?'), q('permissoes', 'Quais permissões cada perfil precisa ter?')] },
    { id: 'integracoes', title: 'Integrações', questions: [
      q('whatsapp', 'WhatsApp'), q('email', 'E-mail'), q('agenda', 'Agenda'), q('externos', 'Sistemas externos'), q('apis', 'APIs'), q('outras', 'Outras ferramentas utilizadas pela clínica')] },
    comercial] },
  geral: { name: 'Reunião geral', sections: [gerais, { id: 'pauta', title: 'Pauta', questions: [q('pauta', 'Assuntos tratados'), q('decisoes', 'Decisões tomadas'), q('proximos', 'Próximos passos')] }, comercial] },
}

export const emptyAnswer: Answer = { value: '', note: '', undefined: false }
export const isAnswered = (a?: Answer) => !!a && !a.undefined && !!a.value.trim()
export function sectionsOf(m: Meeting): Section[] {
  const s = TEMPLATES[m.template].sections
  return m.custom.length ? [...s, { id: 'extras', title: 'Perguntas adicionais', questions: m.custom.map(c => q(c.id, c.label)) }] : s
}
export function meetingProgress(m: Meeting) {
  const all = sectionsOf(m).flatMap(s => s.questions)
  const done = all.filter(x => isAnswered(m.answers[x.id])).length
  return { done, total: all.length, pct: all.length ? Math.round(done / all.length * 100) : 0 }
}
