import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
// Backend local (o APK não tem servidor) e agentes da NVIDIA
// @ts-ignore
import './local/agents.js'
import './local/office.js'
// @ts-ignore
import './local/ui.js'
// @ts-ignore
import './local/telegram.js'
// @ts-ignore
import './local/api.js'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)
