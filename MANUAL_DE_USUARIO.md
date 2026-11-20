# Manual de Usuario Completo — ClinicaSuite Pro v1.0

**Sistema de Administración Clínica y Laboratorio**  
**Laboratorio Clínico María Auxiliadora — Salesianos**  
3a. Avenida Norte y Pasaje Don Rúa, San Salvador · Teléfono: `2526-9734`  
Regente Responsable: **Lic. Margarita Lara Posada** · **J.V.P.L.C. #1173**

---

## Tabla de Contenido

1. [Descripción General del Sistema](#1-descripción-general-del-sistema)
2. [Instalación y Archivos de Datos](#2-instalación-y-archivos-de-datos)
3. [Inicio de Sesión, Seguridad y Niveles de Acceso (RBAC)](#3-inicio-de-sesión-seguridad-y-niveles-de-acceso-rbac)
4. [Navegación, Perfil de Usuario y Buscador Inteligente](#4-navegación-perfil-de-usuario-y-buscador-inteligente)
5. [Módulo 1: Panel General (Dashboard)](#5-módulo-1-panel-general-dashboard)
6. [Módulo 2: Expediente de Pacientes](#6-módulo-2-expediente-de-pacientes)
7. [Módulo 3: Órdenes y Médicos](#7-módulo-3-órdenes-y-médicos)
8. [Módulo 4: Catálogo de Exámenes](#8-módulo-4-catálogo-de-exámenes)
9. [Módulo 5: Captura de Resultados e Importación desde Word](#9-módulo-5-captura-de-resultados-e-importación-desde-word)
10. [Módulo 6: Impresión de Boletas Oficiales](#10-módulo-6-impresión-de-boletas-oficiales)
11. [Módulo 7: Usuarios y Accesos (Solo Administrador)](#11-módulo-7-usuarios-y-accesos-solo-administrador)
12. [Módulo 8: Parámetros y Base de Datos](#12-módulo-8-parámetros-y-base-de-datos)
13. [Preguntas Frecuentes y Resolución de Problemas](#13-preguntas-frecuentes-y-resolución-de-problemas)

---

## 1. Descripción General del Sistema

**ClinicaSuite Pro v1.0** es una aplicación de escritorio para Windows diseñada para administrar expedientes de pacientes, médicos remitentes, órdenes de trabajo, resultados analíticos en **6 áreas clínicas**, catálogos oficiales e impresión de boletas con el formato institucional del laboratorio.

### Áreas Clínicas Soportadas

| Área Clínica | Código Interno | Descripción |
| :--- | :--- | :--- |
| **Coprología** | `HECES` | Examen físico, microscópico y hallazgos de parásitos |
| **Urianálisis** | `ORINA` | Examen físico, químico (pH, densidad, nitritos, proteínas) y microscópico |
| **Hematología** | `HEMATOLOGIA` | Serie roja, serie blanca, plaquetas, VSG e índices calculados |
| **Química Sanguínea** | `QUIMICA` | Perfil bioquímico con cálculo automático de Urea, Globulina, A/G y Bilirrubina Indirecta |
| **Bacteriología** | `BACTERIOLOGIA` | Cultivos, recuento de colonias y sensibilidad/resistencia |
| **Exámenes Diversos** | `DIVERSOS` | Pruebas especiales y observaciones extensas en texto libre |

---

## 2. Instalación y Archivos de Datos

### Formas de Ejecución

- **Ejecutable directo (portable)**: Haga doble clic en `ClinicaSuitePro.exe` para abrir el sistema sin asistente de instalación.
- **Instalador Windows**: Ejecute `ClinicaSuitePro_Instalador.exe` (instalador NSIS en español) o `ClinicaSuitePro_Instalador.msi` (`ClinicaSuite Pro_1.0.0_x64_es-ES.msi`) para instalar la aplicación en el equipo y crear accesos directos.

### Ubicación de Base de Datos y Respaldos

- **Base de datos principal**: `apliocon.db` (motor **SQLite** local). Se crea automáticamente en la carpeta de datos de la aplicación de Windows (`%APPDATA%\com.salesianos.apliocon\apliocon.db`) o, si no hubiese permisos en esa ruta, en `./apliocon_data/apliocon.db`.
- **Migración inicial**: Al iniciar por primera vez con menos de 5 pacientes, el sistema puede importar automáticamente registros históricos desde las tablas originales de Visual FoxPro (`Proyecto/*.dbf`) si dicha carpeta está disponible junto al proyecto.
- **Respaldos manuales**: Las copias generadas desde *Parámetros y BD* se guardan dentro de la subcarpeta `backups/` junto a `apliocon.db` con formato `apliocon_backup_YYYYMMDD_HHMMSS.db`.

---

## 3. Inicio de Sesión, Seguridad y Niveles de Acceso (RBAC)

Al abrir **ClinicaSuite Pro**, se muestra la tarjeta de acceso institucional con el emblema de **María Auxiliadora**.

### Reglas de Seguridad Activas

1. **Verificación cifrada (`Argon2id`)**: Todas las contraseñas en SQLite se almacenan cifradas con Argon2id y distinguen mayúsculas de minúsculas.
2. **Bloqueo ante fuerza bruta**: Tras **3 intentos fallidos** consecutivos, el sistema bloquea temporalmente el acceso durante **60 segundos** tanto en pantalla como en el backend.
3. **Cierre por inactividad y cierre de ventana**:
   - La sesión se cierra automáticamente tras **30 minutos** sin actividad (movimiento de ratón, teclado, clic o desplazamiento).
   - Al cerrar completamente la ventana de la aplicación, la sesión finaliza y será necesario autenticarse nuevamente al abrirla.
4. **Permisos protegidos en servidor local**: El backend de escritorio valida el rol del usuario en cada operación; un usuario sin permisos recibirá el aviso `"Acceso denegado..."` si intenta ejecutar acciones restringidas.

### Matriz de Permisos por Rol

| Módulo / Acción | Nivel 1 · Administrador | Nivel 2 · Bioquímico / Laboratorista | Nivel 3 · Asistente / Digitador |
| :--- | :---: | :---: | :---: |
| **Panel General (Dashboard)** | Permitido | Permitido | Permitido |
| **Expediente de pacientes** (Consultar, Crear, Editar) | Permitido | Permitido | Permitido |
| **Expediente de pacientes** (Eliminar expediente) | Permitido | Permitido | Bloqueado |
| **Órdenes y Médicos** (Consultar y Crear orden) | Permitido | Permitido | Permitido |
| **Órdenes y Médicos** (Validar/Reabrir/Eliminar orden y gestionar médicos) | Permitido | Permitido | Bloqueado |
| **Catálogo de Exámenes** (Consultar) | Permitido | Permitido | Permitido |
| **Catálogo de Exámenes** (Crear, Editar, Eliminar) | Permitido | Permitido | Bloqueado |
| **Captura de Resultados** (Consultar y Registrar) | Permitido | Permitido | Permitido |
| **Captura de Resultados** (Eliminar resultado) | Permitido | Permitido | Bloqueado |
| **Impresión de Boletas** (Ver e Imprimir) | Permitido | Permitido | Permitido |
| **Parámetros y BD** (Configuración, Migración DBF, Respaldos) | Permitido | Permitido | Bloqueado |
| **Usuarios y Accesos** (Gestión completa de cuentas) | Permitido | Bloqueado | Bloqueado |

---

## 4. Navegación, Perfil de Usuario y Buscador Inteligente

### Estructura de la Ventana Principal

- **Barra superior (`Navbar`)**:
  - **Izquierda**: Logotipo de María Auxiliadora y marca **ClinicaSuite Pro**.
  - **Centro**: Título centrado del módulo activo.
  - **Derecha**: Fecha actual del sistema y botón de cuenta con la foto o inicial del operador.
- **Menú lateral (`Sidebar`)**: Acceso directo a los módulos autorizados para su rol, tarjeta inferior de usuario activo y botón **Cerrar sesión**.
- **Barra inferior de estado (`Footer`)**: Muestra el estado `SQLite Local (apliocon.db)`, los datos de la Regente (`Lic. Margarita Lara Posada (J.V.P.L.C. #1173)`), usuario actual y versión (`ClinicaSuite Pro v1.0`).

### Añadir o Cambiar Foto de Perfil

Puede personalizar su avatar en cualquiera de estas dos ubicaciones:
1. Haga clic sobre su **avatar circular en la esquina inferior izquierda** del menú lateral (aparece el ícono de cámara).
2. O haga clic en su **cápsula de usuario en la esquina superior derecha**, lo que desplegará la tarjeta de cuenta con:
   - **Añadir foto de perfil** / **Cambiar foto**: Seleccione una imagen (`.png`, `.jpg`, `.jpeg`, `.webp`). El sistema recorta y optimiza automáticamente la imagen a formato cuadrado (`256×256` px).
   - **Quitar**: Elimina la fotografía actual y restaura la inicial del usuario.

> El Administrador (Nivel 1) también puede asignar o actualizar la fotografía de cualquier operador al crear o editar su cuenta desde el módulo **Usuarios y Accesos**.

### Buscador Inteligente con Historial (Estilo Google)

Todos los listados principales cuentan con búsqueda **en tiempo real** conforme escribe:

- **Sin distinción de tildes ni mayúsculas**: Escribir `hematologia`, `HEMATOLOGÍA` o `Hematologia` produce exactamente los mismos resultados.
- **Búsqueda por código (`Cod #x`)**: Puede filtrar registros escribiendo por ejemplo `Cod #1`, `Cód. #5`, `Codigo 70937`, `#12` o simplemente el número `70937`.
- **Historial reciente**: Al hacer clic en la barra de búsqueda se despliegan las últimas búsquedas realizadas en ese módulo (hasta 8 términos recientes, marcados con ícono de reloj) junto con sugerencias coincidentes.
  - Use las flechas `↑` / `↓` del teclado y `Enter` para seleccionar una sugerencia, o `Esc` para cerrar la lista.
  - Puede quitar un término individual haciendo clic en **Eliminar** o limpiar todo el historial del módulo con **Borrar historial**.

---

## 5. Módulo 1: Panel General (Dashboard)

Presenta un resumen operativo instantáneo del laboratorio:

- **Accesos rápidos**: Botones **Nuevo Paciente** y **Registrar Resultado** en el encabezado institucional.
- **Tarjetas de indicadores**:
  - **Pacientes Registrados**
  - **Exámenes Procesados** (total acumulado entre las 6 áreas)
  - **Médicos Remitentes**
  - **Órdenes por Validar** (órdenes pendientes de validación clínica)
- **Resultados por Área Clínica**: 6 tarjetas interactivas (*Coprología*, *Urianálisis*, *Hematología*, *Química Sanguínea*, *Bacteriología* y *Exámenes Diversos*) con sus conteos; al hacer clic en cualquiera se abre **Captura de Resultados**.
- **Tablas recientes**: Muestra los últimos 8 pacientes registrados (con enlace **Abrir** hacia su expediente individual) y los últimos 8 exámenes de laboratorio procesados.

---

## 6. Módulo 2: Expediente de Pacientes

Permite consultar, inscribir, editar, eliminar y revisar el expediente clínico completo de cada paciente.

### Listado y Búsqueda de Pacientes

- Muestra: **Código (`#legacyId`)**, **Paciente**, **Sexo / Edad**, **Teléfono**, **Dirección**, **Inscripción (`DD/MM/AAAA`)** y **Acciones**.
- La columna de edad se presenta con palabras completas (por ejemplo: **`73 años`** o **`41 años 5 meses`**).
- Al escribir en el buscador, filtra en tiempo real por código, nombres, apellidos, teléfono o dirección.

### Inscribir o Editar Paciente

Haga clic en **Nuevo Paciente** (o en el ícono de lápiz **Editar** en una fila existente) para abrir el modal de registro:

1. **Nombres \*** y **Apellidos \*** *(obligatorios, se convierten automáticamente a mayúsculas)*.
2. **Sexo**: `Masculino` o `Femenino`.
3. **Fecha Nac. (`DD/MM/AAAA`)**:
   - Puede escribir la fecha directamente en formato día/mes/año (ejemplo: `18/05/1985`; al escribir dígitos se agregan las barras `/` automáticamente) o hacer clic en el **ícono de calendario** a la derecha.
   - Al completar una fecha válida, el sistema calcula automáticamente los **Años** y **Meses** cumplidos exactos respecto a la fecha actual.
4. **Edad (Años)** y **Edad (Meses)**:
   - Si modifica **Edad (Años)** manualmente, se ajusta el año de nacimiento y se recalculan los meses correspondientes.
   - **Edad (Meses)** acepta valores de `0` a `11` (útil también para registrar lactantes menores de 1 año).
5. **Teléfono**, **Observaciones Clínicas** y **Dirección Completa**.
6. Pulse **Inscribir Paciente** o **Guardar Cambios**.

### Ver Expediente Individual

Haga clic sobre el nombre del paciente o sobre el ícono del ojo (**Ver Expediente**) para abrir la ficha clínica (`/patients/:id`), que muestra:
- Datos demográficos completos (**Código**, **Sexo**, **Edad**, **Fecha Nacimiento `DD/MM/AAAA`**, **Teléfono**, **Dirección**, **Inscripción**).
- **Historial de Exámenes de Laboratorio** ordenado con todos los parámetros analíticos formateados de cada estudio.
- Accesos directos en la parte superior derecha: **Registrar Resultado** e **Imprimir Boleta** (abre *Impresión de Boletas* filtrado automáticamente para ese paciente).

### Eliminar Expediente

*(Solo Nivel 1 Administrador y Nivel 2 Bioquímico / Laboratorista)*  
Al pulsar el ícono de papelera, se solicita confirmación mediante diálogo modal. Al confirmar, el sistema elimina el paciente junto con sus órdenes y resultados vinculados en cascada para preservar la integridad de la base de datos.

---

## 7. Módulo 3: Órdenes y Médicos

Este módulo agrupa dos pestañas principales:

### Pestaña 1: Órdenes de Laboratorio

1. **Nueva Orden de Laboratorio**:
   - Seleccione el **Paciente** del padrón.
   - Seleccione el **Médico Referente** (o deje `-- Referencia Directa --`).
   - Escriba los **Exámenes Solicitados / Observaciones** y pulse **Crear Orden**.
2. **Validar / Reabrir Orden** *(Niveles 1 y 2)*:
   - Cada orden inicia con estado `PENDIENTE`. Al pulsar **Validar**, cambia a `VALIDADA` y registra la fecha y hora de validación clínica. Puede revertirse con **Reabrir**.
3. **Eliminar Orden** *(Niveles 1 y 2)*: Botón de papelera con cuadro de confirmación.

### Pestaña 2: Médicos Referentes (`medico.dbf`)

1. Muestra el directorio de médicos con su **código**, **nombre completo**, **consultorio / especialidad**, **teléfono**, **dirección** y estado (`Activo` / `Inactivo`).
2. **Registrar Médico / Editar** *(Niveles 1 y 2)*: Permite capturar *Nombres*, *Apellidos*, *Sexo*, *Consultorio / Especialidad*, *Teléfono* y *Dirección*.
3. **Eliminar Médico** *(Niveles 1 y 2)*: Desvincula al médico de pacientes y órdenes existentes antes de eliminarlo del directorio.

---

## 8. Módulo 4: Catálogo de Exámenes

Administra el catálogo maestro de tipos de examen (`examenes.dbf`):

- **Cabecera fija al desplazarse**: Al hacer scroll hacia abajo por las tarjetas de exámenes, el título, el botón **Nuevo Examen**, los filtros por categoría y el buscador permanecen fijos en la parte superior con fondo sólido para facilitar el filtrado continuo.
- **Filtros por categoría**: *Todos*, *Coprología*, *Urianálisis*, *Hematología*, *Bioquímica*, *Microbiología*, *Coagulación* y *Especiales*.
- **Buscador por código o nombre**: Permite filtrar escribiendo `Cod #4` o el nombre del examen sin importar tildes ni mayúsculas.
- **Tarjetas interactivas**: Al pasar el cursor sobre cada tarjeta, se eleva suavemente con un resplandor azul/cian mostrando su código (`Cód. #x`), categoría, nombre oficial y estado (`Activo en Laboratorio` o `Inactivo`).
- **Gestión** *(Niveles 1 y 2)*: Botones de **Nuevo Examen**, **Editar** (lápiz) y **Eliminar** (papelera).

---

## 9. Módulo 5: Captura de Resultados e Importación desde Word

Este es el módulo principal de trabajo diario del laboratorio.

### Consulta y Vista Detallada

1. Filtre por área mediante las pestañas superiores: *Todos los Resultados*, *Heces*, *Orina*, *Hematología*, *Química Sanguínea*, *Bacteriología* o *Exámenes Diversos*.
2. Use el buscador en tiempo real por código (`Cod #x`), nombre de paciente, área o valor contenido en el resumen.
3. Haga clic en el ícono del ojo (**Ver Detalle Completo**) para abrir un modal con todos los parámetros analíticos del estudio claramente etiquetados.
   - En estudios de **Heces**, el campo **Parásitos** muestra el detalle formateado de hallazgos o `NO SE OBSERVAN PARÁSITOS`.
4. Haga clic en el ícono de papelera (**Eliminar Resultado**) para borrar un registro *(Niveles 1 y 2)*.

### Registrar Nuevo Resultado Clínico

Pulse **+ Registrar Resultado Clínico** para abrir el formulario modal:

1. Seleccione el **Área de Laboratorio** y el **Paciente**.
2. Complete los campos correspondientes al área elegida.
3. En **Exámenes Diversos**, el campo **Observaciones** se presenta como un cuadro de texto amplio multilínea (`<textarea>`) sin texto de ejemplo precargado, permitiendo redactar o pegar resultados extensos libremente.
4. Pulse **Guardar Resultado**.

### Fórmulas Clínicas Automáticas

Mientras digita valores numéricos en el formulario (o al importar desde Word), el sistema calcula automáticamente los parámetros derivados:

- **Química Sanguínea**:
  - **Urea**: `Nitrógeno Ureico (BUN) × 2.14`
  - **Globulina**: `Proteínas Totales − Albúmina`
  - **Relación A/G**: `Albúmina / Globulina`
  - **Bilirrubina Indirecta**: `Bilirrubina Total − Bilirrubina Directa`
- **Hematología**:
  - **V.C.M.**: `(Hematócrito × 10,000,000) / Glóbulos Rojos`
  - **Hb.C.M. (GBCM)**: `(Hemoglobina × 10,000,000) / Glóbulos Rojos`
  - **C.Hb.C.M.**: `(Hemoglobina × 100) / Hematócrito`

### Importar desde Word (`.docx`, `.doc`, `.rtf`, `.txt`)

Dentro del modal **Registrar Nuevo Resultado Clínico**, en la esquina superior derecha aparece el botón **Importar desde Word**:

1. Haga clic en **Importar desde Word** y seleccione el documento Word del examen (`.docx` recomendado; también soporta `.doc`, `.rtf` y `.txt`).
2. El sistema lee el texto del documento de forma local (sin subirlo a internet) y realiza automáticamente:
   - **Detección de paciente**: Si el documento contiene `Paciente:` o `Código de Paciente:`, intenta localizar y seleccionar al paciente correspondiente en el selector.
   - **Asignación de categoría clínica**: Evalúa el contenido y cambia automáticamente el **Área de Laboratorio** a `QUIMICA`, `HEMATOLOGIA`, `HECES`, `ORINA`, `BACTERIOLOGIA` o `DIVERSOS`.
   - **Mapeo de campos**: Rellena los campos detectados (por ejemplo `Glucosa`, `Creatinina`, `RELACIONAG` / `Relación A/G`, `Colesterol`, `Hemoglobina`, `Bacteria Aislada`, `Examen Realizado`, `Muestra`, `Resultado`, etc.) y aplica las fórmulas automáticas si faltan parámetros derivados.
   - **Respaldo de texto libre**: Si una categoría estructurada no encuentra campos numéricos compatibles, reasigna el contenido completo a **Exámenes Diversos** para no perder ningún dato.
3. Revise los campos precargados en pantalla y pulse **Guardar Resultado**.

---

## 10. Módulo 6: Impresión de Boletas Oficiales

Permite previsualizar e imprimir boletas clínicas idénticas al formato físico tradicional del laboratorio:

1. En el panel izquierdo (**Seleccionar Resultado para Impresión**), busque por paciente, código o área y haga clic sobre la boleta deseada.
2. En el panel derecho se muestra la vista previa oficial que incluye:
   - **Encabezado institucional**: Emblema de **María Auxiliadora** a la izquierda, nombre oficial del laboratorio, dirección, teléfono, telefax, Regente, `J.V.P.L.C.` y el título del examen alineado a la derecha (por ejemplo, *Exámen Diversos*).
   - **Recuadro superior con borde negro (Datos del Paciente)**: Nombre completo, Dirección, Teléfono, Sexo, Fecha de Examen (`DD/MM/AAAA hh:mm:ss AM/PM`), Edad (`X Años / Y Meses`), Código de Paciente y Código de Examen.
   - **Recuadro principal de resultados**:
     - En **Exámenes Diversos**: Muestra `Examen Realizado:`, `Muestra:` y `Resultado:` con formato multilínea.
     - En **Química**, **Hematología**, **Orina**, **Heces** y **Bacteriología**: Muestra las determinaciones y rangos/observaciones estructurados dentro del recuadro oficial.
   - **Bloque de firma al pie derecho**: Línea de firma **`F.)`**, cargo **Responsable**, nombre de la profesional Regente (`Lic. Margarita Lara Posada`) y registro `J.V.P.L.C.: 1173`.
3. Pulse el botón **Imprimir Reporte Oficial**:
   - Al imprimir o guardar como PDF, los menús laterales, barras de navegación, botones y tarjetas selectoras de la izquierda **se ocultan automáticamente**, imprimiendo únicamente la boleta oficial limpia en tamaño **Carta (Letter) vertical**.

---

## 11. Módulo 7: Usuarios y Accesos (Solo Administrador)

*(Visible y accesible únicamente para usuarios **Nivel 1 · Administrador**)*

1. **Listado de usuarios**: Muestra el avatar o inicial, usuario, rol asignado, estado (`Activo` / `Desactivado`) y código legado.
2. **Registrar Usuario**:
   - Ingrese **Nombre de usuario**, **Contraseña** *(mínimo 4 caracteres; se guarda cifrada con Argon2id)*, **Nivel de Acceso (Rol)** (`1 Administrador`, `2 Bioquímico / Laboratorista`, `3 Asistente / Digitador`) y **Estado** (`A` Activo / `D` Desactivado).
   - Opcionalmente cargue una **Foto de Perfil** desde el modal.
3. **Editar Usuario**:
   - Permite cambiar el nombre, rol, estado o foto de perfil. Si deja el campo contraseña vacío, se conserva la contraseña actual; si escribe una nueva (mínimo 4 caracteres), se actualiza con un nuevo hash Argon2id.
4. **Eliminar Usuario**:
   - No es posible eliminar su propio usuario mientras mantiene la sesión activa.
   - Antes de eliminar otra cuenta, el sistema desvincula automáticamente su referencia en órdenes y resultados históricos (`usuario_id = NULL`) para evitar errores de llave foránea.

---

## 12. Módulo 8: Parámetros y Base de Datos

*(Accesible para **Nivel 1 · Administrador** y **Nivel 2 · Bioquímico / Laboratorista**)*

### Datos Oficiales de la Institución (`datos_labo.dbf`)

Permite actualizar:
- **Nombre Oficial del Laboratorio**
- **Dirección Física**
- **Teléfono de Contacto**
- **Código J.V.P.L.C. / Regente**
- **Profesional Regente**
- **Ruta de Logo Institucional**

Al pulsar **Guardar Datos Institucionales**, los reportes de impresión toman de inmediato estos valores.

### Mantenimiento, Respaldo y Sincronización de Base de Datos

- **Migrar Todo el Historial desde `Proyecto/*.dbf`**: Importa **sin límite de registros** todo el historial completo desde Visual FoxPro (`paciente.dbf`, `medico.dbf`, `examenes.dbf`, `orden_de.dbf`, `usuario.dbf`, `heces_enca.dbf` con parásitos, `orina_fis.dbf` con sedimentos, `hematologia.dbf`, `quimica.dbf` con rangos, `bacteriolo.dbf` con antibiogramas completos y `diversos.dbf`). Puede dejar la ruta vacía para usar la carpeta `Proyecto` local o especificar la ruta de otra carpeta `Proyecto` (por ejemplo `C:\APLIOCON\Proyecto` o una USB), creando antes un respaldo preventivo automático (`apliocon_pre_dbf_full_*.db`).
- **Crear Copia de Respaldo SQLite (`.db`)**: Consolida el archivo WAL de SQLite y crea una copia íntegra de la base de datos en la carpeta `backups/` junto a `apliocon.db`, mostrando la ruta exacta del archivo generado.
- **Importar y Fusionar otra BD (`.db`)**: Permite unir en esta computadora los pacientes, médicos, catálogo de exámenes, órdenes, resultados clínicos de las 6 áreas y antibiogramas provenientes de otra PC (archivo `.db`) **sin sobrescribir los datos actuales**, reasignando IDs internos para evitar colisiones y omitiendo duplicados. Antes de fusionar, crea automáticamente un respaldo preventivo (`apliocon_pre_merge_*.db`). *(Nota: en la computadora origen, genere el archivo con «Crear Copia de Respaldo SQLite (.db)» o cierre primero la aplicación antes de copiar `apliocon.db`; la importación de cuentas de usuario nuevas está reservada para Nivel 1 · Administrador).*

---

## 13. Preguntas Frecuentes y Resolución de Problemas

| Situación | Causa y Solución |
| :--- | :--- |
| **"Acceso bloqueado temporalmente por 3 intentos fallidos"** | Ingresó credenciales incorrectas 3 veces seguidas. Espere **60 segundos** y vuelva a intentar verificando mayúsculas/minúsculas de su contraseña. |
| **La sesión se cerró sola** | Por seguridad, la sesión expira tras **30 minutos** de inactividad o al cerrar la ventana de la aplicación. Inicie sesión nuevamente. |
| **Mensaje "Acceso denegado: su rol no tiene permisos..."** | Está intentando ejecutar una operación reservada para **Administrador (Nivel 1)** o **Bioquímico (Nivel 2)** desde una cuenta de menor privilegio. |
| **No encuentro un paciente o examen por su tilde o código** | Puede escribir con o sin tildes, en mayúsculas o minúsculas, o usar el formato `Cod #x` (ej. `Cod #5` o `70937`). |
| **El botón "Importar desde Word" no rellenó un parámetro numérico** | Verifique que en el documento `.docx` la etiqueta tenga su valor en la misma línea (por ejemplo `Glucosa: 92 mg/dl` o `Relación A/G: 1.57`). Si el documento usa texto libre, el sistema lo cargará en **Exámenes Diversos** para su revisión antes de guardar. |
| **Al imprimir no salen los colores de pantalla o el menú lateral** | Esto es intencional: el modo de impresión oculta toda la interfaz del sistema para imprimir exclusivamente la boleta oficial en blanco y negro lista para entregar al paciente. |

---

> **Recomendación operativa**: Genere una copia de respaldo desde **Parámetros y BD → Crear Copia de Respaldo SQLite (.db)** al finalizar cada jornada laboral y resguarde periódicamente dicha carpeta en un medio externo.
