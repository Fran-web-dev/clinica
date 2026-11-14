import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  Ban
} from 'lucide-react';
import {
  fetchUsers,
  addUser,
  editUser,
  removeUser
} from '../../infrastructure/tauri-commands';
import { User, NewUser } from '../../shared/types';

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState<NewUser>({
    username: '',
    password: '',
    rolId: 1,
    estado: 'A'
  });

  const loadUsers = async () => {
    const data = await fetchUsers();
    setUsers(data);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const openNew = () => {
    setEditingUser(null);
    setForm({
      username: '',
      password: '',
      rolId: 2,
      estado: 'A'
    });
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setForm({
      username: u.username,
      password: '',
      rolId: u.rolId,
      estado: u.estado
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      await editUser({
        id: editingUser.id,
        username: form.username,
        rolId: form.rolId ?? 2,
        estado: form.estado ?? 'A',
        password: form.password ? form.password : undefined
      });
    } else {
      await addUser(form);
    }
    setModalOpen(false);
    await loadUsers();
  };

  const handleDelete = async (u: User) => {
    if (!window.confirm(`¿Eliminar el usuario "${u.username}"?`)) return;
    await removeUser(u.id);
    await loadUsers();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
            Control de Acceso y Roles (usuario.dbf)
          </span>
          <h1 className="text-2xl font-black text-slate-900">
            Usuarios del Sistema ({users.length})
          </h1>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
        >
          <UserPlus className="h-4 w-4" /> Nuevo Usuario
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">ID</th>
                <th className="py-3.5 px-4">Usuario (Login)</th>
                <th className="py-3.5 px-4">Nivel / Rol</th>
                <th className="py-3.5 px-4">Estado (A/D)</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">
                    #{u.legacyId ?? u.id}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-bold text-teal-700">
                    {u.username}
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                      <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                      Nivel {u.rolId} • {u.rolNombre}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {u.estado === 'A' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Activo (A)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                        <Ban className="h-3.5 w-3.5" /> Deshabilitado (D)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex gap-1">
                      <button
                        onClick={() => openEdit(u)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(u)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-800">
                {editingUser ? `Editar Usuario: ${editingUser.username}` : 'Registrar Usuario'}
              </h3>
              <button onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Usuario (Login) *
                </label>
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Contraseña {editingUser ? '(Dejar en blanco para conservar)' : '*'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={form.password || ''}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Nivel de Acceso
                  </label>
                  <select
                    value={form.rolId ?? 2}
                    onChange={(e) => setForm({ ...form, rolId: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value={1}>Nivel 1 - Administrador</option>
                    <option value={2}>Nivel 2 - Bioquímico / Laboratorista</option>
                    <option value={3}>Nivel 3 - Asistente / Digitador</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Estado
                  </label>
                  <select
                    value={form.estado ?? 'A'}
                    onChange={(e) => setForm({ ...form, estado: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="A">Activo (A)</option>
                    <option value="D">Deshabilitado (D)</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white hover:bg-teal-700"
                >
                  Guardar Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
