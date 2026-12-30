import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export const fmtDate = (d: string) => d ? d.split('-').reverse().join('/') : 'Não definida'
export const fmtTime = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
export const go = (route: string) => { location.hash = route }

type Ask = { title: string; body: string; action: string; danger?: boolean }
interface Feedback { toast: (m: string, error?: boolean) => void; confirm: (a: Ask) => Promise<boolean>; run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean> }
const Ctx = createContext<Feedback>(null!)
export const useUI = () => useContext(Ctx)

export function UIProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ m: string; error?: boolean } | null>(null)
  const [ask, setAsk] = useState<(Ask & { done: (v: boolean) => void }) | null>(null)
  const timer = useRef(0)
  const toast = (m: string, error?: boolean) => { clearTimeout(timer.current); setMsg({ m, error }); timer.current = window.setTimeout(() => setMsg(null), error ? 7000 : 2800) }
  const run: Feedback['run'] = async (fn, ok) => {
    try { await fn(); if (ok) toast(ok); return true }
    catch (e) { console.error(e); toast((e as Error)?.message || 'Não foi possível concluir a operação.', true); return false }
  }
  const confirm = (a: Ask) => new Promise<boolean>(done => setAsk({ ...a, done }))
  const answer = (v: boolean) => { ask?.done(v); setAsk(null) }
  return <Ctx.Provider value={{ toast, confirm, run }}>
    {children}
    {ask && <Modal title={ask.title} onClose={() => answer(false)}>
      <p>{ask.body}</p>
      <div className="actions"><button onClick={() => answer(false)}>Cancelar</button><button className={ask.danger ? 'danger' : 'primary'} onClick={() => answer(true)}>{ask.action}</button></div>
    </Modal>}
    <div className="toast-area" role="status" aria-live="polite">{msg && <div className={msg.error ? 'toast error' : 'toast'}>{msg.m}</div>}</div>
  </Ctx.Provider>
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}>
    <header><h2>{title}</h2><button className="ghost" aria-label="Fechar" onClick={onClose}>✕</button></header>
    {children}
  </dialog>
}

/** Rascunho do formulário sobrevive a recarregamentos até salvar ou cancelar. */
export function useDraft<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => { try { const s = sessionStorage.getItem('draft:' + key); return s ? { ...initial, ...JSON.parse(s) } : initial } catch { return initial } })
  const update = (patch: Partial<T>) => set(v => { const n = { ...v, ...patch }; try { sessionStorage.setItem('draft:' + key, JSON.stringify(n)) } catch {} return n })
  const clear = () => { try { sessionStorage.removeItem('draft:' + key) } catch {} }
  return [value, update, clear] as const
}

export const Field = ({ label, error, children, wide }: { label: string; error?: string; children: ReactNode; wide?: boolean }) =>
  <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}{error && <em role="alert">{error}</em>}</label>

export const Options = ({ map }: { map: Record<string, string> }) => <>{Object.entries(map).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>
export const Progress = ({ pct, label }: { pct: number; label: string }) =>
  <div className="progress" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: pct + '%' }} /></div>
export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>
export const Mark = ({ size = 34 }: { size?: number }) => <svg viewBox="318 938 718 615" width={size} height={size * 615 / 718} aria-hidden="true"><path fill="#3ddc84" d="M318 1089 406 1056 691 1385V1117C691 1013 766 938 863 938S1035 1013 1035 1117V1247H935V1117C935 1067 905 1039 863 1039S792 1067 792 1117V1519L704 1552 419 1224V1519H318Z" /><circle cx="985" cy="1376" r="50" fill="#f4f1e8" /></svg>

export function Donut({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  let acc = 0
  return <div className="donut">
    <svg viewBox="0 0 42 42" role="img" aria-label={parts.map(p => `${p.label}: ${p.value}`).join(', ')}>
      <circle cx="21" cy="21" r="15.915" fill="none" stroke="var(--line)" strokeWidth="5" />
      {total > 0 && parts.map(p => { const len = p.value / total * 100, off = 25 - acc; acc += len; return <circle key={p.label} cx="21" cy="21" r="15.915" fill="none" stroke={p.color} strokeWidth="5" strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={off} /> })}
      <text x="21" y="23.5" textAnchor="middle">{total}</text>
    </svg>
    <ul>{parts.map(p => <li key={p.label}><i style={{ background: p.color }} />{p.label}<b>{p.value}</b></li>)}</ul>
  </div>
}
