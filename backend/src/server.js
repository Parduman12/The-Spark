import { config } from './config.js';
import { createStore } from './data/index.js';
import { createApp } from './app.js';
import { ensureDemoAdmin } from './services/seedAdmin.js';

const store = createStore();

// Memory mode starts empty on every run, so create the demo staff account automatically.
if (store.kind === 'memory') await ensureDemoAdmin(store);

createApp(store).listen(config.port, () => {
  console.log(`Spark Bank API on http://localhost:${config.port}  (data: ${store.kind}, AI: ${config.ai.mode})`);
});
