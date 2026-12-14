'use client';

import type { Client } from '@/types/fleet';
import type { FormProps } from '../types';
import { api } from '@/lib/labels';
import { Field, FormError, FormSection, Input, Modal, Textarea } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';

type Values = Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'paymentDays'> & { paymentDays: number | '' };

export function ClientForm({ client, onClose, onSaved }: FormProps & { client?: Client }) {
  const { values: c, set, submit, error, saving } = useForm<Values>({
    name: client?.name ?? '',
    nip: client?.nip ?? '',
    address: client?.address ?? '',
    country: client?.country ?? 'Polska',
    email: client?.email ?? '',
    phone: client?.phone ?? '',
    paymentDays: client?.paymentDays ?? 30,
    notes: client?.notes ?? '',
  });

  const onSubmit = submit(
    async (v) => {
      await api('/api/clients', client ? 'PUT' : 'POST', { ...v, id: client?.id, paymentDays: Number(v.paymentDays) || 0 });
      onSaved();
    },
    (v) => (!v.name.trim() ? 'Podaj nazwę klienta.' : undefined),
  );

  return (
    <Modal title={client ? client.name : 'Nowy klient'} onClose={onClose} size="lg" footer={<FormFooter formId="client-form" saving={saving} onClose={onClose} />}>
      <form id="client-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection title="Firma">
          <Field label="Nazwa *" className="sm:col-span-2"><Input value={c.name} onChange={set('name')} placeholder="Bosch Polska Sp. z o.o." /></Field>
          <Field label="NIP / VAT UE"><Input value={c.nip} onChange={set('nip')} placeholder="PL5260001234" /></Field>
          <Field label="Kraj"><Input value={c.country} onChange={set('country')} /></Field>
          <Field label="Adres" className="sm:col-span-2"><Input value={c.address} onChange={set('address')} placeholder="ul. Przykładowa 1, 00-001 Warszawa" /></Field>
        </FormSection>
        <FormSection title="Kontakt i płatności">
          <Field label="E-mail"><Input type="email" value={c.email} onChange={set('email')} /></Field>
          <Field label="Telefon"><Input type="tel" value={c.phone} onChange={set('phone')} /></Field>
          <Field label="Termin płatności (dni)"><Input type="number" min={0} max={180} value={c.paymentDays} onChange={set('paymentDays')} /></Field>
          <Field label="Notatki" className="sm:col-span-2"><Textarea rows={2} value={c.notes} onChange={set('notes')} /></Field>
        </FormSection>
      </form>
    </Modal>
  );
}
