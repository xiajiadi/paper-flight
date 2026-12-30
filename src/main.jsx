import './styles/fonts.css'
import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App, { prepareEntrance } from './App.jsx'
import { reportFailure } from './utils/loadingStatus'

// Keep the lightweight project index reachable if WebGL or a route chunk
// is unavailable. Never silently replace a working scene with lower fidelity.
class PortfolioBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main role="alert" style={{margin: '18vh auto', maxWidth: '32rem', padding: '2rem', lineHeight: 2}}>
      <h1>个人网站</h1>
      <p>这次没能打开 3D 展厅。可以重新加载，或先去看看作品。</p>
      <a href="/">重新加载</a>　<a href="/start/">打开作品索引</a>
    </main>
  }
}

// Test capability before opening the main scene. A rejected asynchronous
// WebGL initialization does not necessarily pass through React boundaries.
function supportsWebGL() {
  let gl;
  try {
    gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
    return Boolean(gl);
  } catch { return false; }
  finally { try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* no-op */ } }
}
function FailurePage() {
  return <main role="alert" style={{margin:'18vh auto',maxWidth:'32rem',padding:'2rem',lineHeight:2}}>
    <h1>个人网站</h1><p>当前浏览器没有可用的 WebGL 2 硬件渲染环境。请启用浏览器硬件加速、尝试新版 Chrome/Edge/Safari，或先打开作品索引。</p>
    <a href={window.location.href}>重新加载</a>　<a href="/start/">打开作品索引</a>
  </main>;
}
window.addEventListener('unhandledrejection', event => {
  const msg = String(event.reason?.message || event.reason || '');
  if (/WebGL context|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg)) {
    reportFailure('无法完成高清 3D 场景初始化，请重试或打开作品索引。');
  }
});
window.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  reportFailure('3D 渲染暂时失去图形上下文，请重新加载。');
}, true);

const available = supportsWebGL();
if (available) prepareEntrance();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PortfolioBoundary>{available ? <App /> : <FailurePage />}</PortfolioBoundary>
  </StrictMode>,
)
