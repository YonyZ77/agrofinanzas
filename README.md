# FinanPy — Sistema de Gestión de Créditos y Cobranza Digital

Aplicación web **mobile-first** diseñada para la administración integral de carteras de clientes, ventas a crédito, seguimiento de cuotas en campo y reportes financieros con cierre de caja en Guaraníes (`Gs.`).

---

## Características Principales

* **Dashboard Ejecutivo:** Indicadores en tiempo real de recaudación histórica, saldo pendiente en calle, ganancia neta acumulada, últimos pagos y mayores deudores.
* **Gestión de Clientes (`/clientes`):** Alta, edición, archivado y búsqueda instantánea por nombre, Cédula de Identidad (CI), teléfono o barrio, con contacto directo por **WhatsApp** sin necesidad de agendar el número.
* **Ventas y Cobranzas (`/cobranzas`):** Creación de ventas al contado o financiadas (ciclos diario, semanal, quincenal y mensual), cálculo automático de cuotas y ganancia estimada, y registro rápido de cobros parciales o liquidación total.
* **Agenda y Calendario de Cobranza (`/calendario`):** Detección automática de cuotas vencidas (con días de mora), cobros programados para hoy, próximos 7 días, calendario mensual interactivo y recordatorios pre-redactados por WhatsApp.
* **Reportes, Analytics y Cierre de Caja (`/reportes`):**
  * Gráficos interactivos de evolución mensual (*Vendido vs. Cobrado*) y mejores días de recaudación.
  * Ranking de rentabilidad y margen neto por producto.
  * Auditoría de caja por rango de fechas con exportación directa a **Excel (CSV)**.
* **Interfaz Mobile-First:** Diseño adaptativo con tarjetas táctiles y modales tipo *Bottom Sheet* en teléfonos móviles, además de vistas tabulares completas en escritorio.

---

## Stack Tecnológico

* **Frontend & Backend:** Next.js 16 (App Router, Turbopack), React, TypeScript
* **Estilos & Visualización:** Tailwind CSS v4, Lucide Icons, Recharts
* **Base de Datos & ORM:** PostgreSQL (Supabase) + Prisma ORM
* **Seguridad:**
  * Autenticación mediante sesiones firmadas con **HMAC-SHA256** (`Web Crypto API`) en cookies `HttpOnly`.
  * Protección en doble capa: middleware/proxy de rutas + validación de sesión en cada endpoint API (`exigirSesion`).
  * Bloqueo automático contra fuerza bruta en el inicio de sesión (rate limiting por IP).
  * Cabeceras HTTP de seguridad (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).

---

## Requisitos Previos

* **Node.js** v20 o superior
* Una base de datos **PostgreSQL** (local o en [Supabase](https://supabase.com))

---

## Instalación y Ejecución Local

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone <URL_DE_TU_REPOSITORIO>
   cd cobranza-digital
   npm install