import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/inter'
import '../styles/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SharedQueryPage } from './SharedQueryPage'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

createRoot(root).render(
  <StrictMode>
    <SharedQueryPage />
  </StrictMode>,
)
