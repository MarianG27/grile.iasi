// Legătura cu Groq. Cheia vine mereu de la cine apelează (din Supabase sau din .env.local) și nu ajunge niciodată în browser.
const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions';

export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export type Request = {
  model: string;
  system: string;
  user: string | Part[];
  /** Forma răspunsului. Groq o respectă strict, deci nu primim niciodată altceva. */
  schema: object;
  effort: 'none' | 'low' | 'medium' | 'high';
  /** Cât are voie să scrie. Pe planul gratuit, Groq refuză o cerere care ar putea depăși limita pe minut. */
  maxTokens: number;
};
export type Usage = { input: number; output: number };
export type Ask = <T>(request: Request) => Promise<{ data: T; usage: Usage }>;

/** O problemă spusă pe înțelesul administratorului. */
export class GroqError extends Error {
  /** Peste câte secunde merită reîncercat. `null` înseamnă că reîncercarea nu ajută. */
  readonly retryIn: number | null;
  /** Groq este ocupat sau oprit: pagina nu are nicio vină, deci așteptarea nu se numără ca încercare. */
  readonly busy: boolean;
  /** Ce a scris Groq, pentru jurnalul de pe server. */
  readonly detail: string;
  constructor(message: string, retryIn: number | null = null, busy = false, detail = '') { super(message); this.name = 'GroqError'; this.retryIn = retryIn; this.busy = busy; this.detail = detail; }
}
/** De câte ori mai întrebăm AI-ul despre aceeași pagină când răspunsul nu este bun. Uneori se încurcă la întâmplare, iar a doua oară merge. */
export const MAX_ATTEMPTS = 3;

async function explain(response: Response): Promise<GroqError> {
  const { message: text = '', code } = (await response.json().catch(() => null) as { error?: { message?: string; code?: string } } | null)?.error ?? {};
  const wait = Math.ceil(Number(response.headers.get('retry-after')) || 0);
  switch (response.status) {
    // AI-ul a scris ceva ce nu se potrivește cu forma cerută. A doua oară iese, de obicei.
    case 400: return code === 'json_validate_failed' || /failed_generation/.test(text) ? new GroqError('AI-ul s-a încurcat la această pagină.', 1, false, text) : new GroqError('Groq nu a înțeles cererea.', null, false, text);
    case 401: return new GroqError('Cheia Groq nu este bună. Verifică dacă ai copiat-o întreagă.');
    case 403: return new GroqError('Contul Groq nu are voie să folosească acest model.');
    case 413: return new GroqError('Pagina are prea mult text pentru planul gratuit Groq.');
    case 429: return /per day|\b[RT]PD\b/i.test(text) ? new GroqError('Limita gratuită Groq pe ziua de azi s-a terminat. Continuă singur mai târziu.', wait || 3600, true) : new GroqError('Groq cere o scurtă pauză.', wait || 20, true);
    default: return response.status >= 500 ? new GroqError('Groq nu răspunde acum.', wait || 30, true) : new GroqError(`Groq a refuzat cererea (${response.status}).`, null, false, text);
  }
}

export const groq = (key: string, url = URL_GROQ): Ask => async <T>({ model, system, user, schema, effort, maxTokens }: Request) => {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name: 'raspuns', strict: true, schema } },
        reasoning_effort: effort,
        ...(effort !== 'none' && { include_reasoning: false }),
        temperature: 0.1,
        max_completion_tokens: maxTokens,
      }),
      // O funcție Supabase se oprește după 150 de secunde, deci trebuie să rămână loc și pentru salvare.
      signal: AbortSignal.timeout(60_000),
    });
  } catch { throw new GroqError('Nu pot ajunge la Groq. Verifică internetul.', 30, true); }
  if (!response.ok) throw await explain(response);
  const body = await response.json() as { choices: { message: { content: string }; finish_reason: string }[]; usage?: { prompt_tokens: number; completion_tokens: number } };
  const [choice] = body.choices;
  if (choice.finish_reason === 'length') throw new GroqError('AI-ul s-a încurcat la această pagină.', 1);
  let data: T;
  try { data = JSON.parse(choice.message.content) as T; } catch { throw new GroqError('AI-ul a trimis un răspuns stricat.', 1); }
  return { data, usage: { input: body.usage?.prompt_tokens ?? 0, output: body.usage?.completion_tokens ?? 0 } };
};
