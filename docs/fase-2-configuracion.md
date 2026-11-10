# Fase 2 — Configuración

Fecha: 10 de noviembre de 2026.

## Objetivo

Dejar el esqueleto de ApliOcon compilando y verificable: React + TypeScript estricto + Vite +
Tailwind, Tauri 2 con SQLite local y las herramientas de calidad enganchadas.

## Estado de partida

El repositorio contenía un esqueleto incompleto:

- no existían `node_modules` ni `package-lock.json`;
- el router importaba nueve páginas de módulos que no existían, por lo que la compilación fallaba;
- `UserSession` en TypeScript declaraba `roleId/roleName`, mientras `Sidebar` y `Navbar` usaban
  `nivel_acceso` y `nombre_completo`, campos que el comando Rust nunca devolvía;
- los comandos Rust serializaban en `snake_case` mientras los tipos TypeScript esperaban `camelCase`;
- `eslint.config.js` importaba `@eslint/js` (no declarado) y no conocía los globales del navegador;
- `tsconfig.json` incluía `vite.config.ts` y, a la vez, referenciaba `tsconfig.node.json`, lo que
  producía el error `TS6305`;
- `bundle.icon` apuntaba a iconos inexistentes, lo que impide empaquetar en Windows;
- no había pruebas, `.gitignore` ni documentación.

## Versiones efectivas

| Herramienta | Versión instalada |
| --- | --- |
| Node.js / npm | 22.12.0 / 10.9.0 |
| React / React DOM | 18.3.x |
| TypeScript | 5.7.x (strict) |
| Vite | 6.4.6 |
| Vitest / coverage-v8 | 5.1.0 |
| Tailwind CSS | 3.4.x |
| React Router | 6.28.x |
| TanStack Query | 5.62.x |
| Tauri (CLI y crates) | 2.x |
| rusqlite | 0.32 (SQLite embebido) |

Vitest 2.1 instalaba su propio Vite 5 en paralelo al Vite 6 de la aplicación, lo que rompía
el tipado de `vite.config.ts` (dos copias de los tipos de Vite). Se alineó Vitest a 5.1, que
trabaja con Vite 6.4 y deja una sola copia deduplicada de Vite.

## Decisiones tomadas

### SQLite con `rusqlite` en lugar de Prisma

Prisma necesita un motor Node y un proceso aparte, lo que en Tauri 2 obliga a empaquetar un
sidecar y complica la firma y el arranque. `rusqlite` con la feature `bundled` compila SQLite
dentro del binario: sin dependencias externas, sin sidecar y con control total de transacciones
y PRAGMA. Se mantiene la regla de que la interfaz nunca accede a la base: todo pasa por comandos.

Configuración activa de la conexión (`src-tauri/src/database/mod.rs`):

- ruta: directorio de datos de la aplicación del usuario (`app_data_dir/apliocon.db`), nunca
  dentro de la carpeta de instalación;
- `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `synchronous = NORMAL`;
- una única base para todos los módulos;
- el esquema actual es provisional y se sustituirá por migraciones versionadas en la Fase 3.

### Contrato de datos en `camelCase`

Los comandos Tauri exponen los campos en `camelCase` mediante `#[serde(rename_all = "camelCase")]`
(`UserSession`, `Patient`, `Doctor`, `DashboardStats`). Así el frontend TypeScript no necesita
traducir nombres y el contrato queda en un solo lugar: `src/shared/types/index.ts`.

### Seguridad de la ventana

- CSP explícita en `tauri.conf.json` en lugar de `null`.
- Capacidades mínimas: `core:default` y `shell:allow-open`.
- El almacenamiento de la sesión en `localStorage` es **provisional**; la Fase 4 lo sustituye por
  una sesión verificada en el backend, con caducidad y auditoría.

### Iconos

`scripts/generate-icons.mjs` genera PNG e ICO sin dependencias externas (escritura directa de los
formatos), de modo que el repositorio no depende de herramientas gráficas para empaquetar.

### Tipado único del proyecto

Se eliminó la referencia a `tsconfig.node.json` desde `tsconfig.json`: el mismo `vite.config.ts`
estaba incluido en ambos proyectos y TypeScript abortaba con `TS6305`. Ahora `tsconfig.json` es
el único programa de comprobación y abarca `src`, `tests` y `vite.config.ts`.

### Rutas de módulos

Cada módulo referenciado por el router existe como página real que declara, sin simular
funcionalidad, en qué fase se implementará (componente `PagePlaceholder`). Esto mantiene el router
y los layouts verificables sin adelantar las Fases 5 y 6.

## Verificación ejecutada

| Comando | Resultado |
| --- | --- |
| `npm install` | OK (372 paquetes, lockfile generado) |
| `npm run typecheck` (`tsc --noEmit`, strict) | OK |
| `npm run lint` (`eslint . --max-warnings 0`) | OK |
| `npm test` (Vitest + Testing Library) | OK (2 pruebas) |
| `npm run test:coverage` | OK (proveedor v8 enlazado) |
| `npm run build` (`tsc --noEmit && vite build`) | OK (1644 módulos, 212 kB JS) |
| `node scripts/generate-icons.mjs` | OK (iconos generados y revisados visualmente) |
| Servidor de desarrollo (`npm run dev`, puerto 1420) | OK (responde HTTP y renderiza la ruta `/login`) |

## Bloqueos y limitaciones

1. **Toolchain de Rust ausente en este equipo.** `rustc` y `cargo` no están instalados, por lo que
   `cargo check`, `npm run tauri dev` y el empaquetado del instalador no pudieron ejecutarse.
   Los cambios en Rust (atributos `serde` y paso de parámetros `LIMIT/OFFSET`) no están compilados
   todavía. Instalar Rust + Build Tools y ejecutar `npm run tauri dev` es el primer paso de la Fase 3.
2. **Fuentes FoxPro.** En la carpeta del proyecto sólo había `cmrepair.app` (utilidad genérica
   de reparación de DBF) y `FOXUSER.DBF/FPT` (recursos del IDE). El sistema real se localizó en
   `C:\Users\SUITES MASFERRER\Desktop\ApliOcon` y su análisis se documentó en
   `docs/fase-1-analisis.md`; ese análisis cierra esta limitación.

## Siguiente fase (3 — Base de datos)

- Definir el modelo relacional definitivo derivado del análisis FoxPro.
- Reemplazar el `CREATE TABLE` en línea por migraciones versionadas aplicadas al arranque.
- Añadir tablas de auditoría, rangos de referencia y catálogos, con índices y restricciones.
- Crear los repositorios por entidad y pruebas de integridad sobre una base temporal.
