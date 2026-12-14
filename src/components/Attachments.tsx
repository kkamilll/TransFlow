'use client';

/* eslint-disable @next/next/no-img-element -- files are served by our own authenticated API; next/image optimisation isn't needed */
import { useRef, useState } from 'react';
import { Camera, FileText, Image as ImageIcon, Loader2, Paperclip, Trash2, Truck, User, X } from 'lucide-react';
import type { Attachment } from '@/types/fleet';
import { Button, cn } from './ui';
import { toast } from './Toaster';

export const fileUrl = (file: string) => `/api/files/${encodeURIComponent(file)}`;

/** Downscale large photos in the browser before upload (max 1600 px, JPEG). */
async function shrinkImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size < 400_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), 'image/jpeg', 0.85));
  } catch {
    return file;
  }
}

export async function uploadFile(file: File): Promise<Attachment> {
  const body = new FormData();
  body.append('file', await shrinkImage(file), file.name);
  const res = await fetch('/api/files', { method: 'POST', body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Nie udało się wysłać pliku');
  return json as Attachment;
}

/** Photo or placeholder icon. */
export function Photo({ file, kind = 'vehicle', className }: { file?: string; kind?: 'vehicle' | 'person'; className?: string }) {
  const [broken, setBroken] = useState(false);
  const Icon = kind === 'person' ? User : Truck;
  if (!file || broken) {
    return (
      <div className={cn('flex items-center justify-center bg-slate-100 text-slate-400', className)}>
        <Icon className="h-1/3 max-h-10 w-1/3 max-w-10" />
      </div>
    );
  }
  return <img src={fileUrl(file)} alt="" loading="lazy" onError={() => setBroken(true)} className={cn('object-cover', className)} />;
}

export function PhotoField({ value, onChange, kind }: { value?: string; onChange: (file: string) => void; kind?: 'vehicle' | 'person' }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const att = await uploadFile(f);
      if (!att.mime.startsWith('image/')) throw new Error('Wybierz zdjęcie (JPG, PNG lub WebP)');
      onChange(att.file);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-4 sm:col-span-2">
      <Photo file={value} kind={kind} className={cn('h-20 w-28 shrink-0 rounded-lg', kind === 'person' && 'h-20 w-20 rounded-full')} />
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="secondary" icon={busy ? Loader2 : Camera} disabled={busy} onClick={() => input.current?.click()}>
          {value ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}
        </Button>
        {value && (
          <Button type="button" size="sm" variant="ghost" icon={X} onClick={() => onChange('')}>
            Usuń
          </Button>
        )}
      </div>
    </div>
  );
}

const sizeLabel = (n: number) => (n > 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} kB`);

/** Document list. Editable when onChange is given. */
export function Documents({ value = [], onChange }: { value?: Attachment[]; onChange?: (docs: Attachment[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const add = async (files: FileList | null) => {
    if (!files?.length || !onChange) return;
    setBusy(true);
    const added: Attachment[] = [];
    for (const f of Array.from(files)) {
      try {
        added.push(await uploadFile(f));
      } catch (e) {
        toast(`${f.name}: ${(e as Error).message}`, 'error');
      }
    }
    onChange([...value, ...added]);
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  return (
    <div className="sm:col-span-2">
      {value.length > 0 && (
        <ul className="mb-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {value.map((d) => (
            <li key={d.id} className="flex items-center gap-3 px-3 py-2">
              {d.mime === 'application/pdf' ? <FileText className="h-4 w-4 shrink-0 text-rose-500" /> : <ImageIcon className="h-4 w-4 shrink-0 text-sky-500" />}
              <a href={fileUrl(d.file)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-sm text-slate-800 hover:underline">
                {d.name}
              </a>
              <span className="shrink-0 text-xs text-slate-400">{sizeLabel(d.size)}</span>
              {onChange && (
                <Button type="button" variant="danger" size="icon" aria-label={`Usuń ${d.name}`} onClick={() => onChange(value.filter((x) => x.id !== d.id))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!onChange && value.length === 0 && <p className="text-sm text-slate-400">Brak dokumentów.</p>}
      {onChange && (
        <>
          <input ref={input} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" hidden onChange={(e) => add(e.target.files)} />
          <Button type="button" size="sm" variant="secondary" icon={busy ? Loader2 : Paperclip} disabled={busy} onClick={() => input.current?.click()}>
            Dodaj dokument (PDF / zdjęcie)
          </Button>
        </>
      )}
    </div>
  );
}
