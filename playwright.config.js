import { defineConfig } from '@playwright/test'
export default defineConfig({
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5191 --strictPort',
    url: 'http://127.0.0.1:5191/CarromScoreBoard/',
    env: {
      VITE_FIREBASE_CONFIG: JSON.stringify({
        projectId: 'demo-carrom',
        apiKey: 'demo-key',
        appId: 'demo-app',
      }),
    },
  },
  use: {
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:5191/CarromScoreBoard/',
  },
})
