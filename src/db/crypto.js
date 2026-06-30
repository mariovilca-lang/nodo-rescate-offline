// Crypto helpers using Web Crypto API
import { getDeviceConfig, setDeviceConfig } from './indexeddb.js';

let derivedKey = null;

function bufToBase64(buf){
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function base64ToBuf(str){
  const bin = atob(str);
  const arr = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
  return arr.buffer;
}

export async function deriveKeyFromPassphrase(passphrase){
  if(typeof passphrase !== 'string' || !passphrase.length){
    throw new Error('Passphrase inválida: ingresa un texto no vacío para derivar la clave.');
  }
  // Derive an AES-GCM 256-bit key from passphrase with PBKDF2 using a per-device salt
  const enc = new TextEncoder();
  // ensure device-config exists and has a salt
  let cfg = await getDeviceConfig();
  if(!cfg || !cfg.salt){
    const saltBytes = crypto.getRandomValues(new Uint8Array(16));
    const saltB64 = bufToBase64(saltBytes.buffer);
    cfg = { salt: saltB64, kdfIterations: 100000, kdfHash: 'SHA-256' };
    await setDeviceConfig(cfg);
  }
  const saltBuf = base64ToBuf(cfg.salt);
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), {name:'PBKDF2'}, false, ['deriveKey']);
  derivedKey = await crypto.subtle.deriveKey({name:'PBKDF2', salt: saltBuf, iterations: cfg.kdfIterations || 100000, hash: cfg.kdfHash || 'SHA-256'}, baseKey, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
  return derivedKey;
}

function toBase64(buf){ return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function fromBase64(str){ const bin = atob(str); const arr = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i); return arr.buffer; }

export async function encryptSensitive(obj){
  if(!derivedKey) throw new Error('Key not derived');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(obj));
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, derivedKey, data);
  return { iv: toBase64(iv.buffer), data: toBase64(ct) };
}

export async function decryptSensitive(blob){
  if(!derivedKey) throw new Error('Key not derived');
  const iv = new Uint8Array(fromBase64(blob.iv));
  const ct = fromBase64(blob.data);
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv}, derivedKey, ct);
  return JSON.parse(new TextDecoder().decode(pt));
}
