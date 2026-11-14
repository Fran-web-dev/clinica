import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../app/providers/AuthProvider';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { loginUser } from '../../infrastructure/tauri-commands';
import { AlertCircle, ShieldCheck, KeyRound } from 'lucide-react';

const loginSchema = z.object({
  username: z.string().min(1, 'El usuario es requerido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login: setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [authError, setAuthError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const isLockedOut = failedAttempts >= 3;

  const onSubmit = async (data: LoginForm) => {
    if (isLockedOut) return;
    setAuthError(null);
    try {
      const session = await loginUser(data.username, data.password);
      setSession(session);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg =
        typeof err === 'string'
          ? err
          : err instanceof Error
            ? err.message
            : 'Credenciales inválidas. Verifique su usuario y contraseña.';
      setFailedAttempts((prev) => prev + 1);
      setAuthError(msg);
    }
  };

  const fillCredentials = (u: string, p: string) => {
    setAuthError(null);
    setFailedAttempts(0);
    setValue('username', u, { shouldValidate: true });
    setValue('password', p, { shouldValidate: true });
  };

  return (
    <div className="bg-white rounded-2xl shadow-2xl p-7 border border-blue-100">
      <div className="mb-6 text-center">
        <h2 className="text-xl font-bold text-gray-900">Iniciar Sesión</h2>
        <p className="text-xs text-gray-500 mt-1">
          Laboratorio Clínico María Auxiliadora — Salesianos
        </p>
      </div>

      {authError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-xs">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">{authError}</p>
            <p className="text-red-600 mt-0.5">
              Intentos fallidos: {failedAttempts} de 3
            </p>
          </div>
        </div>
      )}

      {isLockedOut ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-3">
          <p className="font-semibold">Acceso bloqueado por 3 intentos fallidos</p>
          <p className="text-xs text-amber-700">
            Por seguridad (regla de validación de ApliOcon), se ha bloqueado temporalmente el formulario tras 3 intentos.
          </p>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => {
              setFailedAttempts(0);
              setAuthError(null);
            }}
          >
            Reintentar acceso
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Usuario"
            placeholder="Ej. prueba, doris, admin"
            autoComplete="username"
            {...register('username')}
            error={errors.username?.message}
          />
          <Input
            label="Contraseña"
            type="password"
            placeholder="Ingrese su contraseña"
            autoComplete="current-password"
            {...register('password')}
            error={errors.password?.message}
          />
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            className="w-full py-2.5"
          >
            Ingresar al Sistema
          </Button>
        </form>
      )}

      {/* Acceso rápido con cuentas migradas de Visual FoxPro */}
      <div className="mt-6 pt-4 border-t border-gray-100">
        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2.5">
          <KeyRound size={13} className="text-blue-600" />
          <span>Cuentas activas del sistema (clic para autocompletar):</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => fillCredentials('prueba', 'prueba')}
            className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-left transition-colors"
          >
            <p className="text-xs font-bold text-blue-900">prueba</p>
            <p className="text-[10px] text-blue-600">Nivel 1 · Admin</p>
          </button>
          <button
            type="button"
            onClick={() => fillCredentials('doris', 'doris')}
            className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100 text-left transition-colors"
          >
            <p className="text-xs font-bold text-emerald-900">doris</p>
            <p className="text-[10px] text-emerald-600">Nivel 2 · Bioquím.</p>
          </button>
          <button
            type="button"
            onClick={() => fillCredentials('edgardo', 'edgardo')}
            className="px-2.5 py-1.5 rounded-lg border border-purple-200 bg-purple-50/60 hover:bg-purple-100 text-left transition-colors"
          >
            <p className="text-xs font-bold text-purple-900">edgardo</p>
            <p className="text-[10px] text-purple-600">Nivel 3 · Digitador</p>
          </button>
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
          <ShieldCheck size={13} className="text-emerald-600" />
          <span>Regente: Lic. Margarita Lara Posada (J.V.P.L.C. #1173)</span>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
