import { queryByIndex, getAll } from '../db/indexeddb.js';
import { decryptSensitive } from '../db/crypto.js';

async function renderQueue(){
  const el = document.getElementById('review-queue');
  el.innerHTML = '<h2>Cola de revisión</h2>';
  // For demo, list all reports that might require review
  const all = await getAll('reports');
  const list = document.createElement('div');
  for(const r of all){
    const row = document.createElement('div');
    row.style.borderTop='1px solid #eee';
    row.style.padding='8px 0';
    const dec = r.encryptedFields ? await decryptSafe(r.encryptedFields) : {nombre:'(no disponible)'};
    row.innerHTML = `<strong>${dec.nombre}</strong> — ${r.tipo} — ${r.ubicacion || 'ubicación desconocida'}<br>`;
    list.appendChild(row);
  }
  el.appendChild(list);
}

async function decryptSafe(blob){
  try{ return await decryptSensitive(blob); }catch(e){ return {nombre:'(cifrado)'}; }
}

document.addEventListener('DOMContentLoaded', renderQueue);
