'use client';

import type { ClientData, PublicUser, Role } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, roleLabel, toOptions } from '@/lib/labels';
import { Field, FormError, FormSection, Input, Modal, Select } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';

const roleHelp: Record<Role, string> = {
  owner: 'Pełny dostęp: finanse, faktury, konta i ustawienia.',
  dispatcher: 'Flota, kierowcy, zlecenia, klienci, koszty, serwis — bez faktur i kont.',
  driver: 'Tylko własne zlecenia (bez stawek), zmiana statusu, CMR i zgłaszanie usterek.',
};

export function UserForm({ user, data, onClose, onSaved }: FormProps & { user?: PublicUser; data: ClientData }) {
  const { values: u, set, setValues, submit, error, saving } = useForm({
    login: user?.login ?? '',
    name: user?.name ?? '',
    role: (user?.role ?? 'dispatcher') as Role,
    driverId: user?.driverId ?? '',
    active: user?.active ?? true,
    password: '',
    resetTwoFactor: false,
  });
  const isSelf = user?.id === data.me.id;

  const onSubmit = submit(
    async (v) => {
      await api('/api/users', user ? 'PUT' : 'POST', { ...v, id: user?.id, driverId: v.role === 'driver' ? v.driverId : undefined });
      onSaved();
    },
    (v) => {
      if (!v.login.trim() || !v.name.trim()) return 'Podaj login i imię.';
      if (!user && v.password.length < 10) return 'Hasło musi mieć co najmniej 10 znaków.';
      if (v.password && v.password.length < 10) return 'Hasło musi mieć co najmniej 10 znaków.';
      if (v.role === 'driver' && !v.driverId) return 'Wybierz kierowcę.';
    },
  );

  return (
    <Modal title={user ? `Konto: ${user.name}` : 'Nowe konto'} onClose={onClose} footer={<FormFooter formId="user-form" saving={saving} onClose={onClose} />}>
      <form id="user-form" onSubmit={onSubmit} autoComplete="off">
        <FormError message={error} />
        <FormSection>
          <Field label="Imię i nazwisko *"><Input value={u.name} onChange={set('name')} /></Field>
          <Field label="Login *"><Input value={u.login} onChange={set('login')} autoCapitalize="none" placeholder="jan.kowalski" /></Field>
          <Field label="Rola" className="sm:col-span-2">
            <Select value={u.role} onChange={set('role')} options={toOptions(roleLabel)} disabled={isSelf} />
            <span className="mt-1.5 block text-xs text-slate-500">{roleHelp[u.role]}</span>
          </Field>
          {u.role === 'driver' && (
            <Field label="Kierowca *" className="sm:col-span-2">
              <Select
                value={u.driverId}
                onChange={set('driverId')}
                options={[{ value: '', label: '— wybierz —' }, ...data.drivers.map((d) => ({ value: d.id, label: `${d.firstName} ${d.lastName}` }))]}
              />
            </Field>
          )}
          <Field label={user ? 'Nowe hasło (puste = bez zmian)' : 'Hasło * (min. 10 znaków)'} className="sm:col-span-2">
            <Input type="password" autoComplete="new-password" value={u.password} onChange={set('password')} />
          </Field>
          {user?.twoFactor && !isSelf && (
            <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2">
              <input type="checkbox" checked={u.resetTwoFactor} onChange={(e) => setValues((x) => ({ ...x, resetTwoFactor: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-brand-500" />
              <span>Wyłącz logowanie dwuetapowe <span className="block text-xs text-slate-500">np. gdy pracownik zgubił telefon — włączy je ponownie w „Moje konto”</span></span>
            </label>
          )}
          {!isSelf && (
            <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
              <input type="checkbox" checked={u.active} onChange={(e) => setValues((x) => ({ ...x, active: e.target.checked }))} className="h-4 w-4 accent-brand-500" />
              Konto aktywne
            </label>
          )}
        </FormSection>
      </form>
    </Modal>
  );
}
