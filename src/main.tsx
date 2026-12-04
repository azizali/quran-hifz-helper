import React from 'react'
import ReactDOM from 'react-dom/client'
import Player from './components/Player.tsx'
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/roboto/latin-400.css'
import '@fontsource/roboto/latin-500.css'
import '@fontsource/roboto/latin-600.css'
import '@fontsource/roboto/latin-700.css'
import '@fontsource/roboto/latin-ext-400.css'
import './styles/global.css'
import './pwa.ts'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Player />
  </React.StrictMode>,
)
