// Toolbar popup = the Today widget, opened with today's tasks showing.
import './installApi'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { connectStore } from '@renderer/state/store'
import { Widget } from '@renderer/widget/Widget'
import '@renderer/styles/app.css'
import '@renderer/styles/widget.css'

void connectStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Widget defaultOpen />
  </StrictMode>
)
