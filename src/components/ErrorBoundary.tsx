import { Component, type ReactNode } from 'react'
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <main className="pilot-card"><h1>Não foi possível continuar.</h1><p>Recarregue a aplicação. A calibração já salva permanece no navegador; o texto desta sessão pode ser perdido.</p><button onClick={() => window.location.reload()}>Recarregar</button></main>
    return this.props.children
  }
}
