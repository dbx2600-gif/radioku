import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

// Mencegah satu error tak terduga mengosongkan seluruh halaman.
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Radioku error:', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          textAlign: 'center',
          background: '#0d0e12',
          color: '#f8f8fb',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, marginBottom: 12 }}>Terjadi kendala</h1>
          <p style={{ color: '#a2a2af', marginBottom: 20 }}>
            Halaman tidak dapat ditampilkan. Muat ulang untuk mencoba lagi.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: '#bcfa49',
              color: '#10120d',
              border: 0,
              borderRadius: 12,
              padding: '10px 20px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Muat ulang
          </button>
        </div>
      </div>
    )
  }
}
