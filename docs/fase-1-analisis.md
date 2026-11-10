# Fase 1 — Análisis del sistema ApliOcon (Visual FoxPro)

Fecha: 10 de noviembre de 2026.
Fuente analizada (solo lectura, sin modificar nada): `C:\Users\SUITES MASFERRER\Desktop\ApliOcon`.

Artefactos generados por el análisis:

| Artefacto | Contenido |
| --- | --- |
| `scripts/foxpro-analyze.mjs` | Lector propio de DBF/FPT/SCT/DCT/PJT, sin dependencias |
| `docs/analysis/foxpro-inventory.json` | Inventario completo: tablas, campos, registros, formularios, menús, proyecto |
| `docs/analysis/code/*.txt` | 590 métodos de formularios y clases extraídos del memo (`.sct`/`.vct`) |

> Nota de método: los originales nunca se abren en modo escritura. El proyecto no incluye los
> `.cdx` ni las definiciones de los 7 `Relation` del contenedor; las relaciones de la sección 4
> se deducen de las claves foráneas presentes en los datos y del SQL de los formularios, y se
> marcan como inferidas.

---

## 1. Inventario de módulos

El menú principal (`Menu/GENERAL.MPR`, generado por GENMENU en 2006) define tres entradas:

| Menú | Opción | Formulario |
| --- | --- | --- |
| Datos | Laboratorio | `datos_la.scx` |
| Datos | Pacientes | `datos_pa.scx` |
| Exámenes | General de Heces | `prueba1.scx` |
| Exámenes | General de Orina | `orina.scx` |
| Exámenes | Hematología | `hematolo.scx` |
| Exámenes | Química Sanguínea | `quimica.scx` |
| Exámenes | Diversos | `diversos.scx` |
| Salir | — | `Close database / Clear events / Quit` |

Formularios encontrados: 33 `.scx` en `Formularios` + `Proyecto/CORRELATIVO.SCX` (34 en total).
Reportes: 16 `.frx`. Programas: 5 `.prg`.

| Grupo funcional | Formularios |
| --- | --- |
| Acceso | `validar.scx` (Ingreso a SACIPELAC) |
| Pacientes | `datos_pa.scx` (Ingreso de Datos para Pacientes), `consulta1.scx` (Consulta de Datos), `calendar.scx` |
| Médicos | `datos_me.scx` (Ingreso de Datos del Médico) |
| Laboratorio | `datos_la.scx` (Actualización Laboratorio) |
| Órdenes | `orden.scx` (Exámenes de Laboratorio) |
| Resultados | `prueba1.scx` / `heces.scx` (Heces), `orina.scx`, `hematolo.scx`, `hemogram.scx` (Hemograma Completo), `quimica.scx`, `quimejor.scx` (versión anterior), `diversos.scx`, `bacteriolo.scx` (Bacteriología) |
| Catálogos | `antibiot.scx` (Antimicrobiales), `bacteria.scx` (Microorganismos), `tipo_cul.scx` (Tipos de muestra), `cabeza.scx` (Morfología de cabeza/espermatozoides), `parasito.scx` (Valores para cantidad de parásitos), `a_prueba.scx` (Pruebas químicas) |
| Usuarios | `usuarios.scx` (Activación de Usuarios) |
| Estadísticas | `hem_x_pac.scx` (Hematología por paciente), `med_x_exa.scx` (Estadísticas de médicos) |
| Impresión | `impheces.scx` (Impresión de Resultados) |
| Mantenimiento | `copia_se.scx` (Copia de Seguridad), `restaura.scx` (Restauración), `reindexa.scx` (Reindexación), `depurar.scx` (Depuración de Registros), `CORRELATIVO.SCX` |
| Informativo | `acerca_d.scx` (Acerca de Sacipelac) |
| Pruebas internas | `prueba.scx`, `a_prueba.scx` (este último sí se usa como catálogo) |

Programas (`Programas`): `ejecucion.prg` (arranque: define `_SCREEN`, entorno, crea accesos
directos y lanza `validar.scx`), `inicio.prg` (comentado, sin uso), `depuracion.prg` (ZAP de
tablas), `traslado.prg` y `maux_tras.prg` (importación desde una instalación anterior).

Reportes (`Reportes`): 16 `.frx` — `Heces`, `hecesok`, `orina`, `orinaok`, `hematolo`,
`hematook`, `hemogrok`, `quimica`, `quimicok`, `quimimok`, `bacterok`, `diversos`, `diversok`,
`list_pxf`, `ordeneok`, `reg_hema`.

## 2. Inventario de tablas

El contenedor `Proyecto/labocon.dbc` declara **32 tablas, 452 campos, 89 índices y 7 relaciones**.
Total real de registros: **530.805** (217.411 clínicos + 313.394 de las tres tablas de estadística).
Conteos reales leídos de los DBF (cabecera, sin registros marcados como borrados):

| Tabla | Registros | Campos | Función |
| --- | ---: | ---: | --- |
| `paciente.dbf` | 69.875 | 12 | Maestro de pacientes |
| `medico.dbf` | 6 | 11 | Maestro de médicos |
| `usuario.dbf` | 7 | 5 | Usuarios y nivel de acceso |
| `datos_labo.dbf` | 1 | 7 | Datos de la clínica/laboratorio |
| `correlativo.dbf` | 1 | 19 | Contadores de códigos por área |
| `examenes.dbf` | 21 | 4 | Catálogo de tipos de examen |
| `prue_qui.dbf` | 31 | 6 | Catálogo de pruebas químicas (nombre, rango, unidad) |
| `refe_qui.dbf` | 7 | 33 | Rangos de referencia por defecto de química |
| `tipo_cul.dbf` | 35 | 4 | Tipos de muestra para cultivo |
| `antibiot.dbf` | 41 | 5 | Catálogo de antimicrobianos |
| `bacteria.dbf` | 37 | 5 | Catálogo de microorganismos |
| `cabeza.dbf` | 18 | 4 | Morfología de cabeza de espermatozoides |
| `cant_par.dbf` | 6 | 5 | Valores para cantidad de parásitos |
| `metazoarios.dbf` | 4 | 13 | Detalle de metazoarios por examen de heces |
| `protozoario.dbf` | 7 | 13 | Detalle de protozoarios por examen de heces |
| `heces_enca.dbf` | 26.451 | 64 | Resultados de examen general de heces |
| `orina_fis.dbf` | 40.301 | 29 | Resultados de examen general de orina |
| `hematologia.dbf` | 802 | 25 | Resultados de hematología |
| `hemograma.dbf` | 2 | 29 | Hemograma completo (formato nuevo, casi sin uso) |
| `quimica.dbf` | 11.758 | 100 | Resultados de química sanguínea |
| `bacteriolo.dbf` | 1.857 | 42 | Cultivos y antibiograma |
| `diversos.dbf` | 66.123 | 11 | Exámenes diversos |
| `orden_de.dbf` | 5 | 12 | Órdenes de examen (función prácticamente sin uso) |
| `esta_exa.dbf` | 159.155 | 5 | Estadística diaria por tipo de examen |
| `esta_med.dbf` | 157.410 | 5 | Estadística por médico |
| `esta_pac.dbf` | 155.984 | 5 | Estadística por paciente |
| `ex_hem.dbf` | 15 | 4 | Textos agregados de hematología |
| `ex_qui.dbf` | 0 | 4 | Textos agregados de química (sin uso) |
| `examenes` / `detalle` / `quimejor` / `orina_mic` / `esta_hem` / `flagelo` / `repetido` / `prueba` / `borrame` | 0 | 1–9 | Tablas vacías o abandonadas |

Tablas de infraestructura que **no** son datos clínicos: `ocon_representaciones_app.dbf`,
`ocon_representaciones_ref.dbf`, `FOXUSER.DBF`, `Datos/ESTHEMPA.DBF`, `Datos/ESTMEDEX.DBF`
(campos `General` OLE), `Proyecto/Respaldo/esta_exa.dbf` (respaldo de estadística) y
`Copia (1) de diversos.dbf` (1.857 registros, nombre de copia).

## 3. Diccionario de datos (tablas núcleo)

Tipos FoxPro: `C` texto, `N` numérico, `D` fecha, `T` fecha-hora, `L` lógico, `G` general/OLE.

### `paciente.dbf`
| Campo | Tipo | Descripción |
| --- | --- | --- |
| `COD_PACIEN` | N10 | Código interno de paciente (clave) |
| `NOMBRES`, `APELLIDOS` | C100 | Nombre y apellidos |
| `SEXO` | C10 | Sexo (valores usados en pantalla: masculino/femenino) |
| `FECHA_NACI` | D8 | Fecha de nacimiento |
| `EDAD` | N3 | Edad en años |
| `MESES` | N6 | Meses (edad en meses para lactantes) |
| `CODIGO_MED` | N10 | Médico que refiere |
| `DIRECCION` | C254 | Dirección |
| `TELEFONO` | C10 | Teléfono |
| `FECHA` | T8 | Fecha-hora de registro |
| `EXAMENES` | C254 | Texto libre con exámenes realizados |

Calidad real de esta tabla (medida sobre las 69.875 filas): `SEXO` vacío **359**, `FEMENINO`
51.794, `MASCULINO` 17.722; **1.512** pacientes sin fecha de nacimiento; ninguna fila sin fecha de
alta. El rango de altas va del **2007-02-06** al **2026-11-10**, y el primer código de paciente es
**1000** (no 1). Consecuencia directa: cualquier `CHECK (sexo IN ('MASCULINO','FEMENINO'))` o
`NOT NULL` rechazaría 359 registros históricos.

### `medico.dbf`
`CODIGO_MED` (N10, clave), `APELLIDOS`, `NOMBRES` (C100), `SEXO` (C10), `DIRECCION_` (C254),
`CONSULTORI` (C100), `TELEFONO_C`, `TELEFONO_2`, `TELEFONO_3` (C10), `AGREGADO` (T8),
`DESACTIVAD` (T8). No hay campo de estado: el médico inactivo se marca con `DESACTIVAD`.

### `usuario.dbf`
`COD_USUARI` (N4, clave), `USUARIO` (C20), `NIVEL` (N1), `CLAVE` (C40), `ESTADO` (C1, `A`/`D`).

### `datos_labo.dbf`
`NOMBRE`, `DIRECCION`, `NOMBRE_REG`, `RUTA_IMAGE` (C254), `COD_REGENT` (N10),
`TELEF_LABO`, `FAX_LABO` (C10). Una sola fila.

### `correlativo.dbf`
Una fila con 19 contadores: `COD_PACIEN`, `COD_HECES`, `COD_HEMO`, `COD_HEMA`, `COD_QUIMIC`,
`COD_ORINA`, `COD_DIVERS`, `CODIGO_MED`, `CODIGO_PRU`, `COD_BATELO`, `COD_CABEZA`, `COD_FLAGEL`,
`COD_USUARI`, `COD_ANTIBI`, `COD_BACTER`, `INDICADOR`, `COD_CULTIV`, `COD_EXAMEN`, `ID_ORDEN`.

### `examenes.dbf`
`COD_EXAMEN` (N4), `AGREGADO` (C254), `FECHA_AGRE` (T8), `COD_USUARI` (C20).

### `prue_qui.dbf`
`CODIGO_PRU` (N10), `NOMBRE_PRU` (C200), `RANGO_REFE` (C200), `UNIDAD_MED` (C10),
`FECHA_ING` (T8), `COD_USUARI` (C20).

### `refe_qui.dbf`
`COD_QUIMIC`, `COD_PACIEN` y 31 columnas `RANGO_*` (glucosa, glucosa PP, tamizaje, colesterol,
triglicéridos, ácido úrico, creatinina, nitrógeno ureico, urea, GOT, GPT, bilirrubinas,
proteínas, electrolitos, enzimas, HDL/LDL, albúmina, globulina, relación A/G). 7 filas.

### `heces_enca.dbf` (64 campos)
- Cabecera: `COD_PACIEN`, `COD_HECES`, `FECHA_EXAM` (T8), `COD_EXAMEN`, `COD_USUARI`.
- Macroscópico: `COLOR`, `CONSISTENC`, `MUCUS`, `SANGRE_OCU`, `LEVADURAS`, `LEUCOCITOS`,
  `HEMATIES`, `BACTERIAS`, `MACROSCOPI`, `MICROSCOPI`, `OBSERVACIO`.
- Parásitos: por cada hallazgo hay un par lógico + valor: `ASCARIS_HU`/`VA_ASHUEVO`,
  `LARVAS_ASC`/`VA_LAASCAR`, `TRICHURIS_`/`VA_TRHUEVO`, `LARVAS_TRI`/`VA_LATRICH`,
  `UNCINA_HUE`/`VA_UNHUEVO`, `LARVAS_UNC`/`VA_LAUNCIN`, `HYMEN_HUEV`/`VA_HYHUEVO`,
  `LARVAS_HYM`/`VA_LAHYMEN`, `STRONGY_HU`/`VA_STHUEVO`, `LARVAS_STR`/`VA_LASTRON`,
  `OTROS_HUEV`/`VA_OTHUEVO`, `LARVAS_OTR`/`VA_LAOTROS`; y para protozoarios
  `ENTAMOH_QU`/`VA_ENHQUIS`/`ACTI_ENTAM`, `ENTAMOC_QU`/`VA_ENCQUIS`/`ACTI_ENTA2`,
  `GIARDIA_QU`/`VA_GIQUIST`/`ACTI_GIARD`, `CHILOMA_QU`/`VA_CHQUIST`/`ACTI_CHILO`,
  `ENDOLIMA_Q`/`VA_ENQUIST`/`ACTI_ENDOL`, `OTRO_QUIS`/`VA_OTQUIST`/`ACTI_OTRO`.

### `orina_fis.dbf` (29 campos)
`COD_PACIEN`, `COD_ORINA`, `FECHA_EXAM`, `COD_EXAMEN`, `COD_USUARI`; físico-químico: `COLOR`,
`ASPECTO`, `PH` (N10.2), `DENSIDAD`, `NITRITOS`, `GLUCOSA`, `PROTEINA`, `P_BILIARES`,
`CUERPOS_CE`, `UROBILINOG`, `HEMOGLOBIN`, `SANGRE_OCU`; sedimento: `HEMATIES`, `CILINDROS`,
`GRANULOSOS`, `LEUCOCITAR`, `HEMATICOS`, `HIALINOS`, `OTROS`, `LEUCOCITOS`, `CELULAS_EP`,
`ELEMENTOS_`, `BACTERIAS`, `OBSERVACIO`.

### `hematologia.dbf` (25 campos)
`COD_PACIEN`, `COD_HEMO`, `FECHA_EXAM`, `COD_EXAMEN`, `INGRESADOX` (C20, usuario);
`GLOBULOS_R` (N12), `HEMOGLOBIN` (N10.1), `HEMATOCRIT`, `VCM`, `GBCM`, `CHBCM`,
`GLOBULOS_B`, `NEUTRO_BAN`, `NEUTRO_SEG`, `LINFOCITOS`, `EOSINOFILO`, `BASOFILOS`,
`MONOCITOS`, `RETICULOCI`, `PLAQUETAS`, `ERITROSEDI`, `SANGRAMIEN`, `COAGULACIO`,
`GOTA_GRUES`, `OBSERVACIO`.

### `hemograma.dbf` (29 campos)
Formato nuevo con nomenclatura de equipo: `WBC`, `NEUT`, `BAND`, `LYMP`, `MONO`, `EOS`, `BASO`,
`META`, `MYELO`, `BLAST`, `VAR_LYM`, `RBC`, `HGB`, `HCT`, `MCV`, `MCH`, `MCHC`, `RDW`, `PLT`,
`MPV`, `PCT`, `PDW`, `VSG`, `RT`. Sólo 2 registros: migración inconclusa.

### `quimica.dbf` (100 campos)
Cabecera (`COD_PACIEN`, `COD_QUIMIC`, `FECHA_EXAM`, `COD_EXAMEN`, `COD_USUARI`) y, por cada
analito, un trío `valor` + `RANGO_xxx` (C50) + `M_RANGOxxx` (C10, unidad). Analitos:
glucosa, glucosa PP, glucosa tamizaje, creatinina, ácido úrico, nitrógeno ureico, urea,
colesterol, triglicéridos, proteínas totales, calcio, fósforo, cloro, potasio, magnesio, sodio,
lipasa, fosfatasa alcalina, fosfatasa ácida, amilasa, deshidrogenasa láctica (LDH), hierro
sérico + porcentaje de saturación, HDL, LDL, GOT, GPT, bilirrubina total/directa/indirecta,
albúmina, globulina, relación A/G.

### `bacteriolo.dbf` (42 campos)
`COD_BATELO`, `COD_BACTER`, `COD_ASENSI`, `COD_ARESIS`, `COD_CULTIV`, `COD_PACIEN`,
`FECHA_EXAM`, `COD_USUARI`, `NOMBRE_BAC`, `NOMBRE_MUE`, `RECUENTO`, y 15 pares
`A_SENSIBLE…A_SENSIB15` + `A_RESISTEN…A_RESIST15` (sensibles/resistentes), `COD_EXAMEN`.

### `diversos.dbf`
`COD_PACIEN`, `COD_DIVERS`, `EXA_REALIZ` (C100), `OBSERVACIO`, `OBSERVACI2..4` (C254),
`MUESTRA` (C25), `FECHA_EXAM`, `COD_EXAMEN`, `COD_USUARI`.

### `orden_de.dbf`
`ID_ORDEN`, `COD_EXAMEN`, `COD_PACIEN`, `CODIGO_MED`, `DESCRIPCIO`, `VALIDACION` (L),
`FECHA_VAL`, `COD_USUARI` y campos denormalizados `APELLIDOS_`, `APELLIDOS2`, `NOMBRES_M`,
`NOMBRES_P` (copia de los datos del médico y del paciente).

### `antibiot.dbf` / `bacteria.dbf` / `tipo_cul.dbf` / `cabeza.dbf` / `cant_par.dbf`
Catálogos con `COD_*`, nombre corto y nombre largo (`NOM_ABREVI` C8, `NOMBRE` C100), más
`FECHA_AGRE` y `COD_USUARI`. `cant_par` usa `INDICADOR` + `VALORES` + `DESCRIPCIO`.

## 4. Relaciones

Relaciones inferidas (los 7 `Relation` del DBC no pudieron extraerse del memo del contenedor):

| Relación | Clave | Cardinalidad |
| --- | --- | --- |
| `paciente` → `heces_enca` | `COD_PACIEN` | 1:N |
| `paciente` → `orina_fis` | `COD_PACIEN` | 1:N |
| `paciente` → `quimica` | `COD_PACIEN` | 1:N |
| `paciente` → `hematologia` / `hemograma` | `COD_PACIEN` | 1:N |
| `paciente` → `diversos` | `COD_PACIEN` | 1:N |
| `paciente` → `bacteriolo` | `COD_PACIEN` | 1:N |
| `paciente` → `orden_de` | `COD_PACIEN` | 1:N |
| `medico` → `paciente` | `CODIGO_MED` | 1:N |
| `medico` → `orden_de` | `CODIGO_MED` | 1:N |
| `bacteria` → `bacteriolo` | `COD_BACTER` | 1:N |
| `tipo_cul` → `bacteriolo` | `COD_CULTIV` | 1:N |
| `examenes` → tablas de resultados | `COD_EXAMEN` | 1:N |
| `prue_qui` → `quimica` | `CODIGO_PRU` (conceptual: química guarda el resultado en columnas, no por prueba) | 1:N |
| `usuario` → cualquier tabla con `COD_USUARI` | `USUARIO` (texto), no `COD_USUARI` | 1:N |
| `correlativo` | tabla de contadores, sin FK | 1 fila |
| `heces_enca` → `metazoarios` / `protozoario` | `COD_HECES` ↔ `COD_HECESM`/`COD_HECESP` | 1:1 (tablas duplicadas) |

Dos observaciones importantes:

1. **No hay integridad referencial real**: son DBF sin FK; el DBC declara relaciones pero los
   datos las incumplen (ver sección 9).
2. **El usuario se guarda como texto** (`COD_USUARI` C20 = nombre de usuario), no como código;
   en `hematologia` el mismo dato se llama `INGRESADOX`.

## 5. Reglas de negocio identificadas

Verificadas en el código extraído de los formularios:

1. **Acceso**: `validar.scx` pide usuario, nivel de acceso y contraseña; el usuario se busca con
   `SEEK` sobre `usuario`. Si `Estado <> "A"` se deniega y se cierra el sistema.
2. **"Cifrado" de contraseña**: `convertir()` recorre la clave y aplica
   `CHR(ASC(carácter) + 17)` seguido del separador `'û'`; se guarda en `CLAVE` (C40). Es una
   sustitución reversible, no un hash. `usuarios.scx` usa el mismo algoritmo para cambiarla.
3. **Bloqueo por intentos**: un contador en memoria `Intentos`; al tercer fallo muestra
   "Acceso Denegado" y ejecuta `CLEAR EVENTS`. No persiste el bloqueo.
4. **Niveles de acceso**: `usuario.NIVEL` (1, 2 y el valor 3 previsto). En los formularios de
   resultados, cuando `Nivel_C = 3` se deshabilitan los campos de datos del paciente
   (`IF Nivel_C != 3 THEN … .Enabled = Botones`). Los 7 usuarios actuales tienen nivel 1 o 2.
5. **Código de paciente**: se toma el contador `Correlativo.Cod_paciente`, se incrementa y se
   contrasta con `MAX(Cod_paciente)`; si no coincide, el contador se reajusta al máximo + 1.
   Esto repara desfases, pero el chequeo y el incremento no son atómicos entre estaciones.
6. **Duplicados de paciente**: existe `MESSAGEBOX("Codigo ya existe")` y también mensajes
   "Apellidos ya existen" / "Paciente ya existe", pero **el bloque de búsqueda por nombre está
   comentado** en `datos_pa.scx`: hoy sólo se valida el código.
7. **Datos obligatorios de paciente**: nombres y apellidos no vacíos, médico existente
   ("Codigo de Medico no Existe, digite F9").
8. **Rangos de referencia**: cada resultado de química guarda su propio `RANGO_*` y unidad
   `M_RANGO*`; `refe_qui` aporta 7 juegos de rangos por defecto. Los campos de rango son
   editables en pantalla cuando el operador tiene permiso.
9. **Heces**: cada parásito se registra como lógico (presencia) más texto de cantidad; el
   catálogo de cantidades (`cant_par`) define los valores admitidos.
10. **Bacteriología**: cultivo con bacteria y tipo de muestra de catálogo, recuento libre y
    hasta 15 antimicrobianos sensibles y 15 resistentes.
11. **Órdenes**: `orden_de` guarda la orden con validación lógica y fecha de validación, pero
    sólo tiene 5 registros: la operación real se hace sin orden previa.
12. **Numeración por área**: el `correlativo` mantiene contadores independientes para paciente,
    heces, hematología, química, orina, diversos, bacteriología, médico, prueba, cabeza,
    flagelo, usuario, antibiótico, bacteria, cultivo y examen.
13. **Mantenimiento**: `copia_se` copia archivos, `restaura` los repone, `reindexa` regenera
    índices y `depurar` hace `ZAP` de las tablas clínicas (con confirmación).
14. **Estadísticas**: los formularios de resultados incrementan `esta_exa`, `esta_pac` y
    `esta_med` en lugar de calcularlas a partir de los resultados.

## 6. Funcionalidades por formulario

| Formulario | Funcionalidad verificada |
| --- | --- |
| `validar.scx` | Login con 3 datos, 3 intentos, verificación de estado, apertura del menú |
| `datos_pa.scx` | Alta/edición de paciente, asignación de código, búsqueda, calendario de nacimiento, cálculo de edad/meses, selección de médico |
| `datos_me.scx` | Alta/edición de médicos con tres teléfonos y consultorio |
| `datos_la.scx` | Datos institucionales (nombre, dirección, regente, teléfonos, ruta del logo) |
| `consulta1.scx` | Consulta genérica con buscador y doble clic para seleccionar |
| `orden.scx` | Orden de exámenes por paciente/médico, impresión de orden |
| `prueba1.scx`, `heces.scx` | Captura de examen general de heces con parásitos, macroscópico y microscópico |
| `orina.scx` | Examen general de orina (físico-químico y sedimento) |
| `hematolo.scx` | Hematología con cuenta diferencial y pruebas especiales |
| `hemogram.scx` | Hemograma completo con nomenclatura de equipo |
| `quimica.scx` | Química sanguínea con 31 analitos, rango y unidad por resultado |
| `quimejor.scx` | Versión anterior de química (sin registros) |
| `diversos.scx` | Exámenes diversos libres con 4 observaciones |
| `bacteriolo.scx` | Cultivo, recuento y antibiograma (15 sensibles / 15 resistentes) |
| `antibiot.scx`, `bacteria.scx`, `tipo_cul.scx`, `cabeza.scx`, `parasito.scx`, `a_prueba.scx` | Altas/modificaciones de catálogos |
| `usuarios.scx` | Activación de usuarios y cambio de clave con el algoritmo propio |
| `impheces.scx` | Selección de paciente/examen para imprimir resultados |
| `hem_x_pac.scx`, `med_x_exa.scx` | Estadísticas por paciente y por médico con año y mes |
| `copia_se.scx`, `restaura.scx`, `reindexa.scx`, `depurar.scx` | Respaldo, restauración, reindexación y borrado masivo |
| `acerca_d.scx` | Información del sistema |

## 7. Propuesta de modelo relacional SQLite

Criterios: conservar cada valor existente, normalizar lo que hoy está duplicado, no inventar
parámetros ni rangos, y dejar el esquema abierto para nuevos exámenes sin añadir columnas.

**Núcleo administrativo**

```text
clinica (id, nombre, direccion, cod_regente, nombre_regente, telefono, fax, ruta_logo, updated_at)
roles (id, nombre, descripcion)
permisos (id, clave, descripcion)                 -- RBAC configurable
rol_permiso (rol_id, permiso_id)
usuarios (id, legacy_id, username UNIQUE, rol_id, password_hash, estado, debe_cambiar_clave,
          intentos_fallidos, bloqueado_hasta, created_at)
medicos (id, legacy_id UNIQUE, nombres, apellidos, sexo, direccion, consultorio,
         telefono_consultorio, telefono_2, telefono_3, activo, agregado, desactivado)
pacientes (id, legacy_id UNIQUE, nombres, apellidos, sexo, fecha_nacimiento, edad_anios,
           edad_meses, medico_id, direccion, telefono, observaciones, created_at)
```

**Catálogos**

```text
tipos_examen (id, legacy_id, codigo, nombre, activo)
pruebas_quimicas (id, legacy_id, codigo, nombre, unidad, rango_referencia, activo)
rangos_referencia (id, prueba_id, sexo, edad_min, edad_max, valor_min, valor_max, texto, activo)
tipos_muestra (id, legacy_id, nombre)
microorganismos (id, legacy_id, abreviatura, nombre)
antimicrobianos (id, legacy_id, abreviatura, nombre)
morfologias_cabeza (id, legacy_id, nombre)
valores_cantidad_parasitos (id, legacy_id, valor, descripcion)
```

**Operación y resultados** (cabecera común + detalle normalizado; las tablas anchas del origen
se convierten en filas de parámetro, conservando rango y unidad aplicados)

```text
ordenes (id, legacy_id, paciente_id, medico_id, usuario_id, fecha, validada, fecha_validacion,
         observaciones)
orden_detalle (orden_id, examen_id)
examenes_realizados (id, legacy_id, paciente_id, medico_id, usuario_id, tipo_examen_id,
                     fecha_examen, orden_id NULL, observaciones, estado,
                     aprobado_por, fecha_aprobacion, created_at)
resultados_parametro (id, examen_realizado_id, prueba_id NULL, codigo_parametro,
                      valor_numerico, valor_texto, unidad, rango_texto,
                      fuera_de_rango, orden_visual)
resultados_parasitos (id, examen_realizado_id, parasito_codigo, presente, cantidad, observacion)
bacteriologia (id, legacy_id, examen_realizado_id, bacteria_id, muestra_id, recuento, observaciones)
antibiograma (id, bacteriologia_id, antimicrobiano_id, interpretacion)
```

Mapeo de las tablas anchas: cada columna de `heces_enca` (salvo cabecera) → fila de
`resultados_parametro` con `codigo_parametro` = nombre original (`COLOR`, `ASCARIS_HU`, …) o de
`resultados_parasitos`; `quimica` → 31 filas por examen con su `RANGO_*` y `M_RANGO*`;
`orina_fis` y `hematologia` igual. Así se preserva el dato y el rango histórico sin depender del
catálogo actual.

**Soporte**

```text
auditoria (id, usuario_id, accion, entidad, entidad_id, detalle, ip, created_at)
respaldos (id, ruta, bytes, checksum, cifrado, created_at)
migraciones_dbf (id, archivo, tabla_destino, filas_leidas, filas_importadas, filas_rechazadas,
                 ejecutado_en, detalle_json)
```

Índices mínimos: `pacientes(apellidos, nombres)`, `pacientes(legacy_id)` único,
`examenes_realizados(paciente_id, fecha_examen)`, `examenes_realizados(tipo_examen_id, fecha_examen)`,
`resultados_parametro(examen_realizado_id)`, `usuarios(username)` único.

## 8. Plan de migración

1. **Preparación**: copiar la carpeta `ApliOcon` a un directorio de solo lectura y trabajar
   siempre sobre la copia; registrar hash de cada `.dbf`/`.fpt`.
2. **Importador**: lector DBF en Rust (o proceso Node puntual) que respete `latin1`/cp1252,
   `D8`/`T8` → ISO-8601, `L` → 0/1, campos `N` con decimales y memo `.fpt`.
3. **Staging**: cargar cada DBF a tablas `legacy_*` sin transformar, para poder comparar y
   reintentar sin volver a leer el origen.
4. **Transformación por orden**: catálogos → médicos → usuarios → pacientes → correlativo →
   exámenes realizados → parámetros/parásitos → bacteriología/antibiograma.
5. **Claves**: usar `legacy_id` en todas las tablas para conservar el código original
   (`COD_PACIEN`, `COD_HECES`, …) y permitir trazabilidad.
6. **Contadores**: sembrar `correlativo` con `MAX(código)` de cada tabla, no con el valor de la
   fila de correlativo (ya desfasado).
7. **Duplicados**: detectar por `legacy_id` y por (apellidos, nombres, fecha_nacimiento) sin
   bloquear; los casos se resuelven en revisión manual y se registran en `migraciones_dbf`.
8. **Huérfanos**: cada resultado sin paciente se importa a una tabla de cuarentena
   (`resultados_huerfanos`) con su código original, en lugar de descartarse.
9. **Contraseñas**: no se pueden convertir a Argon2id de forma segura desde el esquema actual;
   se importa el usuario con `debe_cambiar_clave = 1` y clave temporal entregada por el
   administrador. Nunca se registra la clave en logs.
10. **Estadísticas**: `esta_exa`, `esta_pac`, `esta_med` no se importan como fuente de verdad;
    se recalculan con consultas sobre los resultados migrados y se comparan con los totales
    originales (el desfase se documenta como diferencia esperada).
11. **Verificación**: conteo por tabla, suma de códigos, muestras aleatorias de 20 registros por
    área comparadas campo a campo, y verificación de que los totales por examen/año coinciden.
12. **Informe**: generar `migraciones_dbf` con leídas/importadas/rechazadas y un reporte legible.

## 9. Riesgos técnicos detectados

| # | Riesgo | Evidencia |
| --- | --- | --- |
| 1 | Contraseñas reversibles (`ASC+17` + `û`) y truncadas a 40 caracteres | `validar.scx::convertir`, `usuario.CLAVE C40` |
| 2 | Sin integridad referencial: resultados huérfanos | `diversos` 13.230/66.123 (20,01%), `orina_fis` 856 (2,12%), `quimica` 200 (1,70%), `heces_enca` 230 (0,87%), `bacteriolo` 35 (1,88%), `hematologia` 10 (1,25%) |
| 3 | `esta_pac.COD_PACIEN` es C4 y los códigos llegan a 70.937: estadística por paciente truncada | 155.984 filas, valores de 4 caracteres |
| 4 | Código de paciente duplicado | 69.875 filas, 69.874 códigos únicos |
| 5 | Tablas copia/respaldo mezcladas con las operativas | `Copia (1) de diversos.dbf` (1.857), `Proyecto/Respaldo/esta_exa.dbf` |
| 6 | Tablas vacías o abandonadas que confunden el modelo | `detalle`, `quimejor`, `ex_qui`, `orina_mic`, `flagelo`, `repetido`, `prueba`, `esta_hem`, `borrame` |
| 7 | `orden_de` prácticamente sin uso (5 filas, todas sin paciente válido) | conteo y verificación de códigos |
| 8 | Campos con `ñ` o guiones bajos finales (`AÑO`, `DIRECCION_`, `TRICHURIS_`) | esquemas de `esta_exa`, `medico`, `heces_enca` |
| 9 | Fechas `T8` (fecha-hora) conviviendo con `D8`, y `SET DATE BRITISH` en el arranque | `ejecucion.prg`, tablas de resultados |
| 10 | Química y heces muy denormalizadas (100 y 64 columnas) | esquemas |
| 11 | Estadísticas por día/examen acumuladas sin depuración (159.155 filas) | `esta_exa` |
| 12 | Datos de usuario duplicados como texto (`COD_USUARI` C20, `INGRESADOX`) | esquemas de resultados |
| 13 | Algoritmo de código de paciente no atómico entre estaciones | `datos_pa.scx` (contador + `MAX`) |
| 14 | Validación de duplicado por nombre desactivada (código comentado) | `datos_pa.scx` líneas 120–127 |
| 15 | `datos_labo` guarda una única fila con ruta de imagen absoluta | esquema |
| 16 | Tablas OLE `ESTHEMPA`/`ESTMEDEX` sin equivalente útil en SQLite | campos `General` |
| 17 | Reportes y formularios con rutas absolutas `C:\APLIOCON\…` | `ejecucion.prg`, `GENERAL.MPR` |
| 18 | `SEXO` vacío en 359 pacientes: un `CHECK`/`NOT NULL` estricto rompe la migración | medición completa de `paciente.dbf` |
| 19 | 1.512 pacientes sin fecha de nacimiento; edad y meses a veces nulos o calculados a mano | medición completa de `paciente.dbf` |
| 20 | Códigos de paciente no secuenciales desde 1 (el primero es 1000) | muestra de `paciente.dbf` |

## 10. Reconciliación con la auditoría externa (primera parte)

Contrasté el documento de auditoría entregado aparte contra el código y los datos. Esto es lo que
coincide y lo que hay que corregir antes de usarlo como base de la Fase 3.

**Confirmado en el código**

- 33 formularios en `Formularios` + `CORRELATIVO.SCX`; 16 reportes; 3 intentos de acceso; estado
  `A`/`D`; ofuscación reversible `CHR(ASC(car)+17) + 'û'`.
- Conversión Urea ↔ Nitrógeno ureico con factor **2.14**: `quimica.scx`, métodos
  `ThisForm.txtUrea.Value=(This.value*2.14)` y `ThisForm.txtNitrogeno_ure.Value=(This.value/2.14)`.
- Volumen histórico: 530.805 registros en total, no 520.000.

**No verificado o incorrecto**

- **Globulina, relación A/G y bilirrubina indirecta**: esas fórmulas no aparecen en los 590 métodos
  extraídos. Pueden vivir en propiedades del control o en código que el extractor no captura; no
  deben documentarse como reglas hasta confirmarlas abriendo el formulario.
- **Constantes corpusculares (VCM, GBCM, CHBCM)**: tampoco aparecen en el código extraído; sólo la
  habilitación de los campos. Pendiente de verificación.
- **Niveles de acceso**: el único comportamiento explícito en todo el código es `Nivel_C != 3`
  (11 ocurrencias). No existe pantalla que asigne nivel: `usuarios.scx` sólo activa/desactiva
  (`Replace Usuario.Estado WITH "A"/"D"`) y cambia la clave. La matriz "1=Admin, 2=Laboratorista,
  3=Digitador" no está respaldada por el código y contradice que el nivel 3 bloquee la edición de
  datos del paciente.
- **"Se resolvió implementando FileShare.ReadWrite"**: no existe importador ni código de lectura
  concurrente; este análisis leyó los archivos en modo lectura y la migración aún no está escrita.
- **"Revertir la clave original"**: no es recomendable materializar la contraseña en claro. El
  camino seguro es comparar el valor ofuscado heredado en el primer inicio de sesión y rehashear a
  Argon2id en ese momento, sin registrar ni conservar el texto plano.
- **Inventario de tablas**: el DBC declara 32; la auditoría lista 24. Faltan las 8 tablas vacías y
  auxiliares (`detalle`, `quimejor`, `ex_qui`, `orina_mic`, `esta_hem`, `flagelo`, `repetido`,
  `borrame`) y las de detalle parasitológico (`metazoarios`, `protozoario`), además de `ex_hem`.
- **Conteos**: `esta_med` tiene 157.410 filas y `esta_pac` 155.984 según la cabecera DBF (no
  157.409 / 155.983); no hay registros marcados como borrados en ninguna de las dos.
- **RBAC configurable**: hoy los permisos no se administran desde la aplicación; sólo se activa o
  desactiva la cuenta. La administración de roles es funcionalidad nueva, no migración.

- **Fechas `T8`**: decodificadas correctamente (día juliano + milisegundos). El rango real de
altas es 2007-02-06 a 2026-11-10; el inventario anterior las mostraba ilegibles.
- **`SEXO` vacío**: 359 pacientes sin sexo. El DDL propuesto por la auditoría externa declara
  `CHECK(sexo IN ('MASCULINO','FEMENINO','M','F'))`, que rechazaría esos 359 registros. Hay que
  admitir `NULL`/vacío o mapearlos explícitamente antes de insertar.
- **Códigos iniciales**: el paciente más antiguo es 1000 y el médico 7000; sembrar secuencias con
  `AUTOINCREMENT` desde 1 es correcto, pero nunca hay que asumir que los `legacy_id` son continuos.

**Decisión pendiente de modelo**

La auditoría externa propone tablas anchas con JSON (`parasitos_json`, `cilindros_json`,
`rangos_json`); este documento propone normalizar los resultados en `resultados_parametro`. Ambas
conservan los datos, pero el JSON no permite comparar valores contra rangos en SQL (requisito de
"resultados fuera de rango"). Recomendación: **híbrido** — tablas anchas para conservar el registro
histórico tal cual y `resultados_parametro` para los parámetros con rango y para reportes.

## 11. Diferencias con el esqueleto ya creado en `clinica/`

El esquema preliminar en `src-tauri/src/database/mod.rs` no cubre lo anterior: le faltan
`ordenes` reales (hoy `orden_de` casi no se usa), catálogos, parásitos, antibiograma
normalizado, auditoría, rangos configurables y el mapeo de `COD_USUARI` textual. Se reemplazará
en la Fase 3 por migraciones versionadas basadas en la sección 7.

## 12. Preguntas que requieren confirmación del negocio

1. ¿El nivel 3 debe tener acceso total o es el nivel restringido? Hoy los formularios le
   deshabilitan la edición de datos del paciente y no hay usuarios con ese nivel.
2. ¿Se deben conservar los rangos históricos tal como se guardaron en cada resultado, o
   recalcularlos con el catálogo nuevo? (La propuesta conserva ambos.)
3. ¿`diversos` con 20% de huérfanos corresponde a exámenes de pacientes eliminados? ¿Se
   conservan en cuarentena?
4. ¿Los 7 usuarios actuales son los definitivos y con qué roles?
5. ¿`esta_pac`/`esta_med`/`esta_exa` se conservan como histórico o se recalculan?
6. ¿El nombre comercial es SACIPELAC (texto de la interfaz) o ApliOcon (carpeta/proyecto)?
