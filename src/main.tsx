import React from 'react'
import ReactDOM from 'react-dom/client'
import { isNativePlatform } from './_main/platform.ts'
import ErrorBoundary from './components/ErrorBoundary.tsx'
import Player from './components/Player.tsx'
import { protectSavedData } from './utils/protectSavedData.ts'
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/roboto/latin-400.css'
import '@fontsource/roboto/latin-500.css'
import '@fontsource/roboto/latin-600.css'
import '@fontsource/roboto/latin-700.css'
import '@fontsource/roboto/latin-ext-400.css'
import './styles/global.css'
import './pwa.ts'

if (!isNativePlatform()) void protectSavedData()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <Player />
    </ErrorBoundary>
  </React.StrictMode>,
)
