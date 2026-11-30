import { config } from '../config.js';
import { createMemoryStore } from './memoryStore.js';
import { createSupabaseStore } from './supabaseStore.js';

export function createStore() {
  return config.dataStore === 'supabase' ? createSupabaseStore(config.supabase) : createMemoryStore();
}
