// IndexedDB helper: opens DB, defines stores and indexes
const DB_NAME = 'nodo-rescate-db';
const DB_VERSION = 1;
let dbPromise = null;

export function initDB(){
  if(dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject)=>{
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev)=>{
      const db = ev.target.result;
      if(!db.objectStoreNames.contains('reports')){
        const store = db.createObjectStore('reports',{keyPath:'id',autoIncrement:true});
        store.createIndex('ubicacion','ubicacion',{unique:false});
        store.createIndex('tipo','tipo',{unique:false});
      }
      if(!db.objectStoreNames.contains('outbox')){
        const out = db.createObjectStore('outbox',{keyPath:'id',autoIncrement:true});
      }
      // store per-device config (e.g., salt, kdf params)
      if(!db.objectStoreNames.contains('device-config')){
        const cfg = db.createObjectStore('device-config',{keyPath:'key'});
      }
    };
    req.onsuccess = ()=>resolve(req.result);
    req.onerror = ()=>reject(req.error);
  });
  return dbPromise;
}

export async function getStore(storeName, mode='readonly'){
  const db = await initDB();
  const tx = db.transaction(storeName, mode);
  return { store: tx.objectStore(storeName), tx };
}

export async function addReport(report){
  const {store,tx} = await getStore('reports','readwrite');
  const req = store.add(report);
  return new Promise((resolve,reject)=>{
    req.onsuccess = ()=>resolve(req.result);
    req.onerror = ()=>reject(req.error);
  });
}

export async function queryByIndex(storeName,indexName,value){
  const {store,tx} = await getStore(storeName,'readonly');
  const idx = store.index(indexName);
  const req = idx.getAll(value);
  return new Promise((resolve,reject)=>{
    req.onsuccess = ()=>resolve(req.result);
    req.onerror = ()=>reject(req.error);
  });
}

export async function getAll(storeName){
  const {store,tx} = await getStore(storeName,'readonly');
  const req = store.getAll();
  return new Promise((resolve,reject)=>{
    req.onsuccess = ()=>resolve(req.result);
    req.onerror = ()=>reject(req.error);
  });
}

// Device config helpers (single record under key='device')
export async function getDeviceConfig(){
  const {store,tx} = await getStore('device-config','readonly');
  const req = store.get('device');
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
}

export async function setDeviceConfig(cfg){
  const {store,tx} = await getStore('device-config','readwrite');
  const record = Object.assign({ key: 'device' }, cfg);
  const req = store.put(record);
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}

export async function addToOutbox(item){
  const {store,tx} = await getStore('outbox','readwrite');
  // ensure metadata for retry/backoff
  const enriched = Object.assign({ retryCount: 0, lastAttemptAt: null, needsManualReview: false }, item);
  const req = store.add(enriched);
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}

// Read all outbox items WITHOUT deleting them
export async function getOutboxItems(){
  return await getAll('outbox');
}

// Delete a single outbox item by its auto-increment key
export async function deleteOutboxItem(id){
  const {store,tx} = await getStore('outbox','readwrite');
  const req = store.delete(id);
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(true);req.onerror=()=>reject(req.error);});
}

// Update metadata for an outbox item (partial update)
export async function updateOutboxItem(id, updates){
  const {store,tx} = await getStore('outbox','readwrite');
  const getReq = store.get(id);
  return new Promise((resolve,reject)=>{
    getReq.onsuccess = ()=>{
      const val = getReq.result;
      if(!val){ resolve(null); return; }
      const updated = Object.assign({}, val, updates);
      const putReq = store.put(updated);
      putReq.onsuccess = ()=>resolve(putReq.result);
      putReq.onerror = ()=>reject(putReq.error);
    };
    getReq.onerror = ()=>reject(getReq.error);
  });
}

// (deprecated) drainOutbox kept for compatibility: reads items but does not clear them
export async function drainOutbox(){
  return await getAll('outbox');
}
