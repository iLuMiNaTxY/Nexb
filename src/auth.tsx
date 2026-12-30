import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './supabase'
import { clearData, initData } from './db'
import { Empty, Field, Mark } from './ui'

const AuthCtx = createContext<{ email: string; signOut: () => Promise<void> }>({ email: '', signOut: async () => {} })
export const useAuth = () => useContext(AuthCtx)

const friendly = (message: string) =>
  /invalid login credentials/i.test(message) ? 'E-mail ou senha incorretos.'
  : /user already registered/i.test(message) ? 'Este e-mail já tem conta. Use “Entrar”.'
  : /password should be at least/i.test(message) ? 'A senha precisa ter pelo menos 6 caracteres.'
  : /email not confirmed/i.test(message) ? 'Confirme seu e-mail pelo link que enviamos e tente de novo.'
  : /failed to fetch|network/i.test(message) ? 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
  : message

function LoginScreen() {
  const [mode, setMode] = useState<'entrar' | 'cadastrar' | 'recuperar'>('entrar')
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setNotice(''); setBusy(true)
    try {
      if (mode === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'cadastrar') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: location.origin + location.pathname } })
        if (error) throw error
        if (!data.session) setNotice('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname })
        if (error) throw error
        setNotice('Se este e-mail tiver conta, enviamos um link para redefinir a senha.')
      }
    } catch (err) {
      setError(friendly((err as Error).message || 'Não foi possível concluir.'))
    } finally { setBusy(false) }
  }

  return <div className="auth">
    <section className="card auth-card">
      <div className="brand auth-brand"><Mark size={42} /><span>NexB<small>Inteligência para evoluir</small></span></div>
      <h1>{mode === 'entrar' ? 'Entrar' : mode === 'cadastrar' ? 'Criar conta' : 'Recuperar senha'}</h1>
      <p className="muted">Seus projetos salvos na nuvem, em qualquer aparelho.</p>
      <form className="form auth-form" onSubmit={submit}>
        <Field label="E-mail" wide><input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} autoFocus /></Field>
        {mode !== 'recuperar' && <Field label="Senha" wide><input type="password" required minLength={6} autoComplete={mode === 'cadastrar' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></Field>}
        {error && <p className="late wide" role="alert">{error}</p>}
        {notice && <p className="wide" role="status">{notice}</p>}
        <button className="primary wide" disabled={busy}>{busy ? 'Aguarde…' : mode === 'entrar' ? 'Entrar' : mode === 'cadastrar' ? 'Criar conta' : 'Enviar link de recuperação'}</button>
      </form>
      <div className="actions start">
        {mode !== 'entrar' && <button className="ghost" onClick={() => { setMode('entrar'); setError(''); setNotice('') }}>Já tenho conta</button>}
        {mode === 'entrar' && <><button className="ghost" onClick={() => { setMode('cadastrar'); setError(''); setNotice('') }}>Criar conta</button>
        <button className="ghost" onClick={() => { setMode('recuperar'); setError(''); setNotice('') }}>Esqueci a senha</button></>}
      </div>
    </section>
  </div>
}

function NewPasswordScreen({ done }: { done: () => void }) {
  const [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(friendly(error.message)); else done()
  }
  return <div className="auth"><section className="card auth-card">
    <div className="brand auth-brand"><Mark size={42} /><span>NexB<small>Inteligência para evoluir</small></span></div>
    <h1>Nova senha</h1>
    <form className="form auth-form" onSubmit={submit}>
      <Field label="Nova senha" wide><input type="password" required minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} autoFocus /></Field>
      {error && <p className="late wide" role="alert">{error}</p>}
      <button className="primary wide" disabled={busy}>{busy ? 'Aguarde…' : 'Salvar nova senha'}</button>
    </form>
  </section></div>
}

/** Portão de login: só libera o sistema com sessão válida e dados da nuvem carregados. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [readyFor, setReadyFor] = useState('')
  const [loadError, setLoadError] = useState('')
  const [recovering, setRecovering] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
      if (!s) { clearData(); setReadyFor('') }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id ?? ''
  useEffect(() => {
    if (!userId || readyFor === userId) return
    setLoadError('')
    initData(userId).then(() => setReadyFor(userId)).catch(e => setLoadError((e as Error).message))
  }, [userId, readyFor, attempt])

  if (!supabaseConfigured) return <div className="fatal"><h1>Configuração incompleta</h1>
    <p>Faltam as variáveis públicas do Supabase neste build (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY). Nada foi salvo.</p></div>
  if (session === undefined) return <Empty>Carregando…</Empty>
  if (recovering && session) return <NewPasswordScreen done={() => setRecovering(false)} />
  if (!session) return <LoginScreen />
  if (loadError) return <div className="fatal"><h1>Não foi possível carregar seus dados</h1><p>{loadError}</p>
    <button className="primary" onClick={() => setAttempt(a => a + 1)}>Tentar de novo</button></div>
  if (readyFor !== userId) return <Empty>Carregando seus projetos…</Empty>

  return <AuthCtx.Provider value={{ email: session.user.email ?? '', signOut: async () => { await supabase.auth.signOut() } }}>
    {children}
  </AuthCtx.Provider>
}
