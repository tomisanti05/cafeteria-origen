import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css'
import './styles/main.css'
import App from './App'
import { CarritoProvider } from './context/CarritoContext'

const root = document.getElementById('root')

if (!root) {
  throw new Error('No se encontró el elemento root')
}

createRoot(root).render(
  <StrictMode>
    <CarritoProvider>
      <App />
    </CarritoProvider>
  </StrictMode>,
)
