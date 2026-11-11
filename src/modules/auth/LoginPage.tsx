import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { invoke } from '@tauri-apps/api/tauri';
import { useAuth } from '../../app/providers/AuthProvider';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';

// Schema de validación con Zod
const loginSchema = z.object({
  username: z.string().min(1, 'Usuario requerido'),
  password: z.string().min(1, 'Contraseña requerida'),
});

type LoginForm = z.infer<typeof loginSchema>;

/**
 * Página de inicio de sesión.
 * Usa React Hook Form + Zod para validar y llama al comando Tauri `login`.
 * En caso de éxito, almacena la sesión vía AuthProvider y redirige a la página
 * a la que el usuario intentó acceder originalmente.
 */
export function LoginPage() {
  const { login: setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      // El comando Tauri devuelve un objeto de sesión (ver backend Rust)
      const session = await invoke<any>('login', { username: data.username, password: data.password });
      setSession(session);
      // Redirigir a la página anterior o al dashboard
      const from = (location.state as any)?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    } catch (err) {
      // Manejo simple: mostrar alerta (puedes sustituir por toast)
      alert('Error de autenticación');
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-4 text-center">Iniciar sesión</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Input
            label="Usuario"
            {...register('username')}
            error={errors.username?.message}
          />
        </div>
        <div>
          <Input
            label="Contraseña"
            type="password"
            {...register('password')}
            error={errors.password?.message}
          />
        </div>
        <Button type="submit" variant="primary" isLoading={isSubmitting} className="w-full">
          Entrar
        </Button>
      </form>
    </div>
  );
}
