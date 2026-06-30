// Entry point: wires UI, DB, agents and service worker
import './ui/form-reporte.js';
import './ui/cola-revision.js';
import { initDB } from './db/indexeddb.js';
import { deriveKeyFromPassphrase } from './db/crypto.js';
import { trySyncWithServer } from './sync/background-sync.js';
import { showSyncStatus, listenServiceWorkerSyncEvents } from './ui/sync-status.js';

async function bootstrap(){
  // For demo purposes request a local passphrase to derive encryption key.
  // Do NOT persist the passphrase in localStorage; keep it in-session only.
  await initDB();
  let sessionPassphrase = '';
  const p = prompt('Crear frase local para cifrado (se usa solo en esta sesión).');
  if(p && p.trim().length){
    sessionPassphrase = p.trim();
  }else{
    alert('No se ingresó una frase válida. Se usará la clave demo para esta sesión.');
    sessionPassphrase = 'demo';
  }
  await deriveKeyFromPassphrase(sessionPassphrase);

  // Ask for MCP demo token (session-only). Do not persist to localStorage.
  let sessionMcpToken = '';
  const t = prompt('Token para MCP server (Bearer) — dejar vacío para demo sin token).');
  if(t && t.trim().length) sessionMcpToken = t.trim();

  // Register service worker (if supported)
  if('serviceWorker' in navigator){
    try{
      await navigator.serviceWorker.register('/service-worker.js');
    }catch(e){ console.warn('SW registro falló', e); }
  }

  // Listen for messages from service worker (e.g., background sync trigger)
  if(navigator.serviceWorker){
    navigator.serviceWorker.addEventListener('message', async (ev)=>{
      const data = ev.data || {};
      if(data && data.type === 'bg-sync'){
        // show pending toast then attempt to sync outbox
        try{ showSyncStatus('sync-pending'); }catch(e){}
        const sendFn = async (item) => {
          const headers = { 'Content-Type':'application/json' };
          if(sessionMcpToken && sessionMcpToken.length) headers['Authorization'] = `Bearer ${sessionMcpToken}`;
          const res = await fetch('/sync', { method:'POST', headers, body: JSON.stringify(item)});
          return res.json();
        };
        try{
          const result = await trySyncWithServer(sendFn);
          for(const r of result){
            if(r.ok) showSyncStatus('sync-success', { id: r.id });
            else showSyncStatus('sync-error', { id: r.id, error: r.error });
          }
        }catch(err){ console.warn('Background sync failed', err); showSyncStatus('sync-error', { error: String(err) }); }
      }
    });
  }

  // Fallback/manual sync when connection is restored
  window.addEventListener('online', async ()=>{
    try{
      // prefer registering background sync if available
      const reg = await navigator.serviceWorker.ready;
      if('sync' in reg){
        try{ await reg.sync.register('sync-outbox'); }
        catch(e){ console.warn('sync.register failed', e); }
      }else{
        // manual drain
        const sendFn = async (item)=>{
          const headers = { 'Content-Type':'application/json' };
          if(sessionMcpToken && sessionMcpToken.length) headers['Authorization'] = `Bearer ${sessionMcpToken}`;
          return fetch('/sync', {method:'POST',headers,body:JSON.stringify(item)}).then(r=>r.json());
        };
        try{ showSyncStatus('sync-pending'); }catch(e){}
        const res = await trySyncWithServer(sendFn);
        for(const r of res){ if(r.ok) showSyncStatus('sync-success', { id: r.id }); else showSyncStatus('sync-error', { id: r.id, error: r.error }); }
      }
    }catch(e){ console.warn('Error during online sync attempt', e); }
  });
}

// Start listening for SW->client sync-status messages
try{ listenServiceWorkerSyncEvents(); }catch(e){}

bootstrap();
