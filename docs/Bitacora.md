# Novapalma · Bitácora de Desarrollo

* **Estado del Proyecto:** Operativo con base PERN y Docker Compose
* **Última revisión:** Septiembre 2026

---

## Componentes y Arquitectura

* **Servidor (`/server`):**
  * Express con rutas modularizadas para viajes, vehículos, conductores y tarifas.
  * Modelado relacional en Prisma (`prisma/schema.prisma`).
* **Cliente (`/client`):**
  * Panel administrativo y vistas de operador en React + Vite.
* **Documentación Técnica Local:**
  * Diccionario de datos: `Novapalma/docs/DATA_DICTIONARY.md`
  * Métodos y clases: `Novapalma/docs/METODOS_Y_CLASES.md`
  * Guía de pruebas: `Novapalma/docs/TESTING_GUIDE.md`

---

## Sesiones Recientes

* **Diciembre 2026 — Instalación desde cero verificada.** La tercera migración incorpora producto, tiquete entero y campos de ruta y liquidación. Las tres migraciones se aplicaron en PostgreSQL 18 vacío. Prisma confirmó que el esquema coincide y pasaron ambas pruebas de integración con PostgreSQL. También se verificó la tercera migración en la base temporal previamente sincronizada. Para viajes históricos sin producto se requiere clasificar el producto antes de completar la actualización.

* **Diciembre 2026 — Límite observado en Render y panel en vivo:** El perfil `./prueba-carga.sh quiebre --live` aumenta la concurrencia por escalones con un máximo planificado de 55 usuarios y muestra las gráficas de k6 en `http://127.0.0.1:5665`. El primer HTTP 429 apareció en el escalón de 35 usuarios y el proceso se detuvo al llegar a 37, con 25 respuestas 429 en 458 solicitudes del escenario (5,45 %). La ejecución completa, incluida la preparación, registró 461 solicitudes a 3,97 solicitudes/s y p50/p95/p99 de 285,81/420,94/606,00 ms. El patrón es consistente con el límite de solicitudes por IP de la API. La capacidad máxima del servidor y de PostgreSQL quedó sin determinar. Evidencia en `reportes/quiebre-20261204-182439-Y7nLQg/`.

* **Diciembre 2026 — Repetición de carga y estrés tras la migración:** k6 ejecutó ambos perfiles contra la API de pruebas en Render. Carga alcanzó 15 usuarios virtuales, 457 solicitudes, 1,93 solicitudes/s y latencias globales p50/p95/p99 de 295,95/457,47/755,99 ms. Las 454 validaciones pasaron y hubo cero errores HTTP. El p95 de consulta fue 424,66 ms y el de registro 500,49 ms. El registro superó en 0,49 ms el umbral de 500 ms y k6 devolvió código 99. Estrés alcanzó 25 usuarios virtuales, 1014 solicitudes, 2,55 solicitudes/s y latencias globales p50/p95/p99 de 291,91/446,01/662,67 ms. Las 1011 validaciones pasaron, hubo cero errores HTTP y no se observó un punto de quiebre en el rango probado. Los reportes HTML, CSV y resúmenes locales quedaron en `reportes/carga-20261204-181156-xswZ5L/` y `reportes/estres-20261204-181554-4hFLaW/`.

* **Diciembre 2026 — Verificación local tras la migración:** Se instalaron k6 2.4.0 y Grafana OSS 13.2.2 en el perfil del usuario. Con Node.js 22 pasaron 74 pruebas del servidor y 11 del cliente, con cobertura de líneas de 85,36 % y 97,91 %, respectivamente. Aplicar las migraciones versionadas sobre una base PostgreSQL 18 vacía dejó `trips` sin la columna `producto`. En la base temporal sincronizada con el esquema Prisma actual pasaron las dos pruebas de integración PostgreSQL y el flujo E2E de Selenium con una cuenta de prueba local. Las corridas de k6 en Render quedaron pendientes de la credencial del operador de pruebas.

* **Diciembre 2026 — Recuperación del entorno tras la migración:** Se restauraron los nombres de los archivos de configuración de la raíz, el servidor y el cliente. Git ignora los tres archivos. La presentación final y los scripts de k6 se recuperaron desde el repositorio. Los reportes originales de k6 no estaban presentes en el nuevo entorno.

* **Diciembre 2026 — Rendimiento en la nube:** Render y Supabase de pruebas ejecutaron el registro y la consulta del tiquete 988307555, con un pago al conductor de $80.000. La corrida de carga alcanzó 15 usuarios, 1,96 solicitudes/s y 0 errores HTTP en 461 peticiones. El p95 fue 408,96 ms para las consultas y 439,88 ms para los registros. El estrés alcanzó 25 usuarios, 2,56 solicitudes/s en toda la corrida y 3,68 en la ventana estable del pico, con 0 errores HTTP en 1022 peticiones. El p95 global fue 429,82 ms y no se observó un punto de quiebre en el rango probado. Los comandos `./prueba-carga.sh`, `./prueba-estres.sh` y `./prueba-carga.sh demo` guardan evidencia de k6. La presentación incluye ambos resultados.

  * Los HTML y CSV de ambas corridas se conservan en `reportes/`. Los scripts guardan ahí las corridas nuevas. Agregar `--live` habilita el panel de k6 en el puerto local 5665.
* **Noviembre 2026 — Verificación E2E local con Chrome:** El flujo de Selenium valida el inicio de sesión, la cookie `HttpOnly`, las respuestas HTTP y los cuatro indicadores del panel contra los datos de viajes. Los fallos devuelven código 1 y el comando admite ventana visible y captura del panel. La contraseña se lee del entorno o se solicita en la terminal.
* **Noviembre 2026 — Suite de Pruebas Automatizadas, Design for Testability y Quality Gate (Coverage ≥ 60%):**
  * **Design for Testability:** Extracción de lógica pura a `server/src/utils/tripCalculations.js`, `financeCalculations.js` y `dateRange.js` (Backend) y `client/src/utils/tripFormUtils.js` y `financeUtils.js` (Frontend). Bypass de `express-rate-limit` en `NODE_ENV === 'test'`.
  * **Pirámide de Pruebas (Vitest + Supertest):** 64 pruebas unitarias Backend (puras, 6 esquemas Zod, middlewares y servicios core con Mocks Stub + Spy sobre `prisma`/`tx` y `auditService.logAudit`), 11 pruebas unitarias Frontend, 10 pruebas de integración HTTP (`http-routes.test.js`) y suite de integración contra PostgreSQL real (`db.integration.test.js`).
  * **Cobertura y Automatización:** Quality Gate ≥ 60% superado (**85.36% líneas / 79.66% ramas en Backend**; **97.91% líneas en Frontend utils**), script unificado `./run-tests.sh`, skill `.agents/skills/novapalma-testing/SKILL.md` y documentación en `TESTING.md`.
* **Octubre 2026 — Remediación y Hardening de Seguridad de Backend (C1–C7):**
  * **C1/C2:** Mitigación de Mass Assignment en middleware Zod (`req.body = schema.parse(...)`), esquemas con `.strict()` en viajes, vehículos, conductores, tarifas y usuarios. Separación del endpoint de autoservicio de perfil (`updateOwnProfile`) desacoplado de privilegios de administrador.
  * **C3:** Verificación estricta de token con `HS256`, consulta de usuario y rol fresco desde BD en cada petición autenticada, y revocación automática de sesiones ante cambios de rol, desactivación de cuenta o actualización de credenciales.
  * **C5/C6:** Hardening de `trust proxy` acotado por variables de entorno, extracción segura de IP contra spoofing, logout atómico con verificación estricta de firma y limpieza de cookies con directivas de seguridad completas.
  * **C4/C7:** Prevención de race conditions y lost updates mediante `FOR UPDATE` en transacciones ACID con raw queries en Prisma (`updateTrip`, `deleteTrip`, `updateUser`, `updateVehicle`, `updateDriver`), y serialización del quórum mínimo de administradores.
* **Octubre 2026 — Remediación de Lógica de Negocio (Sesión 1: BL-01 a BL-04):**
  * **BL-01:** Normalización estricta de `correo` (`.trim().toLowerCase()`) en esquemas Zod (`user.schema.js`) y capa de servicios (`user.service.js`, `auth.service.js`), y validación de `deletedAt: null` en `login`, evitando cuentas bloqueadas por mayúsculas.
  * **BL-02:** Restricción RBAC (`adminMiddleware`) en `PUT /api/viajes/:id` (`trip.routes.js`), alineando el backend con la política de solo administradores de `Trips.jsx`.
  * **BL-03:** Bloqueo de reactivación y sobrescritura implícita de vehículos/conductores inactivos en `POST /api/vehiculos` y `POST /api/conductores`, y restricción de `includeDeleted=true` exclusivamente al rol `ADMIN`.
  * **BL-04:** Corrección del rango mensual en `dashboard.routes.js` empleando `Date.UTC` para incluir los viajes registrados el día 1 de cada mes sin desfase por zona horaria (`UTC-5`).
* **Octubre 2026 — Remediación de Lógica de Negocio (Sesión 2: BL-05 a BL-08):**
  * **BL-05:** Límite máximo de `porcentajeConductor` acotado a `100%` en `trip.schema.js`, `trip.service.js` y `Trips.jsx`, con redondeo a 2 decimales en `calculateConductorPay`.
  * **BL-06:** Validación de vehículo y conductor activos (`activo: true` y `deletedAt: null`) al reasignar `vehicleId` o `driverId` durante `updateTrip`.
  * **BL-07:** Sincronización forzada en `createTrip`, `updateTrip` y `finance.routes.js` para anular `consumoAcpm`, `valorAcpm` y `valorFerry` cuando `usoAcpm` o `usoFerry` sean `false`.
  * **BL-08:** Sincronización del invariante `activo <-> deletedAt` en `updateVehicle` y `updateDriver`, habilitando la reactivación segura de registros dados de baja por el administrador.
* **Octubre 2026 — Remediación de Lógica de Negocio (Sesión 3: BL-09 a BL-12):**
  * **BL-09:** Centralización de tarifas y parámetros por defecto del sistema mediante el endpoint `/api/configuracion` (`settings.routes.js`, `rate-tariff.schema.js`) persistido y auditado en PostgreSQL, sincronizado automáticamente en `Settings.jsx` y `Trips.jsx`.
  * **BL-10:** Restricción de fechas futuras y límite físico de `tonelaje` (`<= 60` Ton) y `capacidad` (`<= 60` Ton) en `trip.schema.js`, `vehicle.schema.js` y `Trips.jsx`.
  * **BL-11:** Bloqueo de asignación de viajes a vehículos en estado `MANTENIMIENTO` en `validateActiveVehicle` (`trip.service.js`) y en `Trips.jsx`, e incorporación del selector de `estado` operativo en `Vehicles.jsx`.
  * **BL-12:** Verificación obligatoria de `currentPassword` al actualizar contraseña en `PUT /api/auth/perfil` (`auth.schema.js`, `user.service.js`, `Settings.jsx`), preservando activa la sesión actual mientras se revocan las demás sesiones.
* **Octubre 2026 — Remediación de Lógica de Negocio (Sesión 4: BL-13 a BL-15):**
  * **BL-13:** Validación estricta de formato/rango de fechas y redondeo aritmético a 2/3 decimales en `/api/finanzas/report` (`finance.routes.js`), corrección del cierre léxico en `handleReset` de `Finance.jsx`, y sincronización de `displayedStats` y `exportToExcel` con `filteredTrips` y flags `usoAcpm`/`usoFerry`.
  * **BL-14:** Unificación de validaciones de `cedula` (6 a 20 dígitos) y `telefono` (7 a 15 dígitos) entre `Drivers.jsx` y `driver.schema.js`.
  * **BL-15:** Propagación de metadatos forenses (`ipAddress` y `userAgent`) desde los controladores hacia todos los servicios CRUD (`trip`, `vehicle`, `driver`, `user`), snapshots simétricos de viajes en `audit_logs`, y limpieza automática de `refresh_tokens` expirados/revocados al iniciar sesión. Módulo de red (`network.js`) para resolver la IP pública real del cliente saltando los proxies internos de Render (`10.x.x.x`).
* **Octubre 2026 — Optimización de rendimiento (paginación):**
  * `GET /api/viajes` acepta `page`, `limit` (máx. 100) y `search` y devuelve `{ data, pagination }` con `count` + `findMany` en paralelo (`getTripsPaginated`); sin parámetros mantiene el comportamiento anterior (el Dashboard aún lo usa para sus gráficas).
  * `Trips.jsx`: paginación del lado del servidor con búsqueda *debounced* (350 ms) y selector de tamaño de página. `Vehicles.jsx` y `Drivers.jsx`: paginación en cliente (10 por página).
* **Octubre 2026 — Renovación Visual de Identidad Agroindustrial y Póster Digital (`client` & `landing`):**
  * **Sistema de Diseño (`index.css`):** Paleta de identidad palmicultora (`--primary: #0d6e47`, `--accent: #10b981`, `--accent-amber: #d97706`) con soporte dual modo claro/oscuro, tipografía `Plus Jakarta Sans` + `Inter` + `JetBrains Mono` (`tabular-nums`) para precisión numérica en báscula, tiquetes (`.ticket-badge`), placas vehiculares (`.plate-badge`) y tarjetas ejecutivas (`.kpi-card`).
  * **Componentes y Vistas (`Layout.jsx`, `Login.jsx`, `Dashboard.jsx`, `Trips.jsx`, `Vehicles.jsx`, `Drivers.jsx`, `Finance.jsx`):** Sidebar jerárquico con logotipo institucional y avatar de iniciales, encabezado dinámico contextual por ruta, gráficas SVG adaptativas a modo oscuro, botones de acción `.action-icon-btn` y preservación estricta de selectores E2E de Selenium y reglas `@media print`.
  * **Landing Page & Póster Digital (`landing/`):** Dossier técnico de estilo editorial (Swiss Grid) para la XV Feria de Emprendimiento UPC Emprende con ficha académica del proyecto, calculadora interactiva de liquidación real de fletes (`weightTons × pricePerTon` y vista de transacción ACID en PostgreSQL) y generador automatizado de afiche con código QR (`generate_flyer.py`).

---

## Tareas y Próximos Pasos

- [x] Corrección de condiciones de carrera y mass assignment en backend.
- [x] Remediación integral de vulnerabilidades de lógica de negocio (BL-01 a BL-15).
- [ ] Revisión de migraciones Prisma y pools de conexión con `@prisma/adapter-pg`.
- [ ] Mantenimiento de suites E2E con Selenium WebDriver.
