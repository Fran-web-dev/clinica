# ApliOcon Desktop

Aplicación de escritorio para la administración de una clínica y su laboratorio. Sustituye
funcionalmente al sistema original desarrollado en Visual FoxPro, cuyo código y datos se
conservan intactos como referencia.

## Stack

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 18 + TypeScript (strict) + Vite 6 + Tailwind CSS 3 |
| Navegación y datos | React Router 6, TanStack Query 5 |
| Formularios | React Hook Form + Zod |
| Escritorio | Tauri 2 (Rust) |
| Persistencia | SQLite local mediante `rusqlite` (bundled) |
| Calidad | ESLint 9, Prettier, Vitest, Testing Library |

## Requisitos del entorno

- Node.js 20 o superior (probado con 22.12).
- Rust estable con el toolchain `x86_64-pc-windows-msvc`.
- Microsoft C++ Build Tools (Visual Studio 2022, carga de trabajo "Desarrollo para el escritorio con C++").
- WebView2 Runtime (incluido en Windows 10/11).

## Instalación y uso

```bash
npm install          # instala dependencias de la interfaz
npm run tauri dev    # inicia la aplicación de escritorio
```

Comandos de verificación:

```bash
npm run typecheck    # TypeScript estricto
npm run lint         # ESLint sin advertencias
npm test             # pruebas unitarias (Vitest + Testing Library)
npm run build        # compilación de producción de la interfaz
npm run icons        # regenera los iconos de src-tauri/icons
```

## Estructura

```text
src/
  app/            router, providers y layouts
  modules/        un directorio por módulo funcional
  shared/         componentes, hooks, tipos y utilidades comunes
  styles/         Tailwind y estilos globales
src-tauri/        backend nativo (comandos, base de datos, servicios)
tests/            pruebas unitarias y de integración
docs/             documentación técnica por fase
scripts/          utilidades de build (iconos)
```

La interfaz nunca abre SQLite directamente: cada operación pasa por un comando Tauri que
usa consultas parametrizadas.

## Estado del proyecto

- **Fase 1 — Análisis:** completada sobre el sistema original en
  `../ApliOcon` (32 tablas, 452 campos, 29 formularios, 590 métodos). Ver
  `docs/fase-1-analisis.md`; inventario crudo en `docs/analysis/` y código extraído en
  `docs/analysis/code/`.
- **Fase 2 — Configuración:** completada (ver `docs/fase-2-configuracion.md`).
- **Fase 3 — Base de datos:** siguiente; el esquema preliminar se reemplaza por migraciones
  versionadas según el modelo propuesto en el análisis.
- **Fases 4 a 8:** pendientes.

El análisis no modifica el sistema original: `scripts/foxpro-analyze.mjs` lo abre en modo
lectura.

## Advertencia

El sistema manejará datos clínicos personales. No se deben incluir bases de datos reales,
respaldos ni credenciales en el control de versiones.
