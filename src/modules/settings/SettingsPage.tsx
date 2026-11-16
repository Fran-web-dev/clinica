import React, { useEffect, useState } from 'react';
import {
  Building2,
  Database,
  HardDriveDownload,
  Save,
  RefreshCw,
} from 'lucide-react';
import {
  fetchSettings,
  updateSettings,
  runMigration,
  triggerBackup,
} from '../../infrastructure/tauri-commands';
import { ClinicSettings } from '../../shared/types';
import { AlertBanner } from '../../shared/components/AlertBanner';

export const SettingsPage: React.FC = () => {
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
    } finally {
      setSaving(false);
    }
  };

  const handleRunMigration = async () => {
    setMigrating(true);
    setStatusBanner(null);
    try {
      const msg = await runMigration();
      setStatusBanner(msg);
    } catch (err) {
      setStatusBanner(`Aviso de migración: ${String(err)}`);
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
              Mantenimiento y Migración FoxPro
            </h2>
          </div>

          <p className="text-xs text-[#5f6368] leading-relaxed">
            Sincroniza directamente las tablas originales de Visual FoxPro 9.0 ubicadas en{' '}
            <code className="rounded bg-[#f1f3f4] px-1.5 py-0.5 font-mono text-[#1a73e8]">
              Proyecto/*.dbf
            </code>{' '}
            hacia el motor local SQLite (<code className="font-mono">apliocon.db</code>).
          </p>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleRunMigration}
              disabled={migrating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1a73e8] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1557b0] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${migrating ? 'animate-spin' : ''}`} />
              {migrating
                ? 'Importando tablas .DBF...'
                : 'Sincronizar Datos desde Proyecto/*.dbf'}
            </button>

            <button
              type="button"
              onClick={handleBackup}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#dadce0] bg-white px-4 py-2.5 text-xs font-medium text-[#1a73e8] hover:bg-[#f8faff]"
            >
              <HardDriveDownload className="h-4 w-4" />
              Crear Copia de Respaldo SQLite (.db)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
