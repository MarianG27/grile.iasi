/** Codul site-ului la Google, pentru intrarea în cont. Este public. Fără el, site-ul merge la fel, doar fără conturi. */
export const GOOGLE_ID = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '' : '';
