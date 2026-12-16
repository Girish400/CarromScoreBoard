import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './card.css'
import App from './Scorecard.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
