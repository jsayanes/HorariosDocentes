/* El horario siempre se consulta en red: no se almacenan datos autenticados en caché. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
