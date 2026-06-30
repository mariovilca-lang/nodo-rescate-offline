import { BaseAgent } from './base-agent.js';

// NormalizerAgent: standardizes name, date, age, and location strings
export class NormalizerAgent extends BaseAgent{
  constructor(municipioCatalog = []){
    super('NormalizerAgent');
    this.municipioCatalog = municipioCatalog; // array of normalized municipality names
  }

  // Remove accents, lowercase, trim
  normalizeText(s){
    if(!s) return '';
    // simple accent folding
    const accents = { 'á':'a','é':'e','í':'i','ó':'o','ú':'u','ñ':'n','Á':'A','É':'E','Í':'I','Ó':'O','Ú':'U','Ñ':'N' };
    return s.replace(/[ÁÉÍÓÚÑáéíóúñ]/g, c=>accents[c]||c).toLowerCase().trim();
  }

  normalizeDate(d){
    if(!d) return null;
    const parsed = new Date(d);
    if(isNaN(parsed)) return null;
    return parsed.toISOString();
  }

  normalizeAge(age){
    const n = Number(age);
    if(Number.isFinite(n) && n>=0 && n<150) return Math.round(n);
    return null;
  }

  // Attempt to match a raw location against catalog; fallback to normalized string
  normalizeLocation(loc){
    const s = this.normalizeText(loc);
    if(!s) return null;
    const found = this.municipioCatalog.find(m => this.normalizeText(m)===s);
    return found || s; // return canonical municipio if available
  }

  // Normalizes a report object in-place and returns normalized report
  normalizeReport(raw){
    this.log('debug','Normalizing',raw);
    const out = {
      id: raw.id || null,
      tipo: raw.tipo || 'desaparecido',
      nombre: this.normalizeText(raw.nombre),
      fecha: this.normalizeDate(raw.fecha) || new Date().toISOString(),
      edad: this.normalizeAge(raw.edad),
      ubicacion: this.normalizeLocation(raw.ubicacion) || null,
      contacto: raw.contacto || null
    };
    return out;
  }
}
