import React, { useEffect, useState, useRef, type ChangeEvent } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  Ban,
  Camera,
} from 'lucide-react';
import {
  fetchUsers,
  addUser,
  editUser,
  removeUser,
} from '../../infrastructure/tauri-commands';
import { User, NewUser } from '../../shared/types';
import { matchesSearchWithCode } from '../../shared/utils/formatters';
import { getUserAvatar, setUserAvatar, processAvatarFile } from '../../shared/utils/avatar';
import { useDialog } from '../../app/providers/DialogProvider';
import { GoogleSearchBar } from '../../shared/components/GoogleSearchBar';
import { ModalPortal } from '../../shared/components/ModalPortal';

export const UsersPage: React.FC = () => {
  const { confirm, showAlert } = useDialog();
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [, setAvatarTick] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<NewUser>({
    username: '',
    password: '',
    rolId: 1,
    estado: 'A',
  });

  const loadUsers = async () => {
    const data = await fetchUsers();
    setUsers(data);
  };

  useEffect(() => {
    loadUsers();
    const onAvatarUpdate = () => setAvatarTick((t) => t + 1);
    window.addEventListener('apliocon-avatar-updated', onAvatarUpdate);
    return () => window.removeEventListener('apliocon-avatar-updated', onAvatarUpdate);
  }, []);

  const filteredUsers = users.filter((u) =>
    matchesSearchWithCode(searchTerm, u.legacyId ?? u.id, [u.username, u.rolNombre])
  );

  const openNew = () => {
    setEditingUser(null);
    setForm({
      username: '',
      password: '',
      rolId: 2,
      estado: 'A',
    });
    setAvatarPreview(null);
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setForm({
      username: u.username,
      password: '',
      rolId: u.rolId,
      estado: u.estado,
    });
    setAvatarPreview(getUserAvatar(u.username));
    setModalOpen(true);
  };

  const handleAvatarFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processAvatarFile(file);
      setAvatarPreview(dataUrl);
    } catch (err) {
      await showAlert({
        title: 'Error de imagen',
        message: err instanceof Error ? err.message : 'Error procesando imagen',
        variant: 'warning',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        await editUser({
          id: editingUser.id,
          username: form.username,
          rolId: form.rolId ?? 2,
          estado: form.estado ?? 'A',
          password: form.password ? form.password : undefined,
        });
      } else {
        await addUser(form);
      }
      setUserAvatar(form.username, avatarPreview);
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      await showAlert({ title: 'Error al guardar usuario', message: String(err), variant: 'warning' });
    }
  };

  const handleDelete = async (u: User) => {
    const ok = await confirm({
      title: 'Eliminar cuenta de usuario',
      message: `¿Está seguro de eliminar el usuario "${u.username}" del sistema?`,
      confirmLabel: 'Eliminar usuario',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await removeUser(u.id);
      setUserAvatar(u.username, null);
      await loadUsers();
    } catch (err) {
      await showAlert({ title: 'No se pudo eliminar usuario', message: String(err), variant: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-[#1a73e8]">
            Control de Acceso y Roles (usuario.dbf)
          </span>
          <h1 className="text-xl font-normal text-[#202124]">
            Usuarios del Sistema ({filteredUsers.length})
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <GoogleSearchBar
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Buscar usuario o rol..."
            storageKey="users"
            suggestions={users.map((u) => u.username)}
            className="w-64"
          />
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#1557b0]"
          >
            <UserPlus className="h-4 w-4" /> Nuevo Usuario
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#dadce0] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#dadce0] bg-[#f8f9fa] text-xs font-medium text-[#5f6368]">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Usuario (Login)</th>
                <th className="py-3 px-4">Nivel / Rol</th>
                <th className="py-3 px-4">Estado (A/D)</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dadce0]/60 text-xs">
              {filteredUsers.map((u) => {
                const avatar = getUserAvatar(u.username);
                return (
                  <tr key={u.id} className="hover:bg-[#f8f9fa]">
                    <td className="py-3 px-4 font-mono text-[#5f6368]">
                      #{u.legacyId ?? u.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={u.username}
                            className="w-7 h-7 rounded-full object-cover border border-[#dadce0]"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center font-semibold text-xs">
                            {u.username.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="font-mono font-medium text-[#1a73e8]">
                          {u.username}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fe] px-3 py-0.5 text-xs font-medium text-[#1a73e8]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Nivel {u.rolId} · {u.rolNombre}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {u.estado === 'A' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-xs font-medium text-[#1e8e3e]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Activo (A)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#fce8e6] px-2.5 py-0.5 text-xs font-medium text-[#d93025]">
                          <Ban className="h-3.5 w-3.5" /> Deshabilitado (D)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => openEdit(u)}
                          className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#e8f0fe] hover:text-[#1a73e8]"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(u)}
                          className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#fce8e6] hover:text-[#d93025]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <ModalPortal>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-[#dadce0]">
            <div className="flex items-center justify-between border-b border-[#dadce0] pb-3 mb-4">
              <h3 className="text-base font-medium text-[#202124]">
                {editingUser ? `Editar Usuario: ${editingUser.username}` : 'Registrar Usuario'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              {/* Selector de Foto de Perfil */}
              <div className="flex items-center gap-4 p-3 rounded-2xl bg-[#f8f9fa] border border-[#dadce0]">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Vista previa"
                    className="w-14 h-14 rounded-full object-cover border border-[#dadce0] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center text-lg font-medium shrink-0">
                    {(form.username || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#202124]">Foto de perfil del usuario</p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#dadce0] text-xs font-medium text-[#1a73e8] hover:bg-[#f8faff]"
                    >
                      <Camera size={13} />
                      {avatarPreview ? 'Cambiar foto' : 'Subir foto'}
                    </button>
                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={() => setAvatarPreview(null)}
                        className="px-2.5 py-1 rounded-full text-xs font-medium text-[#d93025] hover:bg-[#fce8e6]"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFile}
                    className="hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Usuario (Login) *
                </label>
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#444746] mb-1">
                  Contraseña {editingUser ? '(Dejar en blanco para conservar)' : '*'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={form.password || ''}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Nivel de Acceso
                  </label>
                  <select
                    value={form.rolId ?? 2}
                    onChange={(e) => setForm({ ...form, rolId: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  >
                    <option value={1}>Nivel 1 — Administrador</option>
                    <option value={2}>Nivel 2 — Bioquímico / Laboratorista</option>
                    <option value={3}>Nivel 3 — Asistente / Digitador</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#444746] mb-1">
                    Estado
                  </label>
                  <select
                    value={form.estado ?? 'A'}
                    onChange={(e) => setForm({ ...form, estado: e.target.value })}
                    className="w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none"
                  >
                    <option value="A">Activo (A)</option>
                    <option value="D">Deshabilitado (D)</option>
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
                  Guardar Usuario
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default UsersPage;
