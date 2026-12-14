'use client';

import type { ClientData } from '@/types/fleet';
import type { FormProps } from '../types';
import { api } from '@/lib/labels';
import { Field, FormError, FormSection, Modal, Select, Textarea } from '../ui';
import { PhotoField } from '../Attachments';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';

export function IssueForm({ data, vehicleId, onClose, onSaved }: FormProps & { data: ClientData; vehicleId?: string }) {
  const { values: v, set, setValues, submit, error, saving } = useForm({
    vehicleId: vehicleId ?? data.vehicles[0]?.id ?? '',
    description: '',
    photo: '',
  });

  const onSubmit = submit(
    async (x) => {
      await api('/api/issues', 'POST', { ...x, description: x.description.trim() });
      onSaved();
    },
    (x) => {
      if (!x.vehicleId) return 'Wybierz pojazd.';
      if (!x.description.trim()) return 'Opisz usterkę.';
    },
  );

  return (
    <Modal title="Zgłoś usterkę" onClose={onClose} footer={<FormFooter formId="issue-form" saving={saving} onClose={onClose} label="Wyślij zgłoszenie" />}>
      <form id="issue-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection>
          <Field label="Pojazd *" className="sm:col-span-2">
            <Select value={v.vehicleId} onChange={set('vehicleId')} options={data.vehicles.map((x) => ({ value: x.id, label: `${x.registration} · ${x.brand} ${x.model}` }))} />
          </Field>
          <Field label="Co się dzieje? *" className="sm:col-span-2">
            <Textarea rows={4} value={v.description} onChange={set('description')} placeholder="Np. kontrolka ciśnienia oleju, wyciek z lewego koła…" />
          </Field>
          <PhotoField value={v.photo} onChange={(photo) => setValues((x) => ({ ...x, photo }))} />
        </FormSection>
      </form>
    </Modal>
  );
}
