import './styles/fonts.css'
import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// Keep the lightweight project index reachable if WebGL or a route chunk
// is unavailable. Never silently replace a working scene with lower fidelity.
class PortfolioBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main role="alert" style={{margin: '18vh auto', maxWidth: '32rem', padding: '2rem', lineHeight: 2}}>
      <h1>纸上飞行</h1>
      <p>这次没能打开 3D 展厅。可以重新加载，或先去看看作品。</p>
      <a href="/">重新加载</a>　<a href="/start/">打开作品索引</a>
    </main>
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PortfolioBoundary><App /></PortfolioBoundary>
  </StrictMode>,
)
