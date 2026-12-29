'use client';

import { useState } from 'react';
import type { AdminApi } from '@/lib/admin/api';
import { Button } from '../button';
import { Field, Input, Problem } from './ui';

export function Login({ api, onDone }: { api: AdminApi; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const submit = async (form: FormData) => {
    setBusy(true);
    setProblem('');
    try { await api.signIn(String(form.get('email')), String(form.get('parola'))); onDone(); } catch (e) { setProblem((e as Error).message); setBusy(false); }
  };
  return (
    <form action={submit} className="card mx-auto mt-6 grid w-full max-w-sm gap-4 p-6 sm:mt-14">
      <h1 className="text-title font-bold">Administrare</h1>
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required /></Field>
      <Field label="Parola"><Input name="parola" type="password" autoComplete="current-password" required /></Field>
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy}>{busy ? 'Se verifică…' : 'Intră în cont'}</Button>
    </form>
  );
}
