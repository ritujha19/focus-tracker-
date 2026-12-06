import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { unlockAudio } from './lib/alert'

// After a refresh, the first tap or key press re-enables sound (browser autoplay rule).
window.addEventListener('pointerdown', unlockAudio, { once: true })
window.addEventListener('keydown', unlockAudio, { once: true })
if ('serviceWorker' in navigator) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
