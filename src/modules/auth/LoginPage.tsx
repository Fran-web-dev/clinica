import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../app/providers/AuthProvider';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { loginUser } from '../../infrastructure/tauri-commands';
import { AlertCircle } from 'lucide-react';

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
      const from =
        (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
        '/dashboard';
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

  return (
    <div>
      <div className="mb-6 text-center">
        <h2 className="text-2xl font-normal text-[#202124]">Iniciar sesión</h2>
        <p className="text-sm text-[#5f6368] mt-1.5">
          Ir a Laboratorio Clínico María Auxiliadora
        </p>
      </div>

      {authError && (
        <div className="mb-4 p-3 rounded-xl bg-[#fce8e6] border border-[#f5c2c0] flex items-start gap-2.5 text-[#d93025] text-xs">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">{authError}</p>
            <p className="text-[#c5221f] mt-0.5">
              Intentos fallidos: {failedAttempts} de 3
            </p>
          </div>
        </div>
      )}

      {isLockedOut ? (
        <div className="p-4 rounded-2xl bg-[#fef7e0] border border-[#fde293] text-[#b06000] text-sm space-y-3">
          <p className="font-medium">Acceso bloqueado por 3 intentos fallidos</p>
          <p className="text-xs">
            Por seguridad (regla de validación de ClinicaSuite Pro), se ha bloqueado temporalmente el formulario tras 3 intentos.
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
            label="Nombre de usuario"
            placeholder="Ingrese su nombre de usuario"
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
          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Iniciar sesión
            </Button>
          </div>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-[#dadce0]">
        <p className="text-center text-[11px] text-[#5f6368]">
          Regente: Lic. Margarita Lara Posada · J.V.P.L.C. #1173
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
