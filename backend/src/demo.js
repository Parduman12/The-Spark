// Start the API with the in-memory store (no Supabase needed). Usage: npm run demo
process.env.DATA_STORE = 'memory';
await import('./server.js');
