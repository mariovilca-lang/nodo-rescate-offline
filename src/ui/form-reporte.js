import { addReport, addToOutbox } from '../db/indexeddb.js';
import { encryptSensitive } from '../db/crypto.js';
import { NormalizerAgent } from '../agents/normalizer.js';
import { showSyncStatus } from './sync-status.js';

// Simple municipio catalog for demo (in production load authoritative list)
const MUNICIPIOS = ['caracas','valencia','maracaibo','barquisimeto'];
const normalizer = new NormalizerAgent(MUNICIPIOS);

function renderForm(){
  const el = document.getElementById('report-form');
  el.innerHTML = `
    <h2>Reportar persona</h2>
    <label>Tipo<select id="tipo"><option value="desaparecido">Desaparecido</option><option value="encontrado">Encontrado</option></select></label>
    <label>Nombre<input id="nombre"></label>
    <label>Edad<input id="edad" type="number"></label>
    <label>Ubicación<input id="ubicacion"></label>
    <label>Fecha<input id="fecha" type="date"></label>
    <label>Contacto (opcional)<input id="contacto"></label>
    <label><input id="consent" type="checkbox"> Doy mi consentimiento para almacenar y procesar estos datos localmente</label>
    <button id="save">Guardar reporte</button>
  `;
  el.querySelector('#save').addEventListener('click', onSave);
}

async function onSave(){
  const tipo = document.getElementById('tipo').value;
  const nombre = document.getElementById('nombre').value;
  const edad = document.getElementById('edad').value;
  const ubicacion = document.getElementById('ubicacion').value;
  const fecha = document.getElementById('fecha').value;
  const contacto = document.getElementById('contacto').value;
  const consent = document.getElementById('consent').checked;
  if(!consent){ alert('Consentimiento necesario'); return; }
  const raw = { tipo, nombre, edad, ubicacion, fecha, contacto };
  const normalized = normalizer.normalizeReport(raw);
  // encrypt sensitive fields before storing
  const encrypted = await encryptSensitive({ nombre: raw.nombre, contacto: raw.contacto });
  const storeObj = { ...normalized, encryptedFields: encrypted };
  await addReport(storeObj);
  // add to outbox for sync when online
  await addToOutbox({ action: 'report:create', payload: storeObj });
  // Show visual feedback for demo: saved offline or saved+syncing
  if(!navigator.onLine){
    try{ showSyncStatus('saved-offline', { id: storeObj.id || '(local)' }); }catch(e){}
    try{ showSyncStatus('sync-pending'); }catch(e){}
  }else{
    try{ showSyncStatus('sync-pending'); }catch(e){}
  }
  alert('Reporte guardado localmente');
}

document.addEventListener('DOMContentLoaded', renderForm);
