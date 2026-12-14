const env = import.meta.env as Record<string, string | undefined>;

/**
 * Базові налаштування проєкту.
 * Облікові дані редактора можна змінити тут або через .env.local:
 *   VITE_ADMIN_LOGIN=...
 *   VITE_ADMIN_PASSWORD=...
 */
export const projectSettings = {
  auth: {
    login: env.VITE_ADMIN_LOGIN?.trim() || 'admin',
    password: env.VITE_ADMIN_PASSWORD || 'bzhd-admin',
    sessionTtlHours: 12,
  },
} as const;
