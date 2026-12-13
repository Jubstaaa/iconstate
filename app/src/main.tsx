import React from 'react'
import ReactDOM from 'react-dom/client'

import App from './app'
import CrashBoundary from './features/crash/crash-boundary'
import './styles.css'

document.addEventListener('contextmenu', event => {
    event.preventDefault()
})

const root = document.getElementById('root')

if (!root) {
    throw new Error('index.html has no #root element')
}

ReactDOM.createRoot(root).render(
    <React.StrictMode>
        <CrashBoundary>
            <App />
        </CrashBoundary>
    </React.StrictMode>
)
