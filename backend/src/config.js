import { z } from 'zod';

const LOCAL_DATABASE = /@(localhost|127\.0\.0\.1)[:/]/;

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  DATABASE_CA_FILE: z.string().optional(),
  PASSWORD_RESET_URL: z.url().default('http://localhost:5173/reset-password'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

export function loadConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Names only: never print the values.
    const names = [...new Set(result.error.issues.map((issue) => issue.path[0]))];
    throw new Error(`Missing or invalid settings: ${names.join(', ')}. See .env.example.`);
  }
  const values = result.data;
  if (!values.DATABASE_CA_FILE && !LOCAL_DATABASE.test(values.DATABASE_URL)) {
    throw new Error('DATABASE_CA_FILE is required for a hosted database. See .env.example.');
  }
  return {
    port: values.PORT,
    corsOrigins: values.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
    supabaseUrl: values.SUPABASE_URL,
    supabaseAnonKey: values.SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: values.SUPABASE_SERVICE_ROLE_KEY,
    databaseUrl: values.DATABASE_URL,
    databaseCaFile: values.DATABASE_CA_FILE || undefined,
    passwordResetUrl: values.PASSWORD_RESET_URL,
    trustProxy: values.TRUST_PROXY,
  };
}
