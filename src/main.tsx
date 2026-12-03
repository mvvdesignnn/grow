import { createRoot } from 'react-dom/client'
import { App } from './app'
import { loadWorkspace } from './storage'
import './index.css'
import 'lenis/dist/lenis.css'

if (import.meta.env.MODE === 'pwa' && 'serviceWorker' in navigator) {
  const registerOffline = () => {
    void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {})
  }
  if (document.readyState === 'complete') registerOffline()
  else window.addEventListener('load', registerOffline, { once: true })
}

void loadWorkspace().then((initial) => {
  document.documentElement.classList.toggle('dark', initial.state.theme === 'dark')
  createRoot(document.getElementById('root')!).render(<App initial={initial} />)
})
