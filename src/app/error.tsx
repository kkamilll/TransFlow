'use client';

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui';

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="max-w-sm text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-4 text-lg font-semibold text-slate-900">Coś poszło nie tak</h1>
        <p className="mt-1 text-sm text-slate-500">Nie udało się wyświetlić tej strony. Spróbuj ponownie.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => retry()}>Spróbuj ponownie</Button>
          <Button variant="secondary" onClick={() => window.location.reload()}>Odśwież</Button>
        </div>
      </div>
    </main>
  );
}
