export type ProjectStatus = 'planejamento' | 'andamento' | 'pausado' | 'concluido'
export type TaskStatus = 'pendente' | 'andamento' | 'concluida'
export type Priority = 'baixa' | 'media' | 'alta' | 'urgente'
export interface Project { id: string; name: string; client: string; description: string; objective: string; status: ProjectStatus; start: string; due: string; archived: boolean; createdAt: number; updatedAt: number }
export interface Answer { value: string; note: string; undefined: boolean }
export interface CustomQuestion { id: string; label: string }
export interface Meeting { id: string; projectId: string; title: string; date: string; template: 'crm' | 'geral'; answers: Record<string, Answer>; custom: CustomQuestion[]; notes: string; createdAt: number; updatedAt: number }
export interface Task { id: string; projectId: string; title: string; description: string; priority: Priority; assignee: string; due: string; status: TaskStatus; createdAt: number; updatedAt: number }
export interface Doc { id: string; projectId: string; type: DocType; title: string; body: string; status: 'aberto' | 'resolvido'; createdAt: number; updatedAt: number }
export interface Activity { id: string; projectId: string; taskId?: string; text: string; at: number }

export const PROJECT_STATUS: Record<ProjectStatus, string> = { planejamento: 'Planejamento', andamento: 'Em andamento', pausado: 'Pausado', concluido: 'Concluído' }
export const TASK_STATUS: Record<TaskStatus, string> = { pendente: 'Pendente', andamento: 'Em andamento', concluida: 'Concluída' }
export const PRIORITY: Record<Priority, string> = { urgente: 'Urgente', alta: 'Alta', media: 'Média', baixa: 'Baixa' }
export const DOC_TYPES = { funcional: 'Requisitos funcionais', naoFuncional: 'Requisitos não funcionais', regra: 'Regras de negócio', decisao: 'Decisões técnicas', ideia: 'Ideias futuras', problema: 'Problemas identificados', automacao: 'Oportunidades de automação', pendencia: 'Pendências com o cliente' } as const
export type DocType = keyof typeof DOC_TYPES
