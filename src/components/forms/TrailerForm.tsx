'use client';

import type { Trailer } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, inYear, toOptions, trailerStatus, trailerType } from '@/lib/labels';
import { Field, FormError, FormSection, Input, Modal, Select, Textarea } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';
import { Documents, PhotoField } from '../Attachments';

const blank = (): Partial<Trailer> => ({
  registration: '',
  brand: '',
  type: 'curtainsider',
  year: new Date().getFullYear(),
  vin: '',
  status: 'available',
  inspectionExpiry: inYear(),
  ocNumber: '',
  ocInsurer: '',
  ocExpiry: inYear(),
  ocCost: 0,
  atpExpiry: '',
  notes: '',
});

export function TrailerForm({ trailer, onClose, onSaved }: FormProps & { trailer?: Trailer }) {
  const { values: t, set, setValues, submit, error, saving } = useForm<Partial<Trailer>>(trailer ? { ...trailer } : blank());

  const onSubmit = submit(
    async (values) => {
      await api('/api/trailers', trailer ? 'PUT' : 'POST', { ...values, registration: values.registration!.trim().toUpperCase() });
      onSaved();
    },
    (values) => {
      if (!values.registration?.trim() || !values.brand?.trim()) return 'Podaj numer rejestracyjny i markę.';
    },
  );

  return (
    <Modal
      title={trailer ? `Naczepa ${trailer.registration}` : 'Nowa naczepa'}
      onClose={onClose}
      size="lg"
      footer={<FormFooter formId="trailer-form" saving={saving} onClose={onClose} />}
    >
      <form id="trailer-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection title="Dane naczepy">
          <PhotoField kind="vehicle" value={t.photo} onChange={(photo) => setValues((x) => ({ ...x, photo }))} />
          <Field label="Nr rejestracyjny *"><Input value={t.registration} onChange={set('registration')} placeholder="WI 1234N" className="font-mono uppercase" /></Field>
          <Field label="Rodzaj"><Select value={t.type} onChange={set('type')} options={toOptions(trailerType)} /></Field>
          <Field label="Marka *"><Input value={t.brand} onChange={set('brand')} placeholder="Krone" /></Field>
          <Field label="Rok produkcji"><Input type="number" value={t.year} onChange={set('year')} /></Field>
          <Field label="VIN"><Input value={t.vin} onChange={set('vin')} className="font-mono uppercase" /></Field>
          <Field label="Status"><Select value={t.status} onChange={set('status')} options={toOptions(trailerStatus)} /></Field>
        </FormSection>

        <FormSection title="Terminy">
          <Field label="Przegląd ważny do"><Input type="date" value={t.inspectionExpiry} onChange={set('inspectionExpiry')} /></Field>
          <Field label="Polisa OC ważna do"><Input type="date" value={t.ocExpiry} onChange={set('ocExpiry')} /></Field>
          <Field label="Ubezpieczyciel OC"><Input value={t.ocInsurer} onChange={set('ocInsurer')} /></Field>
          {t.type === 'reefer' && (
            <Field label="Certyfikat ATP ważny do"><Input type="date" value={t.atpExpiry ?? ''} onChange={set('atpExpiry')} /></Field>
          )}
        </FormSection>

        <FormSection title="Dokumenty">
          <Documents value={t.documents} onChange={(documents) => setValues((x) => ({ ...x, documents }))} />
        </FormSection>

        <FormSection>
          <Field label="Notatki" className="sm:col-span-2"><Textarea value={t.notes ?? ''} onChange={set('notes')} /></Field>
        </FormSection>
      </form>
    </Modal>
  );
}
