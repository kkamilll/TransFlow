'use client';

import type { ClientData, Vehicle } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, inYear, toOptions, today, vehicleStatus, vehicleType } from '@/lib/labels';
import { Field, FormError, FormSection, Input, Modal, Select, Textarea } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';
import { Documents, PhotoField } from '../Attachments';

const blank = (): Partial<Vehicle> => ({
  registration: '',
  brand: '',
  model: '',
  year: new Date().getFullYear(),
  type: 'tractor',
  status: 'available',
  mileage: 0,
  vin: '',
  fuelType: 'diesel',
  assignedDriverId: '',
  assignedTrailerId: '',
  inspectionDate: today(),
  inspectionExpiry: inYear(),
  ocNumber: '',
  ocInsurer: '',
  ocExpiry: inYear(),
  ocCost: 0,
  tachographCalibrationExpiry: '',
  notes: '',
});

export function VehicleForm({ vehicle, data, onClose, onSaved }: FormProps & { vehicle?: Vehicle; data: ClientData }) {
  const { values: v, set, setValues, submit, error, saving } = useForm<Partial<Vehicle>>(vehicle ? { ...vehicle } : blank());

  const takenTrailers = new Set(data.vehicles.filter((x) => x.id !== vehicle?.id).map((x) => x.assignedTrailerId));
  const driverOptions = [{ value: '', label: '— brak —' }, ...data.drivers.map((d) => ({ value: d.id, label: `${d.firstName} ${d.lastName}` }))];
  const trailerOptions = [
    { value: '', label: '— brak —' },
    ...data.trailers.filter((t) => !takenTrailers.has(t.id)).map((t) => ({ value: t.id, label: `${t.registration} · ${t.brand}` })),
  ];

  const onSubmit = submit(
    async (values) => {
      const payload = { ...values, registration: values.registration!.trim().toUpperCase(), mileage: Number(values.mileage) || 0 };
      if (payload.type === 'van') payload.assignedTrailerId = '';
      await api('/api/vehicles', vehicle ? 'PUT' : 'POST', payload);
      onSaved();
    },
    (values) => {
      if (!values.registration?.trim() || !values.brand?.trim()) return 'Podaj numer rejestracyjny i markę.';
    },
  );

  return (
    <Modal
      title={vehicle ? `Pojazd ${vehicle.registration}` : 'Nowy pojazd'}
      onClose={onClose}
      size="lg"
      footer={<FormFooter formId="vehicle-form" saving={saving} onClose={onClose} />}
    >
      <form id="vehicle-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection title="Dane pojazdu">
          <PhotoField kind="vehicle" value={v.photo} onChange={(photo) => setValues((x) => ({ ...x, photo }))} />
          <Field label="Nr rejestracyjny *"><Input value={v.registration} onChange={set('registration')} placeholder="WI 1234A" className="font-mono uppercase" /></Field>
          <Field label="Typ"><Select value={v.type} onChange={set('type')} options={toOptions(vehicleType)} /></Field>
          <Field label="Marka *"><Input value={v.brand} onChange={set('brand')} placeholder="Scania" /></Field>
          <Field label="Model"><Input value={v.model} onChange={set('model')} placeholder="R 450" /></Field>
          <Field label="Rok produkcji"><Input type="number" value={v.year} onChange={set('year')} /></Field>
          <Field label="Przebieg (km)"><Input type="number" min={0} value={v.mileage} onChange={set('mileage')} /></Field>
          <Field label="VIN" className="sm:col-span-2"><Input value={v.vin} onChange={set('vin')} className="font-mono uppercase" /></Field>
        </FormSection>

        <FormSection title="Przydział">
          <Field label="Status"><Select value={v.status} onChange={set('status')} options={toOptions(vehicleStatus)} /></Field>
          <Field label="Kierowca"><Select value={v.assignedDriverId ?? ''} onChange={set('assignedDriverId')} options={driverOptions} /></Field>
          {v.type !== 'van' && (
            <Field label="Naczepa"><Select value={v.assignedTrailerId ?? ''} onChange={set('assignedTrailerId')} options={trailerOptions} /></Field>
          )}
        </FormSection>

        <FormSection title="Terminy">
          <Field label="Przegląd ważny do"><Input type="date" value={v.inspectionExpiry} onChange={set('inspectionExpiry')} /></Field>
          <Field label="Tachograf ważny do"><Input type="date" value={v.tachographCalibrationExpiry ?? ''} onChange={set('tachographCalibrationExpiry')} /></Field>
          <Field label="Polisa OC ważna do"><Input type="date" value={v.ocExpiry} onChange={set('ocExpiry')} /></Field>
          <Field label="Ubezpieczyciel OC"><Input value={v.ocInsurer} onChange={set('ocInsurer')} placeholder="PZU" /></Field>
        </FormSection>

        <FormSection title="Dokumenty">
          <Documents value={v.documents} onChange={(documents) => setValues((x) => ({ ...x, documents }))} />
        </FormSection>

        <FormSection>
          <Field label="Notatki" className="sm:col-span-2"><Textarea value={v.notes ?? ''} onChange={set('notes')} /></Field>
        </FormSection>
      </form>
    </Modal>
  );
}
