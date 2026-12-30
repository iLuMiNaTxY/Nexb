import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { UIProvider } from './ui'
import { AuthGate } from './auth'
import './styles.css'

class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() { return this.state.error ? <div className="fatal"><h1>Algo deu errado</h1><p>{this.state.error.message}</p><p>Seus dados continuam salvos na nuvem.</p><button onClick={() => location.reload()}>Recarregar</button></div> : this.props.children }
}
createRoot(document.getElementById('root')!).render(<Boundary><UIProvider><AuthGate><App /></AuthGate></UIProvider></Boundary>)
