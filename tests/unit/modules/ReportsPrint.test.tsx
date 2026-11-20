/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PatientDetailPage } from '../../../src/modules/patients/PatientDetailPage';
import { ReportsPage } from '../../../src/modules/reports/ReportsPage';
import { ResultsPage } from '../../../src/modules/results/ResultsPage';
import type { ClinicSettings, ExamResult, Patient } from '../../../src/shared/types';

const mockFetchPatients = vi.fn();
const mockFetchResults = vi.fn();
const mockFetchSettings = vi.fn();

vi.mock('../../../src/infrastructure/tauri-commands', () => ({
  fetchPatients: (...args: unknown[]) => mockFetchPatients(...args),
  fetchResults: (...args: unknown[]) => mockFetchResults(...args),
  fetchSettings: (...args: unknown[]) => mockFetchSettings(...args),
  addResult: vi.fn(),
  removeResult: vi.fn(),
}));

vi.mock('../../../src/app/providers/DialogProvider', () => ({
  useDialog: () => ({
    confirm: vi.fn().mockResolvedValue(true),
    showAlert: vi.fn().mockResolvedValue(undefined),
  }),
}));

const SETTINGS: ClinicSettings = {
  id: 1,
  nombre: 'LABORATORIO CLINICO MARIA AUXILIADORA - SALESIANOS',
  direccion: '3a. Avenida Norte y Pasaje Don Rúa, San Salvador',
  codRegente: 1173,
  nombreRegente: 'Lic. Margarita Lara Posada',
  telefono: '2526-9734',
  fax: '',
  rutaLogo: 'C:\\APLIOCON\\IMAGENES\\MARIA09.JPG',
};

const HISTORICAL_PATIENT: Patient = {
  id: 30236,
  legacyId: 30236,
  nombres: 'ROSA ELENA',
  apellidos: 'MARTINEZ RENDEROS',
  sexo: 'FEMENINO',
  edadAnos: 42,
  edadMeses: 0,
  telefono: '2222-1111',
  direccion: 'SAN SALVADOR',
};

const HISTORICAL_ORINA: ExamResult = {
  id: 88,
  legacyId: 88,
  tipo: 'ORINA',
  pacienteId: 30236,
  pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
  pacienteSexo: 'FEMENINO',
  pacienteEdad: 42,
  fechaExamen: '2024-03-15 09:30:00',
  resumen: 'Amarillo | pH 6.0',
  detalles: {
    color: 'Amarillo',
    aspecto: 'Limpio',
    ph: '6.0',
  },
};

const HISTORICAL_QUIMICA: ExamResult = {
  id: 99,
  legacyId: 99,
  tipo: 'QUIMICA',
  pacienteId: 30236,
  pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
  pacienteSexo: 'FEMENINO',
  pacienteEdad: 42,
  fechaExamen: '2024-03-15 09:45:00',
  resumen: 'Glucosa 92 mg/dL',
  detalles: {
    glucosa: '92 mg/dL',
    observaciones: 'Valores dentro de rango normal',
  },
};

describe('Flujo Imprimir Boleta y Reportes Oficiales', () => {
  let printSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    try {
      window.localStorage?.clear();
    } catch {
      // Ignore if Node experimental webstorage getter throws
    }
    mockFetchSettings.mockResolvedValue(SETTINGS);
    printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
  });

  afterEach(() => {
    printSpy?.mockRestore();
    cleanup();
  });

  it('PatientDetailPage consulta paciente histórico por ID y enlaza Imprimir Boleta con patientId, resultId y tipo', async () => {
    mockFetchPatients.mockResolvedValue([HISTORICAL_PATIENT]);
    mockFetchResults.mockResolvedValue([HISTORICAL_ORINA, HISTORICAL_QUIMICA]);

    render(
      <MemoryRouter initialEntries={['/patients/30236']}>
        <Routes>
          <Route path="/patients/:id" element={<PatientDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('ROSA ELENA MARTINEZ RENDEROS');

    expect(mockFetchPatients).toHaveBeenCalledWith('30236', 50, 0);
    expect(mockFetchResults).toHaveBeenCalledWith('ALL', 30236);

    const headerPrintLink = screen.getByRole('link', { name: /Imprimir Boleta/i });
    expect(headerPrintLink).toHaveAttribute('href', '/reports?patientId=30236');

    const examPrintLinks = screen.getAllByRole('link', { name: /^Imprimir$/i });
    expect(examPrintLinks[0]).toHaveAttribute(
      'href',
      '/reports?patientId=30236&resultId=88&tipo=ORINA'
    );
    expect(examPrintLinks[1]).toHaveAttribute(
      'href',
      '/reports?patientId=30236&resultId=99&tipo=QUIMICA'
    );
  });

  it('ReportsPage filtra por paciente histórico, selecciona el examen indicado y ejecuta window.print()', async () => {
    mockFetchResults.mockResolvedValue([HISTORICAL_ORINA, HISTORICAL_QUIMICA]);
    mockFetchPatients.mockResolvedValue([HISTORICAL_PATIENT]);

    render(
      <MemoryRouter
        initialEntries={['/reports?patientId=30236&resultId=99&tipo=QUIMICA']}
      >
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText(/ROSA ELENA , MARTINEZ RENDEROS/);

    expect(mockFetchResults).toHaveBeenCalledWith('ALL', 30236, 100);
    expect(screen.getByText('Exámen de Química')).toBeInTheDocument();
    expect(screen.getByText(/Código Examen Química:/i)).toBeInTheDocument();
    expect(screen.getByText('Lic. Margarita Lara Posada')).toBeInTheDocument();

    const printBtn = screen.getByRole('button', { name: /Imprimir Reporte Oficial/i });
    expect(printBtn).toBeEnabled();
    fireEvent.click(printBtn);

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('ReportsPage deshabilita impresión y nunca muestra boleta de otro paciente si patientId no tiene resultados', async () => {
    mockFetchResults.mockImplementation(async (_tipo?: string, pacienteId?: number) => {
      if (pacienteId === 99999) return [];
      return [HISTORICAL_ORINA];
    });

    render(
      <MemoryRouter initialEntries={['/reports?patientId=99999']}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText(/No se encontraron boletas registradas para el paciente #99999/i);

    const printBtn = screen.getByRole('button', { name: /Imprimir Reporte Oficial/i });
    expect(printBtn).toBeDisabled();
    fireEvent.click(printBtn);

    expect(printSpy).not.toHaveBeenCalled();
  });

  it('ReportsPage muestra "—" sin inventar 0 años y encuentra boletas históricas al buscar por código', async () => {
    const unknownAgePatient: Patient = {
      id: 1,
      legacyId: 1,
      nombres: 'PACIENTE',
      apellidos: 'SIN EDAD',
      sexo: 'MASCULINO',
    };
    const recentNoAge: ExamResult = {
      id: 1,
      legacyId: 1,
      tipo: 'ORINA',
      pacienteId: 1,
      pacienteNombre: 'PACIENTE SIN EDAD',
      fechaExamen: '2026-11-18 08:00:00',
      resumen: 'Normal',
      detalles: { color: 'Amarillo' },
    };
    const historicalOcon: ExamResult = {
      id: 500,
      legacyId: 500,
      tipo: 'HECES',
      pacienteId: 1500,
      pacienteNombre: 'CARLOS OCON',
      pacienteSexo: 'MASCULINO',
      pacienteEdad: 35,
      fechaExamen: '2024-05-10 08:00:00',
      resumen: 'Negativo',
      detalles: { color: 'Café' },
    };

    mockFetchResults.mockImplementation(async (_tipo?: string, pacienteId?: number) => {
      if (pacienteId === 1500) return [historicalOcon];
      return [recentNoAge];
    });
    mockFetchPatients.mockImplementation(async (query?: string) => {
      if (query === '1') return [unknownAgePatient];
      if (query === '1500') {
        return [{ ...unknownAgePatient, id: 1500, legacyId: 1500, nombres: 'CARLOS', apellidos: 'OCON', edadAnos: 35 }];
      }
      return [];
    });

    render(
      <MemoryRouter initialEntries={['/reports']}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText(/PACIENTE , SIN EDAD/);
    const dashCells = screen.getAllByText('—');
    expect(dashCells.length).toBeGreaterThanOrEqual(2);

    const searchInput = screen.getByPlaceholderText('Buscar boleta o paciente en tiempo real...');
    fireEvent.change(searchInput, { target: { value: '#1500' } });

    await waitFor(() => {
      expect(mockFetchResults).toHaveBeenCalledWith('ALL', 1500, 100);
    });

    const carlosButton = await screen.findByText('CARLOS OCON');
    fireEvent.click(carlosButton);

    await screen.findByText(/CARLOS , OCON/);
    fireEvent.click(screen.getByRole('button', { name: /Imprimir Reporte Oficial/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('ResultsPage navega desde el botón Imprimir Boleta al reporte exacto y permite imprimir', async () => {
    mockFetchResults.mockImplementation(async (_tipo?: string, pacienteId?: number) => {
      if (pacienteId === 30236) return [HISTORICAL_ORINA];
      return [HISTORICAL_ORINA];
    });
    mockFetchPatients.mockResolvedValue([HISTORICAL_PATIENT]);

    render(
      <MemoryRouter initialEntries={['/results']}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    );

    const rowPrintBtn = await screen.findByTitle('Imprimir Boleta');
    fireEvent.click(rowPrintBtn);

    await screen.findByText(/ROSA ELENA , MARTINEZ RENDEROS/);
    expect(screen.getByText('Exámen General de Orina')).toBeInTheDocument();
    expect(screen.getByText('Exámen Físico - Químico')).toBeInTheDocument();
    expect(screen.getByText('Exámen Microscópico')).toBeInTheDocument();
    expect(screen.getByText('6.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Imprimir Reporte Oficial/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('ReportsPage renderiza boleta de Heces y Orina con el formato oficial .frx completo', async () => {
    const hecesResult: ExamResult = {
      id: 28560,
      legacyId: 28560,
      tipo: 'HECES',
      pacienteId: 30236,
      pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
      pacienteSexo: 'FEMENINO',
      pacienteEdad: 42,
      fechaExamen: '2026-11-18 11:09:30',
      resumen: 'Color: CAFE',
      detalles: {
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
        parasitosMap: {
          'Entamoeba histolytica quistes': '+ ESCASOS',
          'Ascaris huevos': '++',
        },
      },
    };
    const orinaResult: ExamResult = {
      id: 45413,
      legacyId: 45413,
      tipo: 'ORINA',
      pacienteId: 30236,
      pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
      pacienteSexo: 'FEMENINO',
      pacienteEdad: 42,
      fechaExamen: '2026-11-18 11:07:47',
      resumen: 'Color: AMARILLO',
      detalles: {
        color: 'AMARILLO',
        aspecto: 'LIMPIO',
        ph: 7,
        densidad: 1005,
        nitritos: 'NEGATIVO',
        glucosa: 'NORMAL',
        proteina: 'NEGATIVO',
        pigmentosBiliares: 'NEGATIVO',
        cuerposCetonicos: 'NEGATIVO',
        urobilinogeno: 'NORMAL',
        sangreOculta: 'NEGATIVO',
        hemoglobina: 'NEGATIVO',
        hematies: '0-1',
        leucocitos: '1-2',
        celulasEpiteliales: 'ESCASAS',
        bacterias: 'ESCASAS',
        sedimentosMap: {
          Granulosos: '1-2',
          'Otros elementos': 'OXALATO DE CALCIO',
        },
        observaciones: '',
      },
    };

    mockFetchResults.mockResolvedValue([hecesResult, orinaResult]);
    mockFetchPatients.mockResolvedValue([HISTORICAL_PATIENT]);

    render(
      <MemoryRouter initialEntries={['/reports?patientId=30236&resultId=28560&tipo=HECES']}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('Exámen General de Heces');
    expect(screen.getByText('Código Exámen de Heces:')).toBeInTheDocument();
    expect(screen.getByText('Restos Alimenticios')).toBeInTheDocument();
    expect(screen.getByText('Protozoarios')).toBeInTheDocument();
    expect(screen.getByText('Metazoarios')).toBeInTheDocument();
    expect(screen.getByText('Entamoeba histolytica')).toBeInTheDocument();
    expect(screen.getByText('Ascaris lumbricoides')).toBeInTheDocument();
    expect(screen.getByText('+ ESCASOS')).toBeInTheDocument();
    expect(screen.getByText('++')).toBeInTheDocument();
    expect(screen.getByText('Observacion')).toBeInTheDocument();

    // Cambiar a boleta de Orina
    fireEvent.click(screen.getByText('Color: AMARILLO'));
    await screen.findByText('Exámen General de Orina');
    expect(screen.getByText('Código Exámen de Orina:')).toBeInTheDocument();
    expect(screen.getByText('Exámen Físico - Químico')).toBeInTheDocument();
    expect(screen.getByText('Exámen Microscópico')).toBeInTheDocument();
    expect(screen.getByText('7.00')).toBeInTheDocument();
    expect(screen.getByText('P Biliares')).toBeInTheDocument();
    expect(screen.getByText('Ery/µl')).toBeInTheDocument();
    expect(screen.getByText('OXALATO DE CALCIO')).toBeInTheDocument();
  });

  it('ReportsPage en Química Tolerancia a la Glucosa solo muestra Valor Normal en GLUCOSA EN AYUNAS', async () => {
    const tolResult: ExamResult = {
      id: 777,
      legacyId: 777,
      tipo: 'QUIMICA',
      pacienteId: 30236,
      pacienteNombre: 'ROSA ELENA MARTINEZ RENDEROS',
      pacienteSexo: 'FEMENINO',
      pacienteEdad: 42,
      fechaExamen: '2026-11-20 08:00:00',
      resumen: 'Tol. Glucosa: Ayunas 98 / 1h 158 / 2h 121 / 3h 91 mg/dL',
      detalles: {
        glucosaAyunas: '98',
        orinaAyunas: 'NORMAL',
        glucosa1h: '158',
        orina1h: 'NORMAL',
        glucosa2h: '121',
        orina2h: 'NORMAL',
        glucosa3h: '91',
        orina3h: 'NORMAL',
      },
    };

    mockFetchResults.mockResolvedValue([tolResult]);
    mockFetchPatients.mockResolvedValue([HISTORICAL_PATIENT]);

    render(
      <MemoryRouter initialEntries={['/reports?patientId=30236&resultId=777&tipo=QUIMICA']}>
        <Routes>
          <Route path="/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('TOLERANCIA A LA GLUCOSA');
    expect(screen.getByText('GLUCOSA EN AYUNAS')).toBeInTheDocument();
    expect(screen.getByText('PRIMERA HORA')).toBeInTheDocument();
    expect(screen.getByText('SEGUNDA HORA')).toBeInTheDocument();
    expect(screen.getByText('TERCERA HORA')).toBeInTheDocument();
    expect(screen.getAllByText('60 - 110 mg/dl')).toHaveLength(1);
    expect(screen.queryByText(/Hasta 180 mg\/dl/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hasta 140 mg\/dl/i)).not.toBeInTheDocument();
  });
});
