'use client';

import type { ClientData, CostCategory } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, costCategory, toOptions, today } from '@/lib/labels';
import { Field, FormError, FormSection, Input, Modal, Select } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';

interface Values {
  vehicleId: string;
  orderId: string;
  date: string;
  category: CostCategory;
  amount: number | '';
  liters: number | '';
  mileage: number | '';
  fullTank: boolean;
  description: string;
}

export function CostForm({ data, vehicleId, orderId, onClose, onSaved }: FormProps & { data: ClientData; vehicleId?: string; orderId?: string }) {
  const order = data.orders.find((o) => o.id === orderId);
  const first = data.vehicles.find((v) => v.id === (vehicleId ?? order?.assignedVehicleId)) ?? data.vehicles[0];
  const { values: c, set, setValues, submit, error, saving } = useForm<Values>({
    vehicleId: first?.id ?? '',
    orderId: orderId ?? '',
    date: today(),
    category: 'fuel',
    amount: '',
    liters: '',
    mileage: '',
    fullTank: true,
    description: '',
  });
  const fuel = c.category === 'fuel';

  // orders of the chosen vehicle, newest first
  const orderOptions = [
    { value: '', label: '— bez przypisania —' },
    ...data.orders
      .filter((o) => o.assignedVehicleId === c.vehicleId)
      .map((o) => ({ value: o.id, label: `${o.orderNumber} · ${o.loadingPlace.split(',')[0]} → ${o.unloadingPlace.split(',')[0]}` })),
  ];
  const vehicle = data.vehicles.find((v) => v.id === c.vehicleId);

  const onSubmit = submit(
    async (v) => {
      await api('/api/costs', 'POST', {
        vehicleId: v.vehicleId,
        orderId: v.orderId || undefined,
        date: v.date,
        category: v.category,
        amount: Number(v.amount) || 0,
        liters: fuel && v.liters !== '' ? Number(v.liters) : undefined,
        mileage: v.mileage !== '' ? Number(v.mileage) : undefined,
        fullTank: fuel ? v.fullTank : undefined,
        description: v.description.trim() || undefined,
      });
      onSaved();
    },
    (v) => {
      if (!v.vehicleId) return 'Wybierz pojazd.';
      if (!Number(v.amount)) return 'Podaj kwotę.';
    },
  );

  const unitPrice = fuel && Number(c.amount) && Number(c.liters) ? (Number(c.amount) / Number(c.liters)).toFixed(2).replace('.', ',') : null;

  return (
    <Modal title="Nowy koszt" onClose={onClose} footer={<FormFooter formId="cost-form" saving={saving} onClose={onClose} />}>
      <form id="cost-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection>
          <Field label="Pojazd *">
            <Select
              value={c.vehicleId}
              onChange={(e) => setValues((x) => ({ ...x, vehicleId: e.target.value, orderId: '' }))}
              options={data.vehicles.map((v) => ({ value: v.id, label: `${v.registration} · ${v.brand}` }))}
            />
          </Field>
          <Field label="Rodzaj"><Select value={c.category} onChange={set('category')} options={toOptions(costCategory)} /></Field>
          <Field label="Data"><Input type="date" value={c.date} onChange={set('date')} /></Field>
          <Field label="Kwota netto (zł) *"><Input type="number" min={0} step="0.01" value={c.amount} onChange={set('amount')} /></Field>
          {fuel && (
            <Field label={`Litry${unitPrice ? ` · ${unitPrice} zł/l` : ''}`}>
              <Input type="number" min={0} step="0.01" value={c.liters} onChange={set('liters')} />
            </Field>
          )}
          <Field label={`Stan licznika (km)${vehicle ? ` · ostatnio ${vehicle.mileage.toLocaleString('pl-PL')}` : ''}`}>
            <Input type="number" min={0} value={c.mileage} onChange={set('mileage')} />
          </Field>
          <Field label="Zlecenie" className="sm:col-span-2"><Select value={c.orderId} onChange={set('orderId')} options={orderOptions} /></Field>
          <Field label="Opis" className="sm:col-span-2">
            <Input value={c.description} onChange={set('description')} placeholder={fuel ? 'Stacja, kraj' : c.category === 'toll' ? 'e-TOLL, Toll Collect, winieta…' : ''} />
          </Field>
          {fuel && (
            <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
              <input type="checkbox" checked={c.fullTank} onChange={(e) => setValues((x) => ({ ...x, fullTank: e.target.checked }))} className="h-4 w-4 accent-brand-500" />
              Tankowanie do pełna (dokładniejsze spalanie)
            </label>
          )}
        </FormSection>
      </form>
    </Modal>
  );
}
