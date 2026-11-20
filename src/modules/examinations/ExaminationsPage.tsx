import React, { useEffect, useState } from 'react';
import { FlaskConical, Plus, Edit2, Trash2, X } from 'lucide-react';
import {
  fetchExams,
  addExam,
  editExam,
  removeExam,
} from '../../infrastructure/tauri-commands';
import { Exam, NewExam } from '../../shared/types';
import { matchesSearchWithCode, normalizeSearchText } from '../../shared/utils/formatters';
import { useDialog } from '../../app/providers/DialogProvider';
import { GoogleSearchBar } from '../../shared/components/GoogleSearchBar';
import { ModalPortal } from '../../shared/components/ModalPortal';

export const ExaminationsPage: React.FC = () => {
  const { confirm, showAlert } = useDialog();
  const [exams, setExams] = useState<Exam[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [form, setForm] = useState<NewExam>({
    nombre: '',
    categoria: 'Hematología',
    activo: true,
  });

  const loadExams = async () => {
    const data = await fetchExams();
    setExams(data);
  };

  useEffect(() => {
    loadExams();
  }, []);

  const categories = [
    'ALL',
    'Coprología',
    'Urianálisis',
    'Hematología',
    'Bioquímica',
    'Inmunología',
    'Microbiología',
    'Coagulación',
    'Especiales',
  ];

  const filteredExams = exams.filter((e) => {
    const matchesCat =
      filterCategory === 'ALL' ||
      normalizeSearchText(e.categoria) === normalizeSearchText(filterCategory);
    const matchesSearch = matchesSearchWithCode(search, e.legacyId ?? e.id, [
      e.nombre,
      e.categoria,
    ]);
    return matchesCat && matchesSearch;
  });

  const openNew = () => {
    setEditingExam(null);
    setForm({
      nombre: '',
      categoria: 'Hematología',
      activo: true,
    });
    setModalOpen(true);
  };

  const openEdit = (exam: Exam) => {
    setEditingExam(exam);
    setForm({
      nombre: exam.nombre,
      categoria: exam.categoria || 'General',
      activo: exam.activo,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingExam) {
        await editExam({
          ...editingExam,
          nombre: form.nombre,
          categoria: form.categoria,
          activo: form.activo ?? true,
        });
      } else {
        await addExam(form);
      }
      setModalOpen(false);
      await loadExams();
    } catch (err) {
      await showAlert({
        title: 'Acción no autorizada o error',
        message: String(err),
        variant: 'warning',
      });
    }
  };

  const handleDelete = async (exam: Exam) => {
    const ok = await confirm({
      title: 'Eliminar examen del catálogo',
      message: `¿Está seguro de que desea eliminar el examen "${exam.nombre}" del catálogo oficial?`,
      confirmLabel: 'Eliminar examen',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await removeExam(exam.id);
      await loadExams();
    } catch (err) {
      await showAlert({
        title: 'Acción no autorizada o error',
        message: String(err),
        variant: 'warning',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabecera y barra de categorías fija al hacer scroll */}
      <div className="sticky -top-6 z-20 -mx-6 -mt-6 bg-white px-6 pt-6 pb-4 border-b border-[#dadce0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-[#1a73e8]">
              Catálogo Oficial (examenes.dbf)
            </span>
            <h1 className="text-xl font-normal text-[#202124]">
              Catálogo de Exámenes Clínicos ({filteredExams.length})
            </h1>
          </div>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Nuevo Examen
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  filterCategory === cat
                    ? 'bg-[#e8f0fe] text-[#1a73e8] border border-[#d2e3fc]'
                    : 'bg-white border border-[#dadce0] text-[#5f6368] hover:bg-[#f8f9fa]'
                }`}
              >
                {cat === 'ALL' ? `Todos (${exams.length})` : cat}
              </button>
            ))}
          </div>

          <GoogleSearchBar
            value={search}
            onChange={setSearch}
            placeholder="Buscar examen o código (ej. Cod #1)..."
            storageKey="exams"
            suggestions={[
              ...exams.map((e) => `Cod #${e.legacyId ?? e.id}`),
              ...exams.map((e) => e.nombre),
            ]}
            className="w-full md:w-80"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 py-1">
        {filteredExams.map((exam) => (
          <div
            key={exam.id}
            className="hologram-card rounded-2xl border border-[#dadce0] bg-white p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fe] px-2.5 py-0.5 font-mono text-xs font-medium text-[#1a73e8]">
                  <FlaskConical className="h-3.5 w-3.5" /> Cód. #{exam.legacyId ?? exam.id}
                </span>
                <span className="rounded-full bg-[#f1f3f4] px-2.5 py-0.5 text-[11px] font-medium text-[#5f6368]">
                  {exam.categoria || 'General'}
                </span>
              </div>
              <h3 className="text-sm font-medium text-[#202124]">{exam.nombre}</h3>
              <p className="mt-1 text-xs text-[#5f6368]">
                Catálogo oficial de tipos de examen (examenes.dbf)
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#dadce0] pt-3">
              <span
                className={`text-xs font-medium ${
                  exam.activo ? 'text-[#1e8e3e]' : 'text-[#80868b]'
                }`}
              >
                {exam.activo ? '● Activo en Laboratorio' : '○ Inactivo'}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => openEdit(exam)}
                  className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#1a73e8]"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(exam)}
                  className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#d93025]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <ModalPortal>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-[#dadce0]">
            <div className="flex items-center justify-between border-b border-[#dadce0] pb-3 mb-4">
              <h3 className="text-base font-medium text-[#202124]">
                {editingExam
                  ? `Editar Examen #${editingExam.legacyId ?? editingExam.id}`
                  : 'Nuevo Examen Clínico'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Nombre del Examen *
                </label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Categoría
                  </label>
                  <select
                    value={form.categoria || 'Hematología'}
                    onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  >
                    <option value="Coprología">Coprología</option>
                    <option value="Urianálisis">Urianálisis</option>
                    <option value="Hematología">Hematología</option>
                    <option value="Bioquímica">Bioquímica</option>
                    <option value="Microbiología">Microbiología</option>
                    <option value="Coagulación">Coagulación</option>
                    <option value="Inmunología">Inmunología</option>
                    <option value="Parasitología">Parasitología</option>
                    <option value="Especiales">Especiales</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Estado
                  </label>
                  <select
                    value={form.activo ? '1' : '0'}
                    onChange={(e) => setForm({ ...form, activo: e.target.value === '1' })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  >
                    <option value="1">Activo</option>
                    <option value="0">Inactivo</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#dadce0]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1557b0]"
                >
                  Guardar Examen
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default ExaminationsPage;
