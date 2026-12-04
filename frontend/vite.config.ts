import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// El menú React habla con POST /graphql del servidor del TP Final.
// En desarrollo, Vite proxyea /graphql al servidor (por defecto el
// contenedor app publicado en 8080; se puede sobreescribir con
// GRAPHQL_PROXY, ej. http://localhost:3000 para `npm run dev` en el host).
const destinoProxy = process.env.GRAPHQL_PROXY ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/graphql': destinoProxy,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.ts',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules/**', 'dist/**'],
  },
})
