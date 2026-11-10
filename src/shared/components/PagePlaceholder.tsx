import { Construction } from 'lucide-react';

interface PagePlaceholderProps {
  title: string;
  description: string;
  /** Fase del plan de migración en la que se implementará el módulo. */
  phase: string;
}

/**
 * Marcador de posición para módulos cuyo alcance todavía no fue implementado.
 * No simula funcionalidad: sólo documenta el estado real del módulo.
 */
export function PagePlaceholder({ title, description, phase }: PagePlaceholderProps) {
  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
        <p className="text-sm text-gray-500 mt-1">{description}</p>
      </header>

      <div className="flex items-start gap-3 rounded-xl border border-dashed border-gray-300 bg-white p-5">
        <Construction size={20} className="text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-gray-800">Módulo en preparación</p>
          <p className="text-sm text-gray-500 mt-1">
            Se implementa en la {phase} del plan de migración.
          </p>
        </div>
      </div>
    </section>
  );
}
