import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Database,
  HardDriveDownload,
  Save,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  fetchSettings,
  updateSettings,
  runMigration,
  triggerBackup,
  mergeDatabase,
} from '../../infrastructure/tauri-commands';
import { ClinicSettings } from '../../shared/types';
import { AlertBanner } from '../../shared/components/AlertBanner';
import { useDialog } from '../../app/providers/DialogProvider';
import { queryClient } from '../../app/providers/QueryProvider';

const MAX_MERGE_FILE_BYTES = 128 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('No se pudo leer el archivo seleccionado.'));
        return;
      }
      const commaIdx = reader.result.indexOf(',');
      resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export const SettingsPage: React.FC = () => {
  const { confirm, showAlert } = useDialog();
  const mergeFileInputRef = useRef<HTMLInputElement | null>(null);
  const [settings, setSettings] = useState<ClinicSettings>({
    id: 1,
    nombre: 'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS',
    direccion: '3a. Avenida Norte y Pasaje Don Rúa, San Salvador',
    codRegente: 1173,
    nombreRegente: 'Lic. Margarita Lara Posada',
    telefono: '2526-9734',
    fax: '',
    rutaLogo: 'C:\\APLIOCON\\IMAGENES\\MARIA09.JPG',
  });
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [merging, setMerging] = useState(false);
  const [dbfSourceDir, setDbfSourceDir] = useState('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings().then(setSettings);
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(settings);
      setStatusBanner('Datos institucionales del laboratorio actualizados correctamente.');
    } catch (err) {
      setStatusBanner(`Error al guardar configuración: ${String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRunMigration = async () => {
    const targetDesc = dbfSourceDir.trim()
      ? `la carpeta "${dbfSourceDir.trim()}"`
      : 'la carpeta local Proyecto/*.dbf';
    const ok = await confirm({
      title: 'Migrar todo el historial FoxPro (.dbf)',
      message: `Se importarán sin límite todos los pacientes, médicos, catálogo, órdenes y resultados históricos encontrados en ${targetDesc} hacia apliocon.db (sin sobrescribir registros actuales y creando antes un respaldo automático).`,
      confirmLabel: 'Migrar todo el historial',
      cancelLabel: 'Cancelar',
      variant: 'info',
    });
    if (!ok) return;

    setMigrating(true);
    setStatusBanner(null);
    try {
      const msg = await runMigration(dbfSourceDir);
      await queryClient.invalidateQueries();
      setStatusBanner(msg);
      await showAlert({
        title: 'Migración histórica completada',
        message: msg,
        variant: 'success',
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setStatusBanner(`Error en migración DBF: ${errMsg}`);
      await showAlert({
        title: 'Error en migración DBF',
        message: errMsg,
        variant: 'warning',
      });
    } finally {
      setMigrating(false);
    }
  };

  const handleBackup = async () => {
    try {
      const dest = await triggerBackup();
      setStatusBanner(`Respaldo de base de datos SQLite generado en: ${dest}`);
    } catch (err) {
      setStatusBanner(`Error al generar respaldo: ${String(err)}`);
    }
  };

  const handleMergeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size === 0 || file.size > MAX_MERGE_FILE_BYTES) {
      e.target.value = '';
      await showAlert({
        title: 'Archivo no válido',
        message: 'Seleccione un archivo SQLite (.db) válido de hasta 128 MB.',
        variant: 'warning',
      });
      return;
    }

    const ok = await confirm({
      title: 'Importar y fusionar otra BD (.db)',
      message: `Se fusionarán pacientes, médicos, catálogo, órdenes y resultados desde "${file.name}" hacia esta base de datos sin sobrescribir sus registros actuales. Se creará un respaldo preventivo automático antes de iniciar.`,
      confirmLabel: 'Iniciar fusión',
      cancelLabel: 'Cancelar',
      variant: 'info',
    });

    if (!ok) {
      e.target.value = '';
      return;
    }

    setMerging(true);
    setStatusBanner(null);
    try {
      const base64 = await readFileAsBase64(file);
      const summary = await mergeDatabase(base64, file.name);
      await queryClient.invalidateQueries();

      const countsLine =
        `Pacientes: +${summary.pacientesAdded} · Médicos: +${summary.medicosAdded} · ` +
        `Exámenes: +${summary.examenesAdded} · Órdenes: +${summary.ordenesAdded} · ` +
        `Resultados: +${summary.resultadosAdded} · Antibiogramas: +${summary.antibiogramasAdded} · ` +
        `Usuarios: +${summary.usuariosAdded} (Omitidos por coincidencia: ${summary.skippedDuplicates}).`;

      const warningsText =
        summary.warnings.length > 0 ? `\n\nAvisos:\n- ${summary.warnings.join('\n- ')}` : '';

      setStatusBanner(
        `Fusión completada desde "${summary.sourceName}". ${countsLine} Respaldo preventivo: ${summary.backupPath}`
      );
      await showAlert({
        title: 'Fusión de base de datos completada',
        message: `${countsLine}\n\nRespaldo preventivo guardado en:\n${summary.backupPath}${warningsText}`,
        variant: summary.warnings.length > 0 ? 'warning' : 'success',
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setStatusBanner(`Error al fusionar base de datos: ${errMsg}`);
      await showAlert({
        title: 'Error al fusionar base de datos',
        message: errMsg,
        variant: 'warning',
      });
    } finally {
      setMerging(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="text-xs font-medium text-[#1a73e8]">
          Configuración Institucional y Mantenimiento (datos_labo.dbf)
        </span>
        <h1 className="text-xl font-normal text-[#202124]">
          Parámetros del Laboratorio y Base de Datos
        </h1>
      </div>

      {statusBanner && (
        <AlertBanner
          variant={statusBanner.toLowerCase().includes('error') ? 'error' : 'success'}
          onClose={() => setStatusBanner(null)}
        >
          {statusBanner}
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-2 rounded-2xl border border-[#dadce0] bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[#dadce0] pb-3">
            <Building2 className="h-5 w-5 text-[#1a73e8]" />
            <h2 className="text-sm font-medium text-[#202124]">
              Datos Oficiales de la Institución (datos_labo.dbf)
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#444746] mb-1">
              Nombre Oficial del Laboratorio
            </label>
            <input
              type="text"
              value={settings.nombre}
              onChange={(e) => setSettings({ ...settings, nombre: e.target.value })}
              className="w-full rounded-lg border border-[#dadce0] px-3.5 py-2 text-sm font-medium focus:border-[#1a73e8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#444746] mb-1">
              Dirección Física
            </label>
            <input
              type="text"
              value={settings.direccion}
              onChange={(e) => setSettings({ ...settings, direccion: e.target.value })}
              className="w-full rounded-lg border border-[#dadce0] px-3.5 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#444746] mb-1">
                Teléfono de Contacto
              </label>
              <input
                type="text"
                value={settings.telefono}
                onChange={(e) => setSettings({ ...settings, telefono: e.target.value })}
                className="w-full rounded-lg border border-[#dadce0] px-3.5 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#444746] mb-1">
                Código J.V.P.L.C. / Regente
              </label>
              <input
                type="number"
                value={settings.codRegente}
                onChange={(e) => setSettings({ ...settings, codRegente: Number(e.target.value) })}
                className="w-full rounded-lg border border-[#dadce0] px-3.5 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#444746] mb-1">
                Profesional Regente
              </label>
              <input
                type="text"
                value={settings.nombreRegente}
                onChange={(e) => setSettings({ ...settings, nombreRegente: e.target.value })}
                className="w-full rounded-lg border border-[#dadce0] px-3.5 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#444746] mb-1">
                Ruta de Logo Institucional
              </label>
              <input
                type="text"
                value={settings.rutaLogo || ''}
                onChange={(e) => setSettings({ ...settings, rutaLogo: e.target.value })}
                className="w-full rounded-lg border border-[#dadce0] px-3.5 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end border-t border-[#dadce0]">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0]"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Guardando...' : 'Guardar Datos Institucionales'}
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-[#dadce0] bg-white p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-[#dadce0] pb-3">
            <Database className="h-5 w-5 text-[#1a73e8]" />
            <h2 className="text-sm font-medium text-[#202124]">
              Mantenimiento y Sincronización BD
            </h2>
          </div>

          <p className="text-xs text-[#5f6368] leading-relaxed">
            Migra <strong>todo el historial completo (sin límite)</strong> desde las tablas de
            Visual FoxPro (<code className="rounded bg-[#f1f3f4] px-1.5 py-0.5 font-mono text-[#1a73e8]">Proyecto/*.dbf</code>)
            hacia <code className="font-mono">apliocon.db</code> sin sobrescribir registros actuales.
          </p>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-[#444746] mb-1">
                Carpeta Proyecto origen (opcional — vacío = automática)
              </label>
              <input
                type="text"
                value={dbfSourceDir}
                onChange={(e) => setDbfSourceDir(e.target.value)}
                placeholder="Ej. C:\APLIOCON\Proyecto o D:\Respaldo\Proyecto"
                disabled={migrating || merging}
                className="w-full rounded-lg border border-[#dadce0] px-3 py-1.5 text-xs font-mono focus:border-[#1a73e8] focus:outline-none disabled:bg-[#f8f9fa]"
              />
            </div>

            <button
              type="button"
              onClick={handleRunMigration}
              disabled={migrating || merging}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1a73e8] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1557b0] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${migrating ? 'animate-spin' : ''}`} />
              {migrating
                ? 'Migrando historial completo .DBF...'
                : 'Migrar Todo el Historial desde Proyecto/*.dbf'}
            </button>

            <button
              type="button"
              onClick={handleBackup}
              disabled={merging}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#dadce0] bg-white px-4 py-2.5 text-xs font-medium text-[#1a73e8] hover:bg-[#f8faff] disabled:opacity-50"
            >
              <HardDriveDownload className="h-4 w-4" />
              Crear Copia de Respaldo SQLite (.db)
            </button>
          </div>

          <div className="border-t border-[#dadce0] pt-4 space-y-3">
            <p className="text-xs text-[#5f6368] leading-relaxed">
              ¿Tienes otra PC con datos diferentes? Importa su archivo{' '}
              <code className="font-mono">.db</code> (generado con respaldo o tras cerrar la app)
              para fusionar pacientes, médicos, órdenes y resultados sin perder ni sobrescribir los
              actuales.
            </p>
            <input
              ref={mergeFileInputRef}
              type="file"
              accept=".db,.sqlite,.sqlite3"
              onChange={handleMergeFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => mergeFileInputRef.current?.click()}
              disabled={merging || migrating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#e8f0fe] px-4 py-2.5 text-xs font-medium text-[#1967d2] hover:bg-[#d2e3fc] disabled:opacity-50"
            >
              <Upload className={`h-4 w-4 ${merging ? 'animate-pulse' : ''}`} />
              {merging
                ? 'Fusionando base de datos...'
                : 'Importar y Fusionar otra BD (.db)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
