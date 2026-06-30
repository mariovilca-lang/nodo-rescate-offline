# Nodo Rescate Offline

Proyecto demo PWA (offline-first) para reportar y emparejar personas desaparecidas en zonas con conectividad intermitente.

Resumen rápido

- Cliente PWA que guarda reportes localmente (IndexedDB) y cifra campos sensibles con Web Crypto (AES-GCM).
- Service Worker + Background Sync para intentar sincronizar automáticamente cuando hay conexión.
- Capa de agentes en el cliente: Normalizador, Matching, Verifier y Orchestrator.
- MCP Server (Node/Express) que expone el motor de matching (`POST /match`) y un endpoint demo de sincronización (`POST /sync`).

Arquitectura

```
[PWA Cliente - offline-first]
   Service Worker + IndexedDB (datos locales cifrados con Web Crypto API)
        ↓ (Background Sync API cuando hay conexión)
[Capa de Agentes - Orquestador]
   ├── Agente Normalizador → estandariza inputs
   ├── Agente de Matching → fuzzy matching (Levenshtein + fonética)
   ├── Agente Verificador → decide auto-notificar / revisar / descartar
   └── MCP Server → expone pipeline de matching como herramienta a terceros
```

Requisitos

- Node.js (para correr el MCP server y para servir la app localmente con `http-server`).

Instalación y arranque (reproducible)

1. Instalar dependencias del proyecto (raíz) y arrancar el servidor estático:

```powershell
cd nodo-rescate-offline
npm install
npm run start
# abre http://127.0.0.1:8080
```

2. En otra terminal, instalar dependencias del MCP server y arrancarlo:

```powershell
cd nodo-rescate-offline\mcp-server
npm install
# Opción 1: usar token persistente en el entorno
$env:MCP_DEMO_TOKEN = 'mi-token-demo'
node server.js

# Opción 2: si no defines MCP_DEMO_TOKEN, el servidor imprimirá un token efímero en su consola
node server.js
```

> El MCP server ahora protege `POST /sync` con un token Bearer. Copia el token mostrado en la terminal del servidor y pégalo cuando la app te lo solicite.

Flujo de demo (modo avión) — pasos recomendados para el video

1. Si usaste versiones previas de la app, borra IndexedDB y Local Storage antes de grabar. La nueva versión usa salt por dispositivo; los datos cifrados con la salt fija anterior ya no se pueden descifrar.
2. Abrir `http://127.0.0.1:8080` en Chrome/Edge. Resalta que la app solicita una frase local para cifrado (explicar consentimiento).
3. Al iniciar, la app también pedirá el token Bearer para el MCP server. Explica que el token es de sesión y no se guarda en el navegador.
4. Verificar Service Worker en DevTools → Application → Service Workers (muestra que `service-worker.js` está registrado).
4. Abrir DevTools → Network → seleccionar `Offline` (simula modo avión).
5. Rellenar el formulario de reporte y marcar consentimiento → enviar. Resultado visible en pantalla:
   - Toast: "Reporte guardado localmente (sin conexión)" (elige esta toma para el video).
   - App guarda en IndexedDB y añade entrada en `outbox`.
6. Volver a Online (toggle Network). La app registrará `sync-outbox` o realizará sincronización manualmente y verás:
   - Toast: "Esperando conexión para sincronizar..." seguido de "Reporte sincronizado correctamente" o "Error al sincronizar" según el resultado.
   - En la terminal del MCP server verás la solicitud `POST /sync` con el payload (útil para cortes de pantalla).

Notas técnicas sobre la sincronización y feedback visual

- `src/ui/sync-status.js` muestra toasts claros: `saved-offline`, `sync-pending`, `sync-success`, `sync-error`, `match-found`.
- El Service Worker envía mensajes a las pestañas mediante `postMessage` para que la UI muestre toasts incluso si la sincronización ocurre en background.
- `src/main.js` escucha mensajes del SW y ejecuta `trySyncWithServer()` (fallback a `POST /sync`) cuando la app regresa online.
- En producción, el endpoint `/sync` del MCP server debería validar la autenticidad y almacenar/encolar los reportes; aquí es un demo que devuelve ACK.

MCP Server — API demo

- `POST /match` — entrada: `{ query: { nombre, edad, ubicacion }, candidates: [...] }` → salida: `{ matches: [{candidate,score,verdict}] }`.
- `POST /sync` — entrada demo para recibir items desde la `outbox`; ahora requiere `Authorization: Bearer <token>` en el header y responde `{ ok: true }`.

Seguridad y privacidad

- Campos sensibles (`nombre`, `contacto`) se cifran localmente con AES-GCM. La clave se deriva localmente mediante PBKDF2 desde una frase que el usuario crea — la clave **no** se envía al servidor.
- El umbral de `auto_notify` es conservador por defecto (0.85) para minimizar falsos positivos.

Desarrollo y extensiones sugeridas

- Añadir autenticación y validación en `mcp-server` para producción.
- Mejorar catálogo de municipios y normalización con fuentes oficiales.
- Implementar pruebas unitarias para `MatchingAgent` y `OrchestratorAgent`.

Contacto

Este repo fue creado como demo para el hackathon "AI Agents: Intensive Vibe Coding Capstone" — si necesitas que adapte el guion del video a una duración concreta, dímelo y genero el guion basado en los toasts y pasos anteriores.
