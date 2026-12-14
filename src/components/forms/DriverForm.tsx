'use client';

import type { Driver } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, driverStatus, inYear, toOptions } from '@/lib/labels';
import { Field, FormError, FormSection, Input, Modal, Select, Textarea } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';
import { Documents, PhotoField } from '../Attachments';

type DriverValues = Partial<Omit<Driver, 'drivingLicenseCategories'>> & { categories: string };

export function DriverForm({ driver, onClose, onSaved }: FormProps & { driver?: Driver }) {
  const { values: d, set, setValues, submit, error, saving } = useForm<DriverValues>(
    driver
      ? { ...driver, categories: driver.drivingLicenseCategories.join(', ') }
      : {
          firstName: '',
          lastName: '',
          phone: '',
          email: '',
          status: 'active',
          drivingLicenseNumber: '',
          categories: 'C, C+E',
          licenseExpiry: '',
          medicalCheckupExpiry: inYear(),
          psychologicalCheckupExpiry: inYear(),
          driverCardExpiry: inYear(),
          code95Expiry: inYear(),
          notes: '',
        },
  );

  const onSubmit = submit(
    async ({ categories, ...values }) => {
      await api('/api/drivers', driver ? 'PUT' : 'POST', {
        ...values,
        firstName: values.firstName!.trim(),
        lastName: values.lastName!.trim(),
        drivingLicenseCategories: categories.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean),
      });
      onSaved();
    },
    (values) => {
      if (!values.firstName?.trim() || !values.lastName?.trim()) return 'Podaj imię i nazwisko.';
      if (!values.phone?.trim()) return 'Podaj numer telefonu.';
    },
  );

  return (
    <Modal
      title={driver ? `${driver.firstName} ${driver.lastName}` : 'Nowy kierowca'}
      onClose={onClose}
      size="lg"
      footer={<FormFooter formId="driver-form" saving={saving} onClose={onClose} />}
    >
      <form id="driver-form" onSubmit={onSubmit}>
        <FormError message={error} />
        <FormSection title="Dane osobowe">
          <PhotoField kind="person" value={d.photo} onChange={(photo) => setValues((x) => ({ ...x, photo }))} />
          <Field label="Imię *"><Input value={d.firstName} onChange={set('firstName')} autoComplete="given-name" /></Field>
          <Field label="Nazwisko *"><Input value={d.lastName} onChange={set('lastName')} autoComplete="family-name" /></Field>
          <Field label="Telefon *"><Input type="tel" value={d.phone} onChange={set('phone')} placeholder="+48 600 000 000" /></Field>
          <Field label="E-mail"><Input type="email" value={d.email ?? ''} onChange={set('email')} /></Field>
          <Field label="Status"><Select value={d.status} onChange={set('status')} options={toOptions(driverStatus)} /></Field>
        </FormSection>

        <FormSection title="Uprawnienia">
          <Field label="Nr prawa jazdy"><Input value={d.drivingLicenseNumber} onChange={set('drivingLicenseNumber')} /></Field>
          <Field label="Kategorie"><Input value={d.categories} onChange={set('categories')} placeholder="C, C+E" /></Field>
          <Field label="Badania lekarskie do"><Input type="date" value={d.medicalCheckupExpiry} onChange={set('medicalCheckupExpiry')} /></Field>
          <Field label="Psychotesty do"><Input type="date" value={d.psychologicalCheckupExpiry} onChange={set('psychologicalCheckupExpiry')} /></Field>
          <Field label="Karta kierowcy do"><Input type="date" value={d.driverCardExpiry} onChange={set('driverCardExpiry')} /></Field>
          <Field label="Kod 95 do"><Input type="date" value={d.code95Expiry} onChange={set('code95Expiry')} /></Field>
        </FormSection>

        <FormSection title="Dokumenty">
          <Documents value={d.documents} onChange={(documents) => setValues((x) => ({ ...x, documents }))} />
        </FormSection>

        <FormSection>
          <Field label="Notatki" className="sm:col-span-2"><Textarea value={d.notes ?? ''} onChange={set('notes')} /></Field>
        </FormSection>
      </form>
    </Modal>
  );
}
