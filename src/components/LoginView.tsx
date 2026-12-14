import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, LogIn } from 'lucide-react';
import { signIn, type AuthSession } from '../auth/auth';

interface LoginViewProps {
  onSuccess: (session: AuthSession) => void;
  onCancel: () => void;
}

export function LoginView({ onSuccess, onCancel }: LoginViewProps) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!login.trim() || !password) {
      setError('Введіть логін і пароль.');
      return;
    }
    const session = signIn(login, password, remember);
    if (!session) {
      setError('Невірний логін або пароль. Спробуйте ще раз.');
      return;
    }
    setError(null);
    onSuccess(session);
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-8 sm:py-12">
      <section className="w-full rounded-sm border border-ink bg-sheet p-5 shadow-[6px_6px_0_#cfc6b4] sm:p-7">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-ink bg-ink text-sheet">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow">Захищена зона · редактор</p>
            <h1 className="mt-1 font-serif text-2xl font-bold leading-tight text-ink sm:text-3xl">
              Вхід до редактора
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          Змінювати сценарії, довідкові матеріали, джерела та налаштування
          синхронізації можуть лише користувачі з обліковими даними проєкту.
        </p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label htmlFor="login-input" className="field-label">
              Логін
            </label>
            <input
              id="login-input"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              className="field"
              value={login}
              onChange={(event) => {
                setLogin(event.target.value);
                if (error) setError(null);
              }}
            />
          </div>

          <div>
            <label htmlFor="password-input" className="field-label">
              Пароль
            </label>
            <div className="flex gap-2">
              <input
                id="password-input"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="field"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={
                  showPassword ? 'Сховати пароль' : 'Показати пароль'
                }
                title={showPassword ? 'Сховати пароль' : 'Показати пароль'}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-line-strong bg-sheet text-ink-soft transition hover:border-ink hover:bg-[#f4efe4] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 py-1 text-sm leading-relaxed text-ink-soft">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-[#b0441f]"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            <span>Запам’ятати вхід на цьому пристрої (12 годин)</span>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-sm border border-err-border bg-err-bg px-3 py-2 text-sm leading-relaxed text-err-text"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="submit"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-sm border border-ink bg-ink px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-sheet transition hover:border-rust hover:bg-rust focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Увійти
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm border border-line-strong bg-sheet px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Повернутися до тренажера
            </button>
          </div>
        </form>

        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-ink-soft">
          Облікові дані задаються в базових налаштуваннях проєкту
          (<code>src/config/projectSettings.ts</code> або змінні{' '}
          <code>VITE_ADMIN_LOGIN</code> / <code>VITE_ADMIN_PASSWORD</code>).
        </p>
      </section>
    </main>
  );
}
