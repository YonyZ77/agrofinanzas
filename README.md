# Agrofinanzas — Sistema de Gestión de Créditos y Cobranza Digital

Aplicación web **mobile-first** diseñada para la administración integral de carteras de clientes, ventas a crédito, garantes, seguimiento de cuotas en campo y reportes financieros con cierre de caja en Guaraníes (`Gs.`).

---

## Características Principales

- **Dashboard Ejecutivo:** Indicadores en tiempo real de recaudación histórica, saldo pendiente en calle, ganancia neta acumulada, últimos pagos y mayores deudores.
- **Cartera de Clientes (`/clientes`):**
  - Alta, edición, archivado y consulta de fichas con fotos de cédula (frente/dorso) y domicilio.
  - Búsqueda optimizada **server-side con debounce (350 ms)** por nombre, Cédula de Identidad (CI), teléfono, dirección o barrio.
  - Filtros rápidos por estado (*Activos con saldo*, *Al día*, *Total clientes*), aviso de cumpleaños y acceso a **Posibles Inforconf (+90d)**.
  - Contacto directo por **WhatsApp** sin necesidad de agendar el número.
- **Ventas y Cobranzas (`/cobranzas`):** Creación de ventas al contado o financiadas (ciclos diario, semanal, quincenal y mensual), cálculo automático de cuotas y ganancia estimada, y registro rápido de cobros parciales o liquidación total.
- **Agenda y Calendario de Cobranza (`/calendario`):** Detección automática de cuotas vencidas (con días de mora), cobros programados para hoy, próximos 7 días, calendario mensual interactivo y recordatorios pre-redactados por WhatsApp.
- **Reportes, Analytics y Cierre de Caja (`/reportes`):**
  - Gráficos interactivos de evolución mensual (*Vendido vs. Cobrado*) y mejores días de recaudación.
  - Ranking de rentabilidad y margen neto por producto.
  - Auditoría de caja por rango de fechas con exportación directa a **Excel (CSV)**.
- **Backups Automáticos Diarios (GitHub Actions):** Workflow programado todos los días a las **03:00 AM (hora de Paraguay / 06:00 UTC)** que genera un `pg_dump` de la base de datos y descarga el bucket completo de imágenes de Supabase Storage en un archivo `.tar.gz`, manteniendo además el proyecto activo en el plan gratuito.
- **Interfaz Mobile-First:** Diseño adaptativo con tarjetas táctiles y modales tipo *Bottom Sheet* en teléfonos móviles, además de vistas tabulares completas en escritorio.

---

## Stack Tecnológico

- **Frontend & Backend:** Next.js 16 (App Router, Turbopack), React, TypeScript
- **Estilos & Visualización:** Tailwind CSS v4, Lucide Icons, Recharts
- **Base de Datos & Storage:** PostgreSQL (Supabase), Prisma ORM y Supabase Storage
- **Automatización:** GitHub Actions (`scripts/backup-storage.mjs` + `.github/workflows/backup-agrofinanzas.yml`)
- **Seguridad:**
  - Autenticación mediante sesiones firmadas con **HMAC-SHA256** (`Web Crypto API`) en cookies `HttpOnly`.
  - Protección en doble capa: middleware/proxy de rutas + validación de sesión en cada endpoint API (`exigirSesion`).
  - Bloqueo automático contra fuerza bruta en el inicio de sesión (rate limiting por IP).
  - Cabeceras HTTP de seguridad (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).

---

## Requisitos Previos

- **Node.js** v20 o superior
- Una base de datos **PostgreSQL** y un bucket de Storage en [Supabase](https://supabase.com)

---

## Instalación y Ejecución Local

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone [https://github.com/YonyZ77/agrofinanzas.git](https://github.com/YonyZ77/agrofinanzas.git)
   cd agrofinanzas
   npm install