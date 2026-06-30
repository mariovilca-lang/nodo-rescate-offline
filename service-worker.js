const CACHE_NAME = 'nodo-rescate-shell-v1';
const ASSETS = ['/', '/public/manifest.json', '/src/main.js', '/src/ui/form-reporte.js', '/src/ui/cola-revision.js'];

self.addEventListener('install', event => {
  event.waitUntil((async ()=>{
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS);
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  // App shell: prefer cache, fallback to network
  event.respondWith((async ()=>{
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if(cached) return cached;
    try{
      const res = await fetch(event.request);
      return res;
    }catch(e){
      return new Response('Offline', {status:503, statusText:'Offline'});
    }
  })());
});

self.addEventListener('sync', event => {
  // Background Sync: event.tag could be 'sync-outbox'
  if(event.tag === 'sync-outbox'){
    event.waitUntil((async ()=>{
      // Notify clients that background sync triggered; client will perform actual sync logic
      const clients = await self.clients.matchAll({includeUncontrolled:true});
      for(const c of clients){
        // Let the UI show a pending toast
        c.postMessage({ type: 'sync-status', payload: { statusKey: 'sync-pending', meta: {} } });
        // Also notify that bg-sync started
        c.postMessage({type:'bg-sync', tag:event.tag});
      }
    })());
  }
});
