import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { connectStore } from './state/store'
import { Widget } from './widget/Widget'
import './styles/app.css'
import './styles/widget.css'

void connectStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Widget />
  </StrictMode>
)
