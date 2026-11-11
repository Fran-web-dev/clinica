@echo off
setlocal

rem Check rustup
where rustup >nul 2>&1
if errorlevel 1 (
    echo Rust no está instalado. Instale manualmente y vuelva a ejecutar.
    pause
    exit /b 1
) else (
    echo Rust ya está instalado.
)

rem Check cl.exe
where cl >nul 2>&1
if errorlevel 1 (
    echo Visual Studio Build Tools no está instalado.
    echo Instale con: winget install --id Microsoft.VisualStudio.2022.BuildTools -e --accept-source-agreements --accept-package-agreements
    pause
    exit /b 1
) else (
    echo cl.exe está disponible.
)

rem Add cargo to PATH
set "CARGO_BIN=%USERPROFILE%\.cargo\bin"
if not "%PATH%"=="%PATH:%CARGO_BIN%=%" set "PATH=%CARGO_BIN%;%PATH%"

rem Install tauri-cli
cargo install tauri-cli --locked

rem Install node dependencies
if not exist node_modules (
    echo Instalando dependencias Node (pnpm)...
    pnpm install
) else (
    echo Dependencias Node ya están instaladas.
)

rem Run the app
pnpm tauri dev

endlocal
