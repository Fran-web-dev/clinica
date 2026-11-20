import React from 'react';

export interface ImmunologyFormState {
  muestra: string;
  includeFebriles: boolean;
  includePcr: boolean;
  includeLatexRa: boolean;
  includeAso: boolean;
  tificoO: string;
  tificoH: string;
  paratificoA: string;
  paratificoB: string;
  brucellaAbortus: string;
  proteusOx19: string;
  pcrResultado: string;
  pcrValorNormal: string;
  latexRaResultado: string;
  latexRaValorNormal: string;
  asoResultado: string;
  asoValorNormal: string;
  observacionesExtra: string;
}

export const DEFAULT_ORINA_DETAILS: Record<string, string> = {
  color: 'AMARILLO',
  aspecto: 'LIMPIO',
  ph: '6.0',
  densidad: '1020',
  nitritos: 'NEGATIVO',
  glucosa: 'NORMAL',
  proteina: 'NEGATIVO',
  pigmentosBiliares: 'NEGATIVO',
  cuerposCetonicos: 'NEGATIVO',
  urobilinogeno: 'NORMAL',
  hemoglobina: 'NEGATIVO',
  sangreOculta: 'NEGATIVO',
  hematies: '0-1',
  leucocitos: '1-2',
  celulasEpiteliales: 'ESCASAS',
  cristales: 'NO SE OBSERVAN',
  bacterias: 'ESCASAS',
  cilindros: 'NO SE OBSERVAN',
  granulosos: 'NO SE OBSERVAN',
  leucocitarios: 'NO SE OBSERVAN',
  hematicos: 'NO SE OBSERVAN',
  hialinos: 'NO SE OBSERVAN',
  otros: 'NO SE OBSERVAN',
  observaciones: 'EXAMEN GENERAL DE ORINA NORMAL',
};

export const DEFAULT_HECES_DETAILS: Record<string, string> = {
  color: 'CAFE',
  consistencia: 'PASTOSA',
  mucus: 'NEGATIVO',
  sangreOculta: 'NEGATIVO',
  leucocitos: '0-1',
  hematies: '0-1',
  bacterias: 'NO SE OBSERVAN',
  levaduras: 'NO SE OBSERVAN',
  macroscopico: 'MODERADOS',
  microscopico: 'MODERADOS',
  observaciones: 'NO SE OBSERVAN PARASITOS',
};

export const DEFAULT_IMMUNOLOGY_STATE: ImmunologyFormState = {
  muestra: 'SANGRE',
  includeFebriles: true,
  includePcr: true,
  includeLatexRa: true,
  includeAso: true,
  tificoO: 'NEGATIVO',
  tificoH: 'NEGATIVO',
  paratificoA: 'NEGATIVO',
  paratificoB: 'NEGATIVO',
  brucellaAbortus: 'NEGATIVO',
  proteusOx19: 'NEGATIVO',
  pcrResultado: 'NEGATIVA',
  pcrValorNormal: 'Menor de 6 mg/L',
  latexRaResultado: 'NEGATIVO',
  latexRaValorNormal: 'Hasta 20 UI/ml',
  asoResultado: 'NEGATIVO',
  asoValorNormal: 'Hasta 200 UI/ml',
  observacionesExtra: '',
};

const PARASITE_QUANTITIES = [
  'NO SE OBSERVAN',
  '+ ESCASOS',
  '++ MODERADOS',
  '+++ ABUNDANTES',
  'SI SE OBSERVAN',
];

const PROTOZOA_ROWS: Array<{ label: string; quistesKey: string; activosKey: string }> = [
  {
    label: 'Entamoeba histolytica',
    quistesKey: 'Entamoeba histolytica quistes',
    activosKey: 'Entamoeba histolytica activos',
  },
  {
    label: 'Entamoeba coli',
    quistesKey: 'Entamoeba coli quistes',
    activosKey: 'Entamoeba coli activos',
  },
  {
    label: 'Giardia lamblia',
    quistesKey: 'Giardia lamblia quistes',
    activosKey: 'Giardia lamblia activos',
  },
  {
    label: 'Chilomastix mesnili',
    quistesKey: 'Chilomastix quistes',
    activosKey: 'Chilomastix activos',
  },
  {
    label: 'Endolimax nana',
    quistesKey: 'Endolimax nana quistes',
    activosKey: 'Endolimax nana activos',
  },
  {
    label: 'Otros Protozoarios',
    quistesKey: 'Otros quistes',
    activosKey: 'Otros activos',
  },
];

const METAZOA_ROWS: Array<{ label: string; huevosKey: string; larvasKey: string }> = [
  { label: 'Ascaris lumbricoides', huevosKey: 'Ascaris huevos', larvasKey: 'Ascaris larvas' },
  { label: 'Trichuris trichiura', huevosKey: 'Trichuris huevos', larvasKey: 'Trichuris larvas' },
  { label: 'Uncinaria sp.', huevosKey: 'Uncinaria huevos', larvasKey: 'Uncinaria larvas' },
  { label: 'Hymenolepis nana', huevosKey: 'Hymenolepis huevos', larvasKey: 'Hymenolepis larvas' },
  {
    label: 'Strongyloides stercoralis',
    huevosKey: 'Strongyloides huevos',
    larvasKey: 'Strongyloides larvas',
  },
  { label: 'Otros Metazoarios', huevosKey: 'Otros huevos', larvasKey: 'Otras larvas' },
];

export function buildImmunologyDetails(state: ImmunologyFormState): {
  examenRealizado: string;
  muestra: string;
  observaciones: string;
} {
  const selectedNames: string[] = [];
  const blocks: string[] = [];

  if (state.includeFebriles) {
    selectedNames.push('ANTÍGENOS FEBRILES');
    blocks.push(
      [
        'ANTÍGENOS FEBRILES:',
        `  SALMONELLA "O" GRUPO D (TÍFICO O): ${state.tificoO || 'NEGATIVO'}`,
        `  SALMONELLA "H" GRUPO d (TÍFICO H): ${state.tificoH || 'NEGATIVO'}`,
        `  SALMONELLA "O" GRUPO A (PARATÍFICO A): ${state.paratificoA || 'NEGATIVO'}`,
        `  SALMONELLA "O" GRUPO B (PARATÍFICO B): ${state.paratificoB || 'NEGATIVO'}`,
        `  BRUCELLA ABORTUS: ${state.brucellaAbortus || 'NEGATIVO'}`,
        `  PROTEUS OX-19: ${state.proteusOx19 || 'NEGATIVO'}`,
      ].join('\n')
    );
  }

  if (state.includePcr) {
    selectedNames.push('PROTEÍNA C REACTIVA (P.C.R.)');
    const vn = state.pcrValorNormal.trim();
    blocks.push(
      `PROTEÍNA "C" REACTIVA (P.C.R.): ${state.pcrResultado || 'NEGATIVA'}${
        vn ? ` (Valor Normal: ${vn})` : ''
      }`
    );
  }

  if (state.includeLatexRa) {
    selectedNames.push('LÁTEX R.A.');
    const vn = state.latexRaValorNormal.trim();
    blocks.push(
      `LÁTEX R.A. (FACTOR REUMATOIDEO): ${state.latexRaResultado || 'NEGATIVO'}${
        vn ? ` (Valor Normal: ${vn})` : ''
      }`
    );
  }

  if (state.includeAso) {
    selectedNames.push('ANTI-ESTREPTOLISINA "O"');
    const vn = state.asoValorNormal.trim();
    blocks.push(
      `ANTI-ESTREPTOLISINA "O" (A.S.O.): ${state.asoResultado || 'NEGATIVO'}${
        vn ? ` (Valor Normal: ${vn})` : ''
      }`
    );
  }

  if (state.observacionesExtra.trim()) {
    blocks.push(`OBSERVACIONES: ${state.observacionesExtra.trim()}`);
  }

  const examenRealizado =
    selectedNames.length === 1
      ? selectedNames[0]
      : selectedNames.length > 1
        ? `INMUNOLOGÍA (${selectedNames.join(' · ')})`
        : 'INMUNOLOGÍA';

  return {
    examenRealizado,
    muestra: state.muestra.trim() || 'SANGRE',
    observaciones: blocks.join('\n'),
  };
}

interface TextSuggestInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  listId?: string;
  options?: string[];
}

function TextSuggestInput({ label, value, onChange, listId, options }: TextSuggestInputProps) {
  return (
    <div>
      <label className="block text-[11px] font-medium uppercase text-[#5f6368] mb-1">
        {label}
      </label>
      <input
        type="text"
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-[#dadce0] px-3 py-1.5 text-sm focus:border-[#1a73e8] focus:outline-none bg-white"
      />
      {listId && options && (
        <datalist id={listId}>
          {options.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>
      )}
    </div>
  );
}

interface ObservacionesFieldProps {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  rows?: number;
}

export function ObservacionesField({
  label = 'Observaciones',
  value,
  onChange,
  placeholder,
  rows = 4,
}: ObservacionesFieldProps) {
  return (
    <div>
      <label className="block text-[11px] font-medium uppercase text-[#5f6368] mb-1">
        {label}
      </label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-h-[104px] rounded-xl border border-[#dadce0] px-3.5 py-2.5 text-sm focus:border-[#1a73e8] focus:ring-2 focus:ring-[#1a73e8]/20 focus:outline-none bg-white resize-y"
      />
    </div>
  );
}

interface OrinaCaptureSectionProps {
  details: Record<string, string>;
  onChange: (key: string, val: string) => void;
}

export const OrinaCaptureSection: React.FC<OrinaCaptureSectionProps> = ({
  details,
  onChange,
}) => {
  const get = (k: string) => details[k] ?? DEFAULT_ORINA_DETAILS[k] ?? '';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#1a73e8]">
          Examen Físico - Químico de Orina
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <TextSuggestInput
            label="Color"
            value={get('color')}
            onChange={(v) => onChange('color', v)}
            listId="orina-color-opts"
            options={['AMARILLO', 'AMBAR', 'ROJIZO', 'BLANQUECINO', 'VERDOSO']}
          />
          <TextSuggestInput
            label="Aspecto"
            value={get('aspecto')}
            onChange={(v) => onChange('aspecto', v)}
            listId="orina-aspecto-opts"
            options={['LIMPIO', 'LIGERAMENTE TURBIO', 'TURBIO']}
          />
          <TextSuggestInput
            label="Reacción (pH)"
            value={get('ph')}
            onChange={(v) => onChange('ph', v)}
            listId="orina-ph-opts"
            options={['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0']}
          />
          <TextSuggestInput
            label="Densidad"
            value={get('densidad')}
            onChange={(v) => onChange('densidad', v)}
            listId="orina-densidad-opts"
            options={['1005', '1010', '1015', '1020', '1025', '1030']}
          />
          <TextSuggestInput
            label="Nitritos"
            value={get('nitritos')}
            onChange={(v) => onChange('nitritos', v)}
            listId="orina-posneg-opts"
            options={['NEGATIVO', 'POSITIVO', '--------------']}
          />
          <TextSuggestInput
            label="Glucosa"
            value={get('glucosa')}
            onChange={(v) => onChange('glucosa', v)}
            listId="orina-glucosa-opts"
            options={['NORMAL', 'NEGATIVO', '+', '++', '+++', '++++']}
          />
          <TextSuggestInput
            label="Proteínas"
            value={get('proteina')}
            onChange={(v) => onChange('proteina', v)}
            listId="orina-prot-opts"
            options={['NEGATIVO', 'TRAZAS', '+', '++', '+++']}
          />
          <TextSuggestInput
            label="Pigmentos Biliares"
            value={get('pigmentosBiliares')}
            onChange={(v) => onChange('pigmentosBiliares', v)}
            listId="orina-posneg-opts"
          />
          <TextSuggestInput
            label="Cuerpos Cetónicos"
            value={get('cuerposCetonicos')}
            onChange={(v) => onChange('cuerposCetonicos', v)}
            listId="orina-posneg-opts"
          />
          <TextSuggestInput
            label="Urobilinógeno"
            value={get('urobilinogeno')}
            onChange={(v) => onChange('urobilinogeno', v)}
            listId="orina-uro-opts"
            options={['NORMAL', 'AUMENTADO', 'NEGATIVO']}
          />
          <TextSuggestInput
            label="Hemoglobina"
            value={get('hemoglobina')}
            onChange={(v) => onChange('hemoglobina', v)}
            listId="orina-posneg-opts"
          />
          <TextSuggestInput
            label="Sangre Oculta"
            value={get('sangreOculta')}
            onChange={(v) => onChange('sangreOculta', v)}
            listId="orina-posneg-opts"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#1a73e8]">
          Examen Microscópico y Cilindros
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <TextSuggestInput
            label="Hematíes (x campo)"
            value={get('hematies')}
            onChange={(v) => onChange('hematies', v)}
            listId="orina-cel-campo"
            options={['0-1', '1-2', '3-6', '6-10', 'ABUNDANTES', 'NO SE OBSERVAN']}
          />
          <TextSuggestInput
            label="Leucocitos (x campo)"
            value={get('leucocitos')}
            onChange={(v) => onChange('leucocitos', v)}
            listId="orina-cel-campo"
          />
          <TextSuggestInput
            label="Células Epiteliales"
            value={get('celulasEpiteliales')}
            onChange={(v) => onChange('celulasEpiteliales', v)}
            listId="orina-cant-opts"
            options={['NO SE OBSERVAN', 'ESCASAS', 'MODERADAS', 'ABUNDANTES']}
          />
          <TextSuggestInput
            label="Cristales"
            value={get('cristales')}
            onChange={(v) => onChange('cristales', v)}
            listId="orina-cristales-opts"
            options={[
              'NO SE OBSERVAN',
              'OXALATO DE CALCIO',
              'URATOS AMORFOS',
              'ACIDO URICO',
              'FOSFATOS AMORFOS',
              'FILAMENTO MUCOIDE',
            ]}
          />
          <TextSuggestInput
            label="Bacterias"
            value={get('bacterias')}
            onChange={(v) => onChange('bacterias', v)}
            listId="orina-cant-opts"
          />
          <TextSuggestInput
            label="Cilindros"
            value={get('cilindros')}
            onChange={(v) => onChange('cilindros', v)}
            listId="orina-cant-opts"
          />
          <TextSuggestInput
            label="Cilindros Granulosos"
            value={get('granulosos')}
            onChange={(v) => onChange('granulosos', v)}
            listId="orina-cant-opts"
          />
          <TextSuggestInput
            label="Cilindros Leucocitarios"
            value={get('leucocitarios')}
            onChange={(v) => onChange('leucocitarios', v)}
            listId="orina-cant-opts"
          />
          <TextSuggestInput
            label="Cilindros Hemáticos"
            value={get('hematicos')}
            onChange={(v) => onChange('hematicos', v)}
            listId="orina-cant-opts"
          />
          <TextSuggestInput
            label="Cilindros Hialinos"
            value={get('hialinos')}
            onChange={(v) => onChange('hialinos', v)}
            listId="orina-cant-opts"
          />
          <TextSuggestInput
            label="Otros Cilindros"
            value={get('otros')}
            onChange={(v) => onChange('otros', v)}
            listId="orina-cant-opts"
          />
        </div>
        <ObservacionesField
          value={get('observaciones')}
          onChange={(v) => onChange('observaciones', v)}
        />
      </div>
    </div>
  );
};

interface HecesCaptureSectionProps {
  details: Record<string, string>;
  parasitos: Record<string, string>;
  onChange: (key: string, val: string) => void;
  onParasiteChange: (key: string, val: string) => void;
}

export const HecesCaptureSection: React.FC<HecesCaptureSectionProps> = ({
  details,
  parasitos,
  onChange,
  onParasiteChange,
}) => {
  const get = (k: string) => details[k] ?? DEFAULT_HECES_DETAILS[k] ?? '';
  const positiveParasites = Object.entries(parasitos).filter(
    ([, v]) => v && v !== 'NO SE OBSERVAN'
  );

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#1a73e8]">
          Examen Coprológico General (Heces)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <TextSuggestInput
            label="Color"
            value={get('color')}
            onChange={(v) => onChange('color', v)}
            listId="heces-color-opts"
            options={['CAFE', 'AMARILLO', 'VERDOSO', 'OSCURO', 'NEGRO']}
          />
          <TextSuggestInput
            label="Consistencia"
            value={get('consistencia')}
            onChange={(v) => onChange('consistencia', v)}
            listId="heces-consist-opts"
            options={['PASTOSA', 'LIQUIDA', 'BLANDA', 'DURA']}
          />
          <TextSuggestInput
            label="Mucus"
            value={get('mucus')}
            onChange={(v) => onChange('mucus', v)}
            listId="heces-posneg-opts"
            options={['NEGATIVO', 'POSITIVO', 'ESCASO', 'MODERADO']}
          />
          <TextSuggestInput
            label="Sangre Oculta"
            value={get('sangreOculta')}
            onChange={(v) => onChange('sangreOculta', v)}
            listId="heces-sangre-opts"
            options={['NEGATIVO', 'POSITIVO', '----------']}
          />
          <TextSuggestInput
            label="Leucocitos"
            value={get('leucocitos')}
            onChange={(v) => onChange('leucocitos', v)}
            listId="heces-cel-opts"
            options={['0-1', '1-2', '3-6', '6-10', 'ABUNDANTES', 'NO SE OBSERVAN']}
          />
          <TextSuggestInput
            label="Hematíes"
            value={get('hematies')}
            onChange={(v) => onChange('hematies', v)}
            listId="heces-cel-opts"
          />
          <TextSuggestInput
            label="Bacterias"
            value={get('bacterias')}
            onChange={(v) => onChange('bacterias', v)}
            listId="heces-cant-opts"
            options={['NO SE OBSERVAN', 'ESCASAS', 'MODERADAS', 'ABUNDANTES']}
          />
          <TextSuggestInput
            label="Levaduras"
            value={get('levaduras')}
            onChange={(v) => onChange('levaduras', v)}
            listId="heces-cant-opts"
          />
          <TextSuggestInput
            label="Restos Macroscópicos"
            value={get('macroscopico')}
            onChange={(v) => onChange('macroscopico', v)}
            listId="heces-restos-opts"
            options={['ESCASOS', 'MODERADOS', 'ABUNDANTES', 'NO SE OBSERVAN']}
          />
          <TextSuggestInput
            label="Restos Microscópicos"
            value={get('microscopico')}
            onChange={(v) => onChange('microscopico', v)}
            listId="heces-restos-opts"
          />
        </div>
      </div>

      {/* Protozoarios y Metazoarios (estructura original FoxPro heces.scx) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#dadce0] bg-white p-3 space-y-2">
          <div className="grid grid-cols-12 text-[10px] font-semibold uppercase text-[#1a73e8] border-b border-[#dadce0] pb-1">
            <span className="col-span-6">Protozoarios</span>
            <span className="col-span-3 text-center">Quistes</span>
            <span className="col-span-3 text-center">Activos</span>
          </div>
          {PROTOZOA_ROWS.map((row) => (
            <div key={row.label} className="grid grid-cols-12 items-center gap-1.5 text-xs">
              <span className="col-span-6 text-[#202124] truncate" title={row.label}>
                {row.label}
              </span>
              <select
                value={parasitos[row.quistesKey] || 'NO SE OBSERVAN'}
                onChange={(e) => onParasiteChange(row.quistesKey, e.target.value)}
                className="col-span-3 rounded border border-[#dadce0] px-1 py-1 text-[11px] bg-white focus:border-[#1a73e8] focus:outline-none"
              >
                {PARASITE_QUANTITIES.map((q) => (
                  <option key={q} value={q}>
                    {q === 'NO SE OBSERVAN' ? '—' : q}
                  </option>
                ))}
              </select>
              <select
                value={parasitos[row.activosKey] || 'NO SE OBSERVAN'}
                onChange={(e) => onParasiteChange(row.activosKey, e.target.value)}
                className="col-span-3 rounded border border-[#dadce0] px-1 py-1 text-[11px] bg-white focus:border-[#1a73e8] focus:outline-none"
              >
                {PARASITE_QUANTITIES.map((q) => (
                  <option key={q} value={q}>
                    {q === 'NO SE OBSERVAN' ? '—' : q}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#dadce0] bg-white p-3 space-y-2">
          <div className="grid grid-cols-12 text-[10px] font-semibold uppercase text-[#1a73e8] border-b border-[#dadce0] pb-1">
            <span className="col-span-6">Metazoarios</span>
            <span className="col-span-3 text-center">Huevos</span>
            <span className="col-span-3 text-center">Larvas</span>
          </div>
          {METAZOA_ROWS.map((row) => (
            <div key={row.label} className="grid grid-cols-12 items-center gap-1.5 text-xs">
              <span className="col-span-6 text-[#202124] truncate" title={row.label}>
                {row.label}
              </span>
              <select
                value={parasitos[row.huevosKey] || 'NO SE OBSERVAN'}
                onChange={(e) => onParasiteChange(row.huevosKey, e.target.value)}
                className="col-span-3 rounded border border-[#dadce0] px-1 py-1 text-[11px] bg-white focus:border-[#1a73e8] focus:outline-none"
              >
                {PARASITE_QUANTITIES.map((q) => (
                  <option key={q} value={q}>
                    {q === 'NO SE OBSERVAN' ? '—' : q}
                  </option>
                ))}
              </select>
              <select
                value={parasitos[row.larvasKey] || 'NO SE OBSERVAN'}
                onChange={(e) => onParasiteChange(row.larvasKey, e.target.value)}
                className="col-span-3 rounded border border-[#dadce0] px-1 py-1 text-[11px] bg-white focus:border-[#1a73e8] focus:outline-none"
              >
                {PARASITE_QUANTITIES.map((q) => (
                  <option key={q} value={q}>
                    {q === 'NO SE OBSERVAN' ? '—' : q}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {positiveParasites.length > 0 && (
        <div className="rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] px-3 py-2 text-xs text-[#1967d2]">
          <span className="font-semibold">Hallazgos parasitológicos seleccionados: </span>
          {positiveParasites.map(([k, v]) => `${k} (${v})`).join(' · ')}
        </div>
      )}

      <ObservacionesField
        label="Observaciones de Heces"
        value={get('observaciones')}
        onChange={(v) => onChange('observaciones', v)}
      />
    </div>
  );
};

interface InmunologiaCaptureSectionProps {
  value: ImmunologyFormState;
  onChange: (next: ImmunologyFormState) => void;
}

export const InmunologiaCaptureSection: React.FC<InmunologiaCaptureSectionProps> = ({
  value,
  onChange,
}) => {
  const update = (patch: Partial<ImmunologyFormState>) => onChange({ ...value, ...patch });

  const selectSingle = (target: 'febriles' | 'pcr' | 'latex' | 'aso' | 'all') => {
    update({
      includeFebriles: target === 'febriles' || target === 'all',
      includePcr: target === 'pcr' || target === 'all',
      includeLatexRa: target === 'latex' || target === 'all',
      includeAso: target === 'aso' || target === 'all',
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#1a73e8]">
            Pruebas de Inmunología
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => selectSingle('febriles')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo Febriles
            </button>
            <button
              type="button"
              onClick={() => selectSingle('pcr')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo P.C.R.
            </button>
            <button
              type="button"
              onClick={() => selectSingle('latex')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo Látex R.A.
            </button>
            <button
              type="button"
              onClick={() => selectSingle('aso')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo A.S.O.
            </button>
            <button
              type="button"
              onClick={() => selectSingle('all')}
              className="rounded-full border border-[#d2e3fc] bg-[#e8f0fe] px-2.5 py-1 text-[11px] font-medium text-[#1a73e8] hover:bg-[#d2e3fc] cursor-pointer"
            >
              Perfil Completo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includeFebriles}
              onChange={(e) => update({ includeFebriles: e.target.checked })}
            />
            Antígenos Febriles
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includePcr}
              onChange={(e) => update({ includePcr: e.target.checked })}
            />
            Proteína C Reactiva
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includeLatexRa}
              onChange={(e) => update({ includeLatexRa: e.target.checked })}
            />
            Látex R.A.
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includeAso}
              onChange={(e) => update({ includeAso: e.target.checked })}
            />
            Anti-Estreptolisina "O"
          </label>
        </div>

        <TextSuggestInput
          label="Muestra"
          value={value.muestra}
          onChange={(v) => update({ muestra: v })}
          listId="imm-muestra-opts"
          options={['SANGRE', 'SUERO SANGUÍNEO']}
        />
      </div>

      {value.includeFebriles && (
        <div className="rounded-2xl border border-[#dadce0] bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold uppercase text-[#1a73e8]">
            Antígenos Febriles (Reacciones Febriles)
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextSuggestInput
              label='Salmonella "O" Grupo D (Tífico O)'
              value={value.tificoO}
              onChange={(v) => update({ tificoO: v })}
              listId="febriles-titulos"
              options={[
                'NEGATIVO',
                'POSITIVO 1:20',
                'POSITIVO 1:40',
                'POSITIVO 1:80',
                'POSITIVO 1:160',
                'POSITIVO 1:320',
              ]}
            />
            <TextSuggestInput
              label='Salmonella "H" Grupo d (Tífico H)'
              value={value.tificoH}
              onChange={(v) => update({ tificoH: v })}
              listId="febriles-titulos"
            />
            <TextSuggestInput
              label='Salmonella "O" Grupo A (Paratífico A)'
              value={value.paratificoA}
              onChange={(v) => update({ paratificoA: v })}
              listId="febriles-titulos"
            />
            <TextSuggestInput
              label='Salmonella "O" Grupo B (Paratífico B)'
              value={value.paratificoB}
              onChange={(v) => update({ paratificoB: v })}
              listId="febriles-titulos"
            />
            <TextSuggestInput
              label="Brucella abortus"
              value={value.brucellaAbortus}
              onChange={(v) => update({ brucellaAbortus: v })}
              listId="febriles-titulos"
            />
            <TextSuggestInput
              label="Proteus OX-19"
              value={value.proteusOx19}
              onChange={(v) => update({ proteusOx19: v })}
              listId="febriles-titulos"
            />
          </div>
        </div>
      )}

      {(value.includePcr || value.includeLatexRa || value.includeAso) && (
        <div className="rounded-2xl border border-[#dadce0] bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold uppercase text-[#1a73e8]">
            Marcadores Serológicos e Inflamatorios
          </h5>
          <div className="space-y-3">
            {value.includePcr && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextSuggestInput
                  label='Proteína "C" Reactiva (P.C.R.)'
                  value={value.pcrResultado}
                  onChange={(v) => update({ pcrResultado: v })}
                  listId="imm-pcr-opts"
                  options={['NEGATIVA', 'POSITIVA', '6 mg/L', '12 mg/L', '24 mg/L', '48 mg/L', '96 mg/L']}
                />
                <TextSuggestInput
                  label="Valor Normal P.C.R."
                  value={value.pcrValorNormal}
                  onChange={(v) => update({ pcrValorNormal: v })}
                />
              </div>
            )}
            {value.includeLatexRa && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextSuggestInput
                  label="Látex R.A. (Factor Reumatoideo)"
                  value={value.latexRaResultado}
                  onChange={(v) => update({ latexRaResultado: v })}
                  listId="imm-latex-opts"
                  options={['NEGATIVO', 'POSITIVO', '20 UI/ml', '40 UI/ml', '80 UI/ml', '160 UI/ml']}
                />
                <TextSuggestInput
                  label="Valor Normal Látex R.A."
                  value={value.latexRaValorNormal}
                  onChange={(v) => update({ latexRaValorNormal: v })}
                />
              </div>
            )}
            {value.includeAso && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextSuggestInput
                  label='Anti-Estreptolisina "O" (A.S.O.)'
                  value={value.asoResultado}
                  onChange={(v) => update({ asoResultado: v })}
                  listId="imm-aso-opts"
                  options={['NEGATIVO', 'POSITIVO', '200 UI/ml', '400 UI/ml', '800 UI/ml']}
                />
                <TextSuggestInput
                  label="Valor Normal A.S.O."
                  value={value.asoValorNormal}
                  onChange={(v) => update({ asoValorNormal: v })}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <ObservacionesField
        label="Observaciones Adicionales (Opcional)"
        value={value.observacionesExtra}
        onChange={(v) => update({ observacionesExtra: v })}
        placeholder="Notas clínicas opcionales..."
      />
    </div>
  );
};

export interface QuimicaFormState {
  includePerfil: boolean;
  includeTolerancia: boolean;
  includeCreatinina24h: boolean;
  glucosa: string;
  colesterol: string;
  trigliceridos: string;
  nitrogenoUreico: string;
  urea: string;
  creatinina: string;
  acidoUrico: string;
  proteinasTotales: string;
  albumina: string;
  globulina: string;
  relacionAg: string;
  bilirrubinaTotal: string;
  bilirrubinaDirecta: string;
  bilirrubinaIndirecta: string;
  glucosaAyunas: string;
  orinaAyunas: string;
  glucosa1h: string;
  orina1h: string;
  glucosa2h: string;
  orina2h: string;
  glucosa3h: string;
  orina3h: string;
  creatininaSangre24h: string;
  creatininaOrina24h: string;
  volumenOrina24h: string;
  depuracionCreatinina24h: string;
  observaciones: string;
}

export const DEFAULT_QUIMICA_STATE: QuimicaFormState = {
  includePerfil: true,
  includeTolerancia: false,
  includeCreatinina24h: false,
  glucosa: '92',
  colesterol: '185',
  trigliceridos: '140',
  nitrogenoUreico: '14.0',
  urea: '30.0',
  creatinina: '0.9',
  acidoUrico: '4.8',
  proteinasTotales: '7.2',
  albumina: '4.4',
  globulina: '2.8',
  relacionAg: '1.57',
  bilirrubinaTotal: '0.8',
  bilirrubinaDirecta: '0.2',
  bilirrubinaIndirecta: '0.6',
  glucosaAyunas: '',
  orinaAyunas: 'NORMAL',
  glucosa1h: '',
  orina1h: 'NORMAL',
  glucosa2h: '',
  orina2h: 'NORMAL',
  glucosa3h: '',
  orina3h: 'NORMAL',
  creatininaSangre24h: '',
  creatininaOrina24h: '',
  volumenOrina24h: '',
  depuracionCreatinina24h: '',
  observaciones: 'PERFIL BIOQUIMICO NORMAL',
};

export function buildQuimicaDetails(state: QuimicaFormState): Record<string, string> {
  const out: Record<string, string> = {};
  if (state.includePerfil) {
    out.glucosa = state.glucosa;
    out.colesterol = state.colesterol;
    out.trigliceridos = state.trigliceridos;
    out.nitrogenoUreico = state.nitrogenoUreico;
    out.urea = state.urea;
    out.creatinina = state.creatinina;
    out.acidoUrico = state.acidoUrico;
    out.proteinasTotales = state.proteinasTotales;
    out.albumina = state.albumina;
    out.globulina = state.globulina;
    out.relacionAg = state.relacionAg;
    out.bilirrubinaTotal = state.bilirrubinaTotal;
    out.bilirrubinaDirecta = state.bilirrubinaDirecta;
    out.bilirrubinaIndirecta = state.bilirrubinaIndirecta;
  }
  if (state.includeTolerancia) {
    out.glucosaAyunas = state.glucosaAyunas.trim();
    out.orinaAyunas = state.orinaAyunas.trim();
    out.glucosa1h = state.glucosa1h.trim();
    out.orina1h = state.orina1h.trim();
    out.glucosa2h = state.glucosa2h.trim();
    out.orina2h = state.orina2h.trim();
    out.glucosa3h = state.glucosa3h.trim();
    out.orina3h = state.orina3h.trim();
  }
  if (state.includeCreatinina24h) {
    out.creatininaSangre24h = state.creatininaSangre24h.trim();
    out.creatininaOrina24h = state.creatininaOrina24h.trim();
    out.volumenOrina24h = state.volumenOrina24h.trim();
    out.depuracionCreatinina24h = state.depuracionCreatinina24h.trim();
  }
  out.observaciones = state.observaciones.trim();
  return out;
}

interface QuimicaCaptureSectionProps {
  value: QuimicaFormState;
  onChange: (next: QuimicaFormState) => void;
}

export const QuimicaCaptureSection: React.FC<QuimicaCaptureSectionProps> = ({
  value,
  onChange,
}) => {
  const updateField = (key: keyof QuimicaFormState, val: string) => {
    const next = { ...value, [key]: val };
    if (key === 'nitrogenoUreico') {
      const bun = parseFloat(val);
      if (!isNaN(bun)) next.urea = (bun * 2.14).toFixed(2);
    } else if (key === 'urea') {
      const urea = parseFloat(val);
      if (!isNaN(urea) && urea > 0) next.nitrogenoUreico = (urea / 2.14).toFixed(2);
    }
    if (key === 'proteinasTotales' || key === 'albumina') {
      const pt = parseFloat(next.proteinasTotales || '0');
      const alb = parseFloat(next.albumina || '0');
      if (!isNaN(pt) && !isNaN(alb) && pt >= alb) {
        const glob = pt - alb;
        next.globulina = glob.toFixed(2);
        if (glob > 0) next.relacionAg = (alb / glob).toFixed(2);
      }
    }
    if (key === 'bilirrubinaTotal' || key === 'bilirrubinaDirecta') {
      const bt = parseFloat(next.bilirrubinaTotal || '0');
      const bd = parseFloat(next.bilirrubinaDirecta || '0');
      if (!isNaN(bt) && !isNaN(bd) && bt >= bd) {
        next.bilirrubinaIndirecta = (bt - bd).toFixed(2);
      }
    }
    if (
      key === 'creatininaSangre24h' ||
      key === 'creatininaOrina24h' ||
      key === 'volumenOrina24h'
    ) {
      const sang = parseFloat(next.creatininaSangre24h.replace(/,/g, '') || '0');
      const orin = parseFloat(next.creatininaOrina24h.replace(/,/g, '') || '0');
      const vol = parseFloat(next.volumenOrina24h.replace(/,/g, '') || '0');
      if (sang > 0 && orin > 0 && vol > 0) {
        next.depuracionCreatinina24h = String(Math.round((orin * vol) / (144 * sang)));
      }
    }
    onChange(next);
  };

  const selectPreset = (mode: 'perfil' | 'tolerancia' | 'creat24' | 'all') => {
    const nextObs =
      mode === 'tolerancia' || mode === 'creat24'
        ? value.observaciones === 'PERFIL BIOQUIMICO NORMAL'
          ? ''
          : value.observaciones
        : value.observaciones;
    onChange({
      ...value,
      includePerfil: mode === 'perfil' || mode === 'all',
      includeTolerancia: mode === 'tolerancia' || mode === 'all',
      includeCreatinina24h: mode === 'creat24' || mode === 'all',
      observaciones: nextObs,
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#dadce0] bg-[#f8f9fa] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#1a73e8]">
            Pruebas de Química Sanguínea
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => selectPreset('perfil')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo Perfil General
            </button>
            <button
              type="button"
              onClick={() => selectPreset('tolerancia')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo Tolerancia Glucosa
            </button>
            <button
              type="button"
              onClick={() => selectPreset('creat24')}
              className="rounded-full border border-[#dadce0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#e8f0fe] hover:text-[#1a73e8] cursor-pointer"
            >
              Solo Creatinina Orina 24h
            </button>
            <button
              type="button"
              onClick={() => selectPreset('all')}
              className="rounded-full border border-[#d2e3fc] bg-[#e8f0fe] px-2.5 py-1 text-[11px] font-medium text-[#1a73e8] hover:bg-[#d2e3fc] cursor-pointer"
            >
              Incluir Todas
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includePerfil}
              onChange={(e) => onChange({ ...value, includePerfil: e.target.checked })}
            />
            Perfil Bioquímico
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includeTolerancia}
              onChange={(e) => onChange({ ...value, includeTolerancia: e.target.checked })}
            />
            Tolerancia a la Glucosa
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-[#dadce0] bg-white px-3 py-2 text-xs font-medium text-[#202124] cursor-pointer">
            <input
              type="checkbox"
              checked={value.includeCreatinina24h}
              onChange={(e) => onChange({ ...value, includeCreatinina24h: e.target.checked })}
            />
            Creatinina en Orina 24 Horas
          </label>
        </div>
      </div>

      {value.includePerfil && (
        <div className="rounded-2xl border border-[#dadce0] bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold uppercase text-[#1a73e8]">
            Perfil Bioquímico General
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <TextSuggestInput label="Glucosa (mg/dL)" value={value.glucosa} onChange={(v) => updateField('glucosa', v)} />
            <TextSuggestInput label="Colesterol Total (mg/dL)" value={value.colesterol} onChange={(v) => updateField('colesterol', v)} />
            <TextSuggestInput label="Triglicéridos (mg/dL)" value={value.trigliceridos} onChange={(v) => updateField('trigliceridos', v)} />
            <TextSuggestInput label="Nitrógeno Ureico (BUN)" value={value.nitrogenoUreico} onChange={(v) => updateField('nitrogenoUreico', v)} />
            <TextSuggestInput label="Urea (mg/dL)" value={value.urea} onChange={(v) => updateField('urea', v)} />
            <TextSuggestInput label="Creatinina (mg/dL)" value={value.creatinina} onChange={(v) => updateField('creatinina', v)} />
            <TextSuggestInput label="Ácido Úrico (mg/dL)" value={value.acidoUrico} onChange={(v) => updateField('acidoUrico', v)} />
            <TextSuggestInput label="Proteínas Totales (g/dL)" value={value.proteinasTotales} onChange={(v) => updateField('proteinasTotales', v)} />
            <TextSuggestInput label="Albúmina (g/dL)" value={value.albumina} onChange={(v) => updateField('albumina', v)} />
            <TextSuggestInput label="Globulina (g/dL)" value={value.globulina} onChange={(v) => updateField('globulina', v)} />
            <TextSuggestInput label="Relación A/G" value={value.relacionAg} onChange={(v) => updateField('relacionAg', v)} />
            <TextSuggestInput label="Bilirrubina Total" value={value.bilirrubinaTotal} onChange={(v) => updateField('bilirrubinaTotal', v)} />
            <TextSuggestInput label="Bilirrubina Directa" value={value.bilirrubinaDirecta} onChange={(v) => updateField('bilirrubinaDirecta', v)} />
            <TextSuggestInput label="Bilirrubina Indirecta" value={value.bilirrubinaIndirecta} onChange={(v) => updateField('bilirrubinaIndirecta', v)} />
          </div>
        </div>
      )}

      {value.includeTolerancia && (
        <div className="rounded-2xl border border-[#dadce0] bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold uppercase text-[#1a73e8]">
            Tolerancia a la Glucosa
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextSuggestInput
              label="Glucosa en Ayunas (mg/dL)"
              value={value.glucosaAyunas}
              onChange={(v) => updateField('glucosaAyunas', v)}
            />
            <TextSuggestInput
              label="Orina en Ayunas"
              value={value.orinaAyunas}
              onChange={(v) => updateField('orinaAyunas', v)}
              listId="tol-orina-opts"
              options={['NORMAL', 'NEGATIVA', 'POSITIVA', '+', '++', '+++']}
            />
            <TextSuggestInput
              label="Primera Hora (mg/dL)"
              value={value.glucosa1h}
              onChange={(v) => updateField('glucosa1h', v)}
            />
            <TextSuggestInput
              label="Orina 1ª Hora"
              value={value.orina1h}
              onChange={(v) => updateField('orina1h', v)}
              listId="tol-orina-opts"
            />
            <TextSuggestInput
              label="Segunda Hora (mg/dL)"
              value={value.glucosa2h}
              onChange={(v) => updateField('glucosa2h', v)}
            />
            <TextSuggestInput
              label="Orina 2ª Hora"
              value={value.orina2h}
              onChange={(v) => updateField('orina2h', v)}
              listId="tol-orina-opts"
            />
            <TextSuggestInput
              label="Tercera Hora (mg/dL)"
              value={value.glucosa3h}
              onChange={(v) => updateField('glucosa3h', v)}
            />
            <TextSuggestInput
              label="Orina 3ª Hora"
              value={value.orina3h}
              onChange={(v) => updateField('orina3h', v)}
              listId="tol-orina-opts"
            />
          </div>
        </div>
      )}

      {value.includeCreatinina24h && (
        <div className="rounded-2xl border border-[#dadce0] bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold uppercase text-[#1a73e8]">
            Creatinina en Orina de 24 Horas
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextSuggestInput
              label="Creatinina en Sangre (mg/dL)"
              value={value.creatininaSangre24h}
              onChange={(v) => updateField('creatininaSangre24h', v)}
            />
            <TextSuggestInput
              label="Creatinina en Orina (mg/dL)"
              value={value.creatininaOrina24h}
              onChange={(v) => updateField('creatininaOrina24h', v)}
            />
            <TextSuggestInput
              label="Volumen Orina 24 Horas (ml)"
              value={value.volumenOrina24h}
              onChange={(v) => updateField('volumenOrina24h', v)}
            />
            <TextSuggestInput
              label="Depuración de Creatinina 24h (ml/min)"
              value={value.depuracionCreatinina24h}
              onChange={(v) => updateField('depuracionCreatinina24h', v)}
            />
          </div>
        </div>
      )}

      <ObservacionesField
        value={value.observaciones}
        onChange={(v) => updateField('observaciones', v)}
      />
    </div>
  );
};
