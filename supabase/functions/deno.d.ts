// Funcția rulează în Deno, la Supabase. Din el folosim doar citirea cheilor.
declare const Deno: { env: { get(name: string): string | undefined } };
