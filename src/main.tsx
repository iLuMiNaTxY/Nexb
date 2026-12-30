import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { UIProvider } from './ui'
import { db } from './db'
import { seed } from './seed'
import './styles.css'

class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() { return this.state.error ? <div className="fatal"><h1>Algo deu errado</h1><p>{this.state.error.message}</p><p>Seus dados continuam salvos.</p><button onClick={() => location.reload()}>Recarregar</button></div> : this.props.children }
}
const root = createRoot(document.getElementById('root')!)
db.open().then(seed).then(() => {
  navigator.storage?.persist?.().catch(() => {})
  root.render(<Boundary><UIProvider><App /></UIProvider></Boundary>)
}).catch(e => root.render(<div className="fatal"><h1>Armazenamento indisponível</h1><p>Este navegador bloqueou o banco local (comum em aba anônima). Abra em uma janela normal.</p><small>{String(e?.message ?? e)}</small></div>))
