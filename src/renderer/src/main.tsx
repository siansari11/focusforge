import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ambient } from './audio/ambient'
import { connectStore } from './state/store'
import './styles/app.css'

void connectStore()

// Browsers only allow audio after a user gesture – resume the saved mix then.
window.addEventListener('pointerdown', () => ambient.restore(), { once: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
