<p align="center">
  <table>
    <tr>
      <td align="center" bgcolor="#202B45" style="padding:32px 48px; border-radius:12px;">
        <img src="src/assets/logoTico.png" alt="TICO" width="200" />
      </td>
    </tr>
  </table>
</p>

<h1 align="center">TICO — Frontend</h1>

<p align="center">
  Sistema de gestión de tickets de soporte para CoHispania
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/MUI-v9-007FFF?style=for-the-badge&logo=mui&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/React_Router-v7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white" />
  <img src="https://img.shields.io/badge/Axios-1.x-5A29E4?style=for-the-badge&logo=axios&logoColor=white" />
</p>

---

## 📖 Sobre el proyecto

**TICO** (Tickets CoHispania) es una aplicación web interna para la gestión de tickets de soporte IT de CoHispania. Los empleados crean y hacen seguimiento de sus tickets, mientras que los administradores los gestionan, asignan, priorizan y cierran — todo en una interfaz clara y responsiva.

El proyecto fue desarrollado como proyecto final de bootcamp siguiendo un flujo de trabajo profesional con **React 19**, **MUI v9**, **React Router v7** y **autenticación con cookie de sesión y control de acceso por rol**.

La aplicación consume una API REST en Spring Boot ([ver README Backend](../tico_backEnd/README.md)).

### 🎯 Objetivos del proyecto

- Construir una SPA completa con React 19 y React Router v7
- Consumir una API REST con Axios e interceptores centralizados (cookie de sesión y CSRF)
- Implementar autenticación con cookie HttpOnly y un contexto que lee el usuario de `/api/auth/me`
- Gestionar la UI por rol (ADMIN vs EMPLOYEE) con rutas protegidas
- Aplicar un sistema de diseño consistente con MUI v9 y un tema personalizado (colores corporativos de CoHispania)
- Paginar los tickets en el servidor: solo se carga la página visible

---

## ✨ Funcionalidades principales

- 🔐 **Autenticación con cookie de sesión** — login, sesión persistente via cookie HttpOnly y `/api/auth/me`
- 🔑 **Control de acceso por rol** — ADMIN y EMPLOYEE con vistas y rutas diferenciadas
- ✉️ **Activación de cuenta** — página de activación con código recibido por email
- 🔒 **Reseteo de contraseña** — flujo completo de recuperación desde el login
- 🎫 **Mis tickets** — vista con dos tablas (activos y cerrados) paginadas en el servidor, con búsqueda, orden y contadores sobre todos los tickets
- 📋 **Todos los tickets** — vista global paginada para el ADMIN
- 🔎 **Detalle de ticket** — panel completo con historial de mensajes, estado, prioridad, etiquetas y acciones del admin
- 💬 **Mensajería interna** — envío y recepción de mensajes en el hilo del ticket
- 🔔 **Notificaciones** — campana en la topbar con contador y marcado como leídas
- 🏷️ **Gestión de etiquetas** — CRUD completo de etiquetas con colores personalizados (ADMIN)
- 👥 **Gestión de usuarios** — crear, editar, activar/desactivar empleados y admins (ADMIN)
- 🛡️ **Rutas protegidas** — públicas / autenticadas / restringidas por rol
- 📱 **Diseño responsivo** — tarjetas adaptadas a móvil en la vista de tickets

---

## 🛠️ Tecnologías

| Tecnología               | Uso                                              |
| ------------------------ | ------------------------------------------------ |
| React 19                 | Biblioteca UI, componentes funcionales y hooks   |
| React Router DOM v7      | SPA routing con rutas públicas y protegidas      |
| MUI v9 + Emotion         | Biblioteca de componentes con tema personalizado |
| notistack                | Toast notifications (snackbars)                  |
| react-colorful           | Color picker para etiquetas                      |
| Axios                    | Cliente HTTP con interceptores (cookie y CSRF)   |
| Vite 8                   | Servidor de desarrollo y bundler de producción   |
| Vitest + Testing Library | Tests unitarios y de componentes                 |
| ESLint                   | Calidad y consistencia del código                |

---

## 📁 Estructura del proyecto

<details>
<summary><strong>Haz clic para expandir la estructura completa</strong></summary>

```
index.html                             → Plantilla HTML (raíz del repositorio)
Dockerfile                             → Imagen multi-etapa: build con Node y servidor nginx
.dockerignore                          → Archivos excluidos del contexto de build de Docker
nginx/default.conf.template            → Configuración de nginx (fallback del router, caché y cabeceras de seguridad)
src/
│
├── components/
│   ├── auth/                        # Formularios de autenticación
│   │   ├── AuthCodeForm.jsx           → Formulario de código de activación
│   │   └── CodeInputs.jsx             → Inputs individuales para el código
│   │
│   ├── common/                      # Componentes reutilizables globales
│   │   ├── AppModal.jsx               → Modal genérico
│   │   ├── AuthPageLayout.jsx         → Layout para páginas públicas
│   │   ├── BreadcrumbItem.jsx         → Migas de pan
│   │   ├── DataTable.jsx              → Tabla de datos genérica
│   │   ├── EnumChip.jsx               → Chip para enums (estado, prioridad)
│   │   ├── InfiniteScrollFooter.jsx   → Footer de carga para scroll infinito
│   │   ├── LabelChip.jsx              → Chip de etiqueta con color
│   │   ├── LoadError.jsx              → Mensaje de error de carga con botón de reintentar
│   │   ├── LoadingScreen.jsx          → Pantalla de carga global
│   │   ├── PageHeader.jsx             → Cabecera de página
│   │   ├── TableToolbar.jsx           → Barra de herramientas de tabla
│   │   ├── TicoLogo.jsx               → Logo de la app
│   │   └── UserAvatar.jsx             → Avatar con iniciales
│   │
│   ├── detailTicket/                # Componentes del detalle de ticket
│   │   ├── AssignAdminPanel.jsx       → Panel para asignar admin
│   │   ├── PriorityAndLabelsPanel.jsx → Panel de prioridad y etiquetas
│   │   ├── StatusActionsPanel.jsx     → Panel de cambio de estado y cierre
│   │   ├── TicketClosingMessage.jsx   → Mensaje de cierre del ticket
│   │   ├── TicketDescription.jsx      → Descripción del ticket
│   │   ├── TicketHistory.jsx          → Historial de mensajes
│   │   ├── TicketResponseBox.jsx      → Caja de respuesta
│   │   └── TicketSidebar.jsx          → Sidebar con metadatos del ticket
│   │
│   ├── labels/                      # Gestión de etiquetas
│   │   ├── CreateLabelModal.jsx
│   │   ├── EditLabelModal.jsx
│   │   ├── LabelActionsCell.jsx       → Celda de acciones de una etiqueta
│   │   ├── LabelCardMobile.jsx        → Tarjeta de etiqueta en móvil
│   │   ├── LabelForm.jsx
│   │   └── LabelTable.jsx
│   │
│   ├── layout/                      # Layout de la aplicación
│   │   ├── Navbar.jsx                 → Menú lateral (ítems por rol)
│   │   └── TopBar.jsx                 → Barra superior con campana de notificaciones
│   │
│   ├── login/                       # Componentes de login
│   │   ├── ForgotPasswordModal.jsx    → Modal de recuperación de contraseña
│   │   ├── LoginBrand.jsx             → Panel de marca (logo + colores)
│   │   └── LoginForm.jsx              → Formulario de login
│   │
│   ├── modals/                      # Modales de confirmación
│   │   ├── AlertModal.jsx
│   │   ├── CloseTicketModal.jsx       → Modal de cierre con mensaje
│   │   └── ConfirmModal.jsx
│   │
│   ├── myTickets/                   # Vista de tickets del empleado
│   │   ├── LatestDateInfo.jsx         → Fecha del último evento
│   │   ├── StatCards.jsx              → Tarjetas de estadísticas por estado
│   │   ├── TicketCardMobile.jsx       → Tarjeta de ticket en móvil
│   │   ├── TicketLabels.jsx           → Etiquetas en la fila de ticket
│   │   └── TicketTable.jsx            → Tabla de tickets
│   │
│   ├── tickets/                     # Creación de tickets
│   │   └── CreateTicketForm.jsx       → Formulario de nuevo ticket
│   │
│   └── users/                       # Gestión de usuarios (ADMIN)
│       ├── CreateUserModal.jsx
│       ├── DeactivateUserModal.jsx    → Modal de desactivación con reasignación de tickets
│       ├── EditUserModal.jsx
│       ├── UserCardMobile.jsx         → Tarjeta de usuario en móvil
│       ├── UserForm.jsx
│       └── UsersTable.jsx
│
├── context/                         # Gestión del estado de autenticación
│   ├── authContext.js                 → createContext
│   ├── AuthContext.jsx                → Provider (user, loading, login, logout)
│   └── useAuth.js                     → Hook para acceder al contexto
│
├── hooks/                           # Custom hooks
│   ├── useInfiniteScroll.js           → Scroll infinito genérico
│   ├── useLabelForm.js                → Estado del formulario de etiquetas
│   ├── useLabels.js                   → Carga y gestión de etiquetas
│   ├── useProgressiveFetch.js         → Carga progresiva de datos paginados (usuarios, etiquetas) y carga de una página del servidor (`useServerFetch`, tickets)
│   ├── useTicketAttributes.js         → Atributos de ticket (estado, prioridad, admins)
│   └── useUsers.js                    → Carga y gestión de usuarios
│
├── pages/                           # Componentes de página (uno por ruta)
│   ├── ActivationPage.jsx             → Activación de cuenta por código
│   ├── DetailTicketPage.jsx           → Detalle completo de un ticket
│   ├── ErrorPage.jsx                  → Página de error de ruta («Algo ha salido mal»)
│   ├── LabelsPage.jsx                 → Gestión de etiquetas (ADMIN)
│   ├── LoginPage.jsx                  → Login
│   ├── MyTickets.jsx                  → Vista de tickets (employee / admin)
│   ├── NotFoundPage.jsx               → Página no encontrada
│   ├── ResetPasswordPage.jsx          → Reseteo de contraseña
│   ├── TicketPage.jsx                 → Creación de nuevo ticket
│   └── UsersPage.jsx                  → Gestión de usuarios (ADMIN)
│
├── routes/                          # Configuración de rutas
│   ├── router.jsx                     → Todas las definiciones de rutas
│   ├── ProtectedRoute.jsx             → Requiere autenticación
│   ├── ProtectedLayout.jsx            → Layout wrapper para páginas autenticadas
│   └── RoleRoute.jsx                  → Restringe rutas a un rol específico
│
├── services/                        # Capa de comunicación con la API
│   ├── api.js                         → Instancia Axios + cookie + CSRF + manejo de 401
│   ├── authService.js                 → Login
│   ├── labelService.js                → CRUD etiquetas
│   ├── notificationService.js         → Notificaciones
│   ├── ticketMessageService.js        → Mensajes de ticket
│   ├── ticketService.js               → CRUD tickets + acciones
│   └── userService.js                 → CRUD usuarios
│
├── styles/
│   └── theme.js                       → Tema MUI (colores, tipografía, overrides de componentes)
│
├── utils/
│   ├── enums.js                       → Etiquetas y colores de enums (estado, prioridad) y etiquetas de rol (ROLE_CONFIG: Administrador / Empleado)
│   ├── formatDate.js                  → Formateo de fechas en es-ES: formatDate (dd/mm/aaaa) y formatDateTime (dd/mm/aaaa HH:mm)
│   ├── formatTime.js                  → Formateo de horas
│   ├── getContrastText.js             → Color de texto sobre fondo dinámico
│   ├── getInitials.js                 → Iniciales para avatares
│   └── userHelpers.js                 → Utilidades de usuario (getRole)
│
├── App.jsx                            → Componente raíz (RouterProvider)
├── main.jsx                           → Punto de entrada (providers + render)
└── setupTests.js                      → Configuración global de los tests (Vitest)
```

> Los componentes están organizados **por funcionalidad** (tickets, etiquetas, usuarios, layout) para mantener el código relacionado agrupado y fácil de navegar.

---

Selección representativa de los archivos de `src/tests/`:

```
src/tests/
│
├── AlertModal.test.jsx                → Modal de alerta genérico
├── AppModal.test.jsx                  → Modal genérico reutilizable
├── AuthCodeForm.test.jsx              → Formulario de código de activación de cuenta
├── AuthContext.test.jsx               → AuthProvider: carga con /me, login, logout y logout entre pestañas
├── ConfirmModal.test.jsx              → Modal de confirmación de acciones
├── CreateTicketForm.test.jsx          → Formulario de creación de ticket (unit)
├── EnumChip.test.jsx                  → Chip de enum (estado y prioridad de ticket)
├── ForgotPasswordModal.test.jsx       → Modal de recuperación de contraseña
├── LabelChip.test.jsx                 → Chip de etiqueta con color dinámico
├── LoginForm.test.jsx                 → Formulario de login (unit)
├── LoginPage.test.jsx                 → Aviso «Tu sesión ha caducado.» en /login?expired=1
├── Navbar.test.jsx                    → Barra de navegación lateral (unit)
├── ProtectedRoute.test.jsx            → Redirección sin usuario y estado de carga (unit)
├── RoleRoute.test.jsx                 → Restricción por rol (unit)
├── StatCards.test.jsx                 → Tarjetas de estadísticas por estado de ticket
├── UserAvatar.test.jsx                → Avatar con iniciales de usuario
├── Utils.test.jsx                     → Utilidades: formatDate, formatDateTime, formatTime, getInitials, getContrastText, ROLE_CONFIG
├── api.test.js                        → Instancia Axios: cookie, cabecera CSRF e interceptor 401 (`expired=1`, páginas públicas)
├── jsdom.test.js                      → Verificación del entorno JSDOM (setup de Vitest)
│
└── integration/                       → Tests de integración (componentes reales + MSW + AuthProvider real)
    ├── AuthProtection.integration.test.jsx    → ProtectedRoute y RoleRoute con AuthProvider real
    ├── CreateTicketFlow.integration.test.jsx  → Flujo completo de creación de ticket con API simulada
    ├── LoginFlow.integration.test.jsx         → Flujo de login por rol, errores de API y navegación
    └── NavbarAuth.integration.test.jsx        → Navbar adaptada al rol (ADMIN vs EMPLOYEE) y logout
```

</details>

---

## 🚀 Instalación y configuración

### Requisitos previos

- **Node.js 22.12.0** (versión recomendada, fijada en `.nvmrc`; con nvm: `nvm install` y `nvm use`). El mínimo admitido es **20.19.0** (`engines.node` de `package.json`).
- **npm 10** o superior (incluido con Node 20 y 22)
- El **Backend** corriendo en `http://localhost:8080` ([ver README Backend](../tico_backEnd/README.md))

### Pasos

1. **Clonar el repositorio**

```bash
git clone <url-del-repositorio>
cd tico_frontEnd
```

2. **Instalar dependencias**

```bash
npm install
```

3. **Configurar las variables de entorno**

```bash
cp .env.example .env
```

El archivo `.env.example` ya contiene el valor por defecto:

```env
# .env
VITE_API_URL=http://localhost:8080
```

4. **Iniciar el servidor de desarrollo**

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`.

---

## 🧪 Tests

El proyecto cuenta con tests en `src/tests/`, organizados en dos niveles:

| Nivel       | Herramientas                                        | Qué prueban                                                     |
| ----------- | --------------------------------------------------- | --------------------------------------------------------------- |
| Unitarios   | Vitest + Testing Library                            | Componentes en aislamiento con props y estado controlados       |
| Integración | Vitest + Testing Library + MSW (`msw/node`) + React Router | Flujos completos de usuario con API simulada y navegación real  |

```bash
npm run test            # Ejecutar todos los tests
npm run test:ui         # Interfaz gráfica de Vitest
npm run test:coverage   # Informe de cobertura
```

### Tests de integración

Los tests de integración montan componentes reales junto con el `AuthProvider` auténtico (que lee el usuario de `/me`), `MemoryRouter` de React Router y **MSW** (`msw/node`) para interceptar las peticiones a la API (incluidas `/me`, `/csrf` y `/logout`) sin necesitar el backend. Verifican flujos completos de usuario, incluyendo navegación entre rutas y la cabecera CSRF.

| Archivo                                         | Qué verifica                                                                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LoginFlow.integration.test.jsx`                | Login ADMIN navega a `/all-tickets` sin guardar token ni usuario en `localStorage`; EMPLOYEE navega a `/my-tickets`; credenciales incorrectas muestran error y no navegan; error 500 muestra mensaje genérico |
| `AuthProtection.integration.test.jsx`           | Si `/me` devuelve 401, `ProtectedRoute` redirige a `/login`; con sesión válida muestra el contenido protegido y mientras `/me` está pendiente no muestra nada; `RoleRoute` con rol ADMIN permite el acceso; con rol EMPLOYEE redirige a `/my-tickets` |
| `CreateTicketFlow.integration.test.jsx`         | Las etiquetas activas se cargan desde la API y se muestran en el selector; el formulario completo enviado correctamente navega a `/my-tickets`; si la API devuelve 500, el formulario no navega |
| `NavbarAuth.integration.test.jsx`               | EMPLOYEE ve sus ítems (Mis tickets, Nuevo ticket) y no los exclusivos de admin; ADMIN ve Todos los tickets, Usuarios y Etiquetas y no el botón Nuevo ticket; el logout envía `POST /api/auth/logout` con la cabecera CSRF y lleva a `/login`, incluso si el servidor falla |

---

## 📜 Scripts disponibles

| Comando                 | Descripción                                   |
| ----------------------- | --------------------------------------------- |
| `npm run dev`           | Iniciar servidor de desarrollo con hot reload |
| `npm run build`         | Compilar para producción                      |
| `npm run preview`       | Previsualizar el build de producción          |
| `npm run lint`          | Verificar calidad de código con ESLint        |
| `npm run test`          | Ejecutar tests con Vitest                     |
| `npm run test:ui`       | Ejecutar tests con interfaz gráfica           |
| `npm run test:coverage` | Ejecutar tests con informe de cobertura       |
| `docker build --build-arg VITE_API_URL=<url-api> -t tico-front .` | Construir la imagen Docker |
| `docker run -p 8080:80 tico-front` | Ejecutar la imagen en `http://localhost:8080` |

---

## ✅ Integración continua (CI)

El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml), llamado **CI**, se ejecuta en cada pull request (hacia cualquier rama base). Usa la versión de Node de `.nvmrc` y ejecuta, en este orden:

1. **Instalación**: `npm ci`
2. **Lint**: `npm run lint`
3. **Tests**: `npm test -- --run` (una sola ejecución, sin modo watch)
4. **Build**: `npm run build`

Si un paso falla, los siguientes no se ejecutan y el pull request queda marcado como fallido. Para comprobarlo en local antes de subir los cambios:

```bash
npm ci
npm run lint
npm test -- --run
npm run build
```

El workflow solo comprueba el código: no despliega la aplicación. Para impedir el merge con checks fallidos, se puede marcar **CI** como obligatorio en las reglas de protección de ramas de GitHub.

---

## 🚀 Despliegue

El frontend se puede desplegar en Render (Static Site) o con Docker. Ambas opciones son
equivalentes: elige la que encaje con tu infraestructura.

### Despliegue en Render

Una opción es desplegarlo como **Static Site**. El [backend](https://github.com/TicoFemcoders/tico_backEnd)
incluye un `render.yaml` (Blueprint) que crea la base de datos, el backend y este frontend
(referenciando este repo) en un solo paso — es la vía recomendada, ver su README, sección
"Despliegue en Render".

Para desplegarlo manualmente en su lugar:

1. **New → Static Site** en el dashboard de Render → conecta este repositorio.
2. **Build Command**: `npm ci && npm run build`
3. **Publish Directory**: `dist`
4. Variable de entorno **`VITE_API_URL`**: URL pública del backend en Render (p.ej.
   `https://tico-backend.onrender.com`). Vite la incrusta en el build, así que hay que
   volver a desplegar si cambia.
5. Añade una regla de *rewrite* para que las rutas de React Router funcionen al refrescar o
   entrar directamente en una URL como `/tickets`: **Redirects/Rewrites** → origen `/*`,
   destino `/index.html`, tipo `Rewrite`.

### Despliegue con Docker

La imagen (`Dockerfile`) compila la app con Node 22.12.0 y la sirve con nginx en el puerto 80.

```bash
docker build --build-arg VITE_API_URL=https://api.example.com -t tico-front .
docker run -p 8080:80 tico-front
```

La aplicación queda disponible en `http://localhost:8080`.

- `VITE_API_URL` es un argumento de **build**: Vite la incrusta en el JavaScript y el mismo
  valor (solo esquema, host y puerto) se usa en `connect-src` de la política CSP. Para cambiar
  la dirección de la API hay que **reconstruir la imagen**; no se puede cambiar al arrancar el contenedor.
- nginx (`nginx/default.conf.template`) devuelve `index.html` en cualquier ruta de la app, así que
  abrir o recargar `/my-tickets` funciona; un archivo con extensión que no existe (p. ej.
  `/assets/x.js`) devuelve `404`.
- Todas las respuestas llevan `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y una
  `Content-Security-Policy` que limita los scripts a `'self'`.
- `.dockerignore` deja fuera `node_modules`, `dist`, `.git` y los archivos `.env*`.

---

## 🗺️ Rutas de la aplicación

| Ruta                 | Página                | Acceso         |
| -------------------- | --------------------- | -------------- |
| `/login`             | Login                 | 🌐 Público     |
| `/activation`        | Activación de cuenta  | 🌐 Público     |
| `/reset-password`    | Reseteo de contraseña | 🌐 Público     |
| `/my-tickets`        | Mis tickets           | 🔒 Autenticado |
| `/tickets`           | Crear nuevo ticket    | 🔒 Autenticado |
| `/detail-ticket/:id` | Detalle de ticket     | 🔒 Autenticado |
| `/all-tickets`       | Todos los tickets     | 👑 ADMIN       |
| `/assigned`          | Mis tickets asignados | 👑 ADMIN       |
| `/users`             | Gestión de usuarios   | 👑 ADMIN       |
| `/labels`            | Gestión de etiquetas  | 👑 ADMIN       |
| `*` (cualquier otra) | Página no encontrada  | 🌐 Público     |

`/` redirige a `/login`. Un usuario con sesión iniciada que abre `/login` es redirigido a su
inicio (`/all-tickets` si es ADMIN, `/my-tickets` en otro caso). Un error de renderizado, de
_loader_ o de _action_ en cualquier ruta muestra la página "Algo ha salido mal" con un botón
para recargar.

---

## 🔗 Conexión con el backend

<details>
<summary><strong>Configuración Axios y servicios</strong></summary>

El frontend se comunica con la API REST mediante **Axios**. La URL base se configura mediante `VITE_API_URL`.

La sesión viaja en una cookie HttpOnly (`withCredentials: true`) y un **interceptor de request** en `api.js` añade la cabecera `X-CSRF-TOKEN` a las peticiones POST, PUT, PATCH y DELETE. Ante una respuesta `401` (salvo en `/login` y `/api/auth/me`), el interceptor redirige a `/login?expired=1`, que muestra «Tu sesión ha caducado.»; no redirige en `/activation`, `/reset-password` ni en las peticiones a `/api/activation/` y `/api/auth/password/`. Un logout se propaga a las otras pestañas con un `BroadcastChannel`.

Todas las funciones de servicio usan `async/await` y devuelven el cuerpo de la respuesta (nunca la respuesta de Axios). Las listas paginadas devuelven el array `content` (excepto `getMyTickets`, `getAssignedTickets` y `getAllTickets`, que reciben un objeto de parámetros y devuelven la página completa con `totalElements`), y `authService.login` devuelve `{ user }`.

| Servicio                  | Descripción                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `authService.js`          | Login, usuario actual (`/me`), logout, activación y restablecimiento de contraseña        |
| `ticketService.js`        | CRUD completo de tickets + acciones (asignar, cerrar, reabrir, etiquetas); cada cambio envía la `version` cargada y un 409 significa que el ticket ha cambiado |
| `ticketMessageService.js` | Mensajes de un ticket                                                                     |
| `labelService.js`         | CRUD etiquetas                                                                            |
| `userService.js`          | Crear, listar, editar, activar/desactivar usuarios                                        |
| `notificationService.js`  | Notificaciones: listar, marcar como leídas                                                |

</details>

---

## 🔐 Autenticación y autorización

El estado de autenticación se gestiona con un **React Context** (`AuthContext`):

- La sesión vive en una cookie HttpOnly que pone el backend en `POST /login`; el frontend nunca la lee (`withCredentials: true`). No se guarda ningún token ni usuario en `localStorage`.
- Al cargar la app, el contexto llama a `GET /api/auth/me` para obtener el usuario (`id`, `name`, `email`, `roles`); mientras responde, las rutas protegidas no muestran nada ni redirigen.
- `ProtectedRoute` redirige a los usuarios no autenticados a `/login`.
- `RoleRoute` restringe el acceso a las páginas exclusivas de ADMIN (usuarios, etiquetas, todos los tickets, tickets asignados).
- `Navbar` adapta sus ítems de menú en función del rol del usuario.
- `api.js` envía `X-CSRF-TOKEN` (obtenido de `GET /api/auth/csrf` y guardado solo en memoria) en cada POST, PUT, PATCH y DELETE, salvo login, activación y restablecimiento de contraseña, y redirige a `/login?expired=1` ante un `401` (salvo en páginas públicas).
- El logout llama a `POST /api/auth/logout` y limpia el usuario local aunque la llamada falle; en ese caso se muestra un aviso de que la sesión del servidor puede seguir activa, con un botón para reintentar.

---

## 🎨 Sistema de diseño

El tema está centralizado en `src/styles/theme.js`:

- **Color primario:** naranja `#f28a2e` (CoHispania)
- **Color secundario:** azul marino `#202B45` (CoHispania)
- **Fuente:** Inter, escala compacta (body a 13px)
- Todos los overrides de componentes MUI están en `theme.js` — extender allí, no con estilos inline

---

## 👥 Equipo

| Rol           | Nombre                  | GitHub                                                   | LinkedIn                                                         |
| ------------- | ----------------------- | -------------------------------------------------------- | ---------------------------------------------------------------- |
| Product Owner | Leonela Rivas           | [@Leonela88](https://github.com/Leonela88)               | [LinkedIn](https://www.linkedin.com/in/leonela-rivas-28a706246/) |
| Scrum Master  | Ingrid Lopez            | [@Nuclea88](https://github.com/Nuclea88)                 | [LinkedIn](https://www.linkedin.com/in/ingrid-lopez-poveda/)     |
| Developer     | Anna Costa              | [@annahico](https://github.com/annahico)                 | [LinkedIn](https://www.linkedin.com/in/annahico/)                |
| Developer     | Maria Jose Ozta         | [@majoz-t](https://github.com/majoz-t)                   | [LinkedIn](https://www.linkedin.com/in/maria-jose-ozta)          |
| Developer     | Sukaina Hadani          | [@sukisu91-alt](https://github.com/sukisu91-alt)         | [LinkedIn](https://www.linkedin.com/in/sukaina-hadani-97161b394) |
| Developer     | Marie-Charlotte Doulcet | [@Charlottedoulcet](https://github.com/Charlottedoulcet) | [LinkedIn](https://www.linkedin.com/in/marie-charlottedoulcet/)  |

> 💙 Proyecto desarrollado durante el **FemCoders Bootcamp — 7 al 29 de abril de 2026**

---

## 🌱 Posibles mejoras futuras

- 📎 **Adjuntos en tickets** — permitir adjuntar archivos o capturas de pantalla al crear un ticket
- 📊 **Dashboard empleado** — estadísticas propias (tickets abiertos, cerrados, tiempo medio de resolución)
- 🌗 **Modo oscuro / claro** — toggle de tema
