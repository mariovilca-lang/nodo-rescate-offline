/**
 * src/ui/sync-status.js
 * ----------------------
 * Componente simple para mostrar el estado de sincronización en pantalla.
 * Pensado para que el video de demo muestre claramente cuándo un reporte
 * se guarda offline y cuándo se sincroniza con éxito (o falla).
 *
 * Uso:
 *   import { showSyncStatus, listenServiceWorkerSyncEvents } from "./sync-status.js";
 *   showSyncStatus("saved-offline", { id: reporte.id });
 *   listenServiceWorkerSyncEvents();
 */

const STATUS_CONFIG = {
  "saved-offline": { icon: "📥", text: "Reporte guardado localmente (sin conexión)", color: "#f0ad4e" },
  "sync-pending":  { icon: "⏳", text: "Esperando conexión para sincronizar...", color: "#f0ad4e" },
  "sync-success":  { icon: "✅", text: "Reporte sincronizado correctamente", color: "#5cb85c" },
  "sync-error":    { icon: "⚠️", text: "Error al sincronizar, se reintentará", color: "#d9534f" },
  "match-found":   { icon: "🔎", text: "Posible coincidencia encontrada", color: "#5bc0de" },
};

function ensureContainer() {
  let container = document.getElementById("sync-status-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "sync-status-container";
    container.style.cssText = `
      position: fixed; bottom: 16px; right: 16px;
      display: flex; flex-direction: column; gap: 8px;
      z-index: 9999; max-width: 320px;
    `;
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Muestra una notificación visual temporal con el estado de sync.
 * @param {string} statusKey - una de las claves en STATUS_CONFIG
 * @param {object} meta - datos opcionales (id del reporte, error, etc.)
 */
export function showSyncStatus(statusKey, meta = {}) {
  const config = STATUS_CONFIG[statusKey];
  if (!config) {
    console.warn(`Estado de sync desconocido: ${statusKey}`);
    return;
  }

  const container = ensureContainer();

  const toast = document.createElement("div");
  toast.style.cssText = `
    background: white; border-left: 4px solid ${config.color};
    padding: 10px 14px; border-radius: 6px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    font-family: system-ui, sans-serif; font-size: 14px;
    display: flex; align-items: center; gap: 8px;
    animation: slideIn 0.2s ease-out;
  `;

  const idLabel = meta.id ? ` (${String(meta.id).slice(0, 8)})` : "";
  toast.innerHTML = `<span>${config.icon}</span><span>${config.text}${idLabel}</span>`;

  container.appendChild(toast);

  // Log también en consola, útil si grabas con DevTools abierto
  console.log(`[sync-status] ${statusKey}`, meta);

  // Auto-remover después de unos segundos (excepto "sync-pending" que se reemplaza manualmente)
  if (statusKey !== "sync-pending") {
    setTimeout(() => toast.remove(), 4000);
  }
}

/**
 * Conecta este módulo a los mensajes que llegan desde el Service Worker
 * vía postMessage, para reflejar en la UI eventos que ocurren en background
 * (ej. cuando Background Sync corre mientras la pestaña no tiene foco).
 */
export function listenServiceWorkerSyncEvents() {
  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker.addEventListener("message", (event) => {
    const { type, payload } = event.data || {};
    if (type === "sync-status") {
      const { statusKey, meta } = payload || {};
      showSyncStatus(statusKey, meta || {});
    }
  });
}
