'use client';

import type { ClientData, ServiceType } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, serviceType, toOptions, today } from '@/lib/labels';
import { formatCurrency } from '@/lib/date-utils';
import { Field, FormError, FormSection, Input, Modal, Select } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';

interface Values {
  target: string; // "vehicle:id" | "trailer:id"
  date: string;
  serviceType: ServiceType;
  description: string;
  workshopName: string;
  costNetto: number | '';
  mileageAtService: number | '';
  invoiceNumber: string;
}

export function ServiceForm({ data, vehicleId, onClose, onSaved }: FormProps & { data: ClientData; vehicleId?: string }) {
  const firstVehicle = data.vehicles.find((v) => v.id === vehicleId) ?? data.vehicles[0];
  const { values: s, set, submit, error, saving } = useForm<Values>({
    target: firstVehicle ? `vehicle:${firstVehicle.id}` : '',
    date: today(),
    serviceType: 'repair',
    description: '',
    workshopName: '',
    costNetto: '',
    mileageAtService: firstVehicle?.mileage ?? '',
    invoiceNumber: '',
  });

  const targetOptions = [
    ...data.vehicles.map((v) => ({ value: `vehicle:${v.id}`, label: `${v.registration} · ${v.brand} ${v.model}` })),
    ...data.trailers.map((t) => ({ value: `trailer:${t.id}`, label: `${t.registration} · naczepa ${t.brand}` })),
  ];
  const isVehicle = s.target.startsWith('vehicle:');

  const onSubmit = submit(
    async (values) => {
      const [targetType, targetId] = values.target.split(':') as ['vehicle' | 'trailer', string];
      await api('/api/services', 'POST', {
        targetType,
        targetId,
        date: values.date,
        serviceType: values.serviceType,
        description: values.description.trim(),
        workshopName: values.workshopName.trim(),
        costNetto: Number(values.costNetto) || 0,
        mileageAtService: isVehicle && values.mileageAtService !== '' ? Number(values.mileageAtService) : undefined,
        invoiceNumber: values.invoiceNumber.trim() || undefined,
      });
      onSaved();
    },
    (v) => {
      if (!v.target) return 'Wybierz pojazd lub naczepę.';
      if (!v.description.trim()) return 'Opisz wykonane prace.';
    },
  );

  return (
    <Modal title="Nowy wpis serwisowy" onClose={onClose} footer={<FormFooter formId="service-form" saving={saving} onClose={onClose} />}>
      <form id="service-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection>
          <Field label="Pojazd / naczepa *" className="sm:col-span-2"><Select value={s.target} onChange={set('target')} options={targetOptions} /></Field>
          <Field label="Rodzaj"><Select value={s.serviceType} onChange={set('serviceType')} options={toOptions(serviceType)} /></Field>
          <Field label="Data"><Input type="date" value={s.date} onChange={set('date')} /></Field>
          <Field label="Opis prac *" className="sm:col-span-2"><Input value={s.description} onChange={set('description')} placeholder="Wymiana klocków hamulcowych" /></Field>
          <Field label="Warsztat"><Input value={s.workshopName} onChange={set('workshopName')} /></Field>
          <Field label="Nr faktury"><Input value={s.invoiceNumber} onChange={set('invoiceNumber')} /></Field>
          <Field label={`Koszt netto${s.costNetto ? ` · brutto ${formatCurrency(Number(s.costNetto) * 1.23)}` : ''}`}>
            <Input type="number" min={0} step="0.01" value={s.costNetto} onChange={set('costNetto')} />
          </Field>
          {isVehicle && <Field label="Przebieg (km)"><Input type="number" min={0} value={s.mileageAtService} onChange={set('mileageAtService')} /></Field>}
        </FormSection>
      </form>
    </Modal>
  );
}
