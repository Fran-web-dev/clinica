# ApliOcon Desktop — Clinical & Laboratory Management System

Modern cross-platform desktop application for clinical patient management and medical laboratory workflows (**Laboratorio Clínico María Auxiliadora - Salesianos**). It replaces the legacy Visual FoxPro 9.0 system while preserving full compatibility with historical `.dbf` records through an automated native Rust migration engine.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend UI | React 18 + TypeScript (strict) + Vite 5 + Tailwind CSS 3 |
| Routing & State | React Router 6, TanStack Query 5 |
| Forms & Validation | React Hook Form + Zod |
| Desktop Runtime | Tauri v2 (Rust) |
| Local Database | Embedded SQLite via `rusqlite` (`bundled`) + Native `.dbf` Binary Reader |
| Quality & Testing | ESLint, Prettier, Vitest, Testing Library, Playwright |

## System Requirements

- Node.js 20+ and `pnpm`
- Stable Rust toolchain (`x86_64-pc-windows-msvc`)
- Microsoft C++ Build Tools (Visual Studio Desktop Development with C++)
- Microsoft Edge WebView2 Runtime (included in Windows 10/11)

## Getting Started

```bash
pnpm install        # Install frontend dependencies
pnpm tauri dev      # Launch Vite dev server + Tauri desktop application
```

Build and verification commands:

```bash
pnpm build          # Production frontend bundle
pnpm tauri build    # Package native desktop installer
```

## Project Architecture

```text
src/
  app/              Application router, providers, and main clinical layout
  infrastructure/   Typed Tauri IPC command wrappers + web browser fallback
  modules/          Feature modules (auth, dashboard, patients, laboratory, examinations, results, reports, users, settings)
  shared/           Shared TypeScript contracts, hooks, and UI components
  styles/           Tailwind CSS and global print/screen styles
src-tauri/          Native Rust backend (SQLite schema, DBF migration engine, Tauri commands)
Proyecto/           Original Visual FoxPro 9.0 (.dbf / .sct / .frx) reference tables
```

## Key Features

- **Automated Visual FoxPro (`.dbf`) Migration**: Directly parses legacy `.dbf` tables (`paciente.dbf`, `usuario.dbf`, `medico.dbf`, `examenes.dbf`, `datos_labo.dbf`, `heces_enca.dbf`, `orina_fis.dbf`, `hematologia.dbf`, `quimica.dbf`, `bacteriolo.dbf`, `diversos.dbf`) into SQLite on startup.
- **6 Clinical Laboratory Areas**: Stool Analysis (*Heces*), Urinalysis (*Orina*), Hematology (*Hematología*), Blood Chemistry (*Química Sanguínea*), Bacteriology (*Bacteriología*), and Miscellaneous Tests (*Diversos*).
- **Automated Clinical Formulas**: Real-time calculation of BUN ↔ Urea (`× 2.14`), Globulin (`Total Proteins - Albumin`), A/G Ratio, Indirect Bilirubin, and Hematology indices (`MCV`, `MCH`, `MCHC`).
- **Official Printable Reports**: Formatted laboratory result sheets ready for printing (`window.print()`).
