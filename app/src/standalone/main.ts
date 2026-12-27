import '../styles.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { provideHttpGateways } from '@/islands/mount'
import { createDemoGateways } from './demo-gateways'

/**
 * Standalone SPA. Default: in-memory demo data (no backend needed, used by the
 * showcase). `?api=http` sends requests to `/api` through the Vite proxy: enough for API
 * debugging, but not a signed-in session (cookies belong to the Laravel host). For the real
 * app with login, use the Blade pages (islands) served by Laravel.
 */
const app = createApp(App)
app.use(createPinia())
if (new URLSearchParams(location.search).get('api') === 'http') provideHttpGateways()(app)
else createDemoGateways().provide(app)
app.mount('#app')
