import logo from '../../assets/longanimos-logo.png';
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '../../infrastructure/supabase/browser';
import { Button } from '../../shared/components/ui/button';
import { useAuth } from './auth-context';
const schema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z][a-z0-9._-]{2,31}$/,
      'Informe um usuário de 3 a 32 caracteres, começando por letra.',
    ),
  password: z.string().min(1, 'Informe sua senha.').max(256),
});
export function LoginPage() {
  const { session, ready } = useAuth();
  const location = useLocation();
  const destination = z
    .object({
      from: z.enum([
        '/',
        '/locacoes',
        '/clientes',
        '/equipamentos',
        '/empresas',
        '/usuarios',
        '/sistema',
      ]),
    })
    .safeParse(location.state);
  const [message, setMessage] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  if (!ready) return <p role="status">Carregando…</p>;
  if (session)
    return (
      <Navigate
        to={destination.success ? destination.data.from : '/'}
        replace
      />
    );
  return (
    <main className="auth-layout">
      <section className="auth-panel" aria-labelledby="login-title">
        <img
          className="login-logo"
          src={logo}
          alt="Longanimos Equipamentos"
          width={1600}
          height={1600}
        />
        <h1 id="login-title">Acessar sistema</h1>
        <form
          onSubmit={handleSubmit(async (values) => {
            if (!supabase) return;
            setMessage('');
            try {
              const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(values),
              });
              if (!response.ok) {
                setMessage(
                  response.status === 429
                    ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
                    : response.status === 503
                      ? 'Acesso temporariamente indisponível. Tente novamente mais tarde.'
                      : 'Não foi possível entrar. Verifique seus dados ou procure o administrador.',
                );
                return;
              }
              const tokens = z
                .object({ access_token: z.string(), refresh_token: z.string() })
                .parse(await response.json());
              const { error } = await supabase.auth.setSession(tokens);
              if (error)
                setMessage(
                  error.status === 429
                    ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
                    : 'Não foi possível entrar. Verifique seus dados ou procure o administrador.',
                );
            } catch {
              setMessage('Não foi possível conectar. Tente novamente.');
            }
          })}
          noValidate
        >
          <label htmlFor="username">Usuário</label>
          <input
            id="username"
            type="text"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="username"
            aria-invalid={!!errors.username}
            aria-describedby={errors.username ? 'username-error' : undefined}
            {...register('username')}
          />
          {errors.username && (
            <p id="username-error" className="field-error">
              {errors.username.message}
            </p>
          )}
          <label htmlFor="password">Senha</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'password-error' : undefined}
            {...register('password')}
          />
          {errors.password && (
            <p id="password-error" className="field-error">
              {errors.password.message}
            </p>
          )}
          {message && (
            <p role="alert" className="field-error">
              {message}
            </p>
          )}
          {!supabase && (
            <p role="alert">
              A conexão de autenticação ainda não foi configurada.
            </p>
          )}
          <Button type="submit" disabled={isSubmitting || !supabase}>
            {isSubmitting ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
        <p className="muted">Acesso disponibilizado pelo administrador.</p>
      </section>
    </main>
  );
}
