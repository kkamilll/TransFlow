'use client';

import { Plus, Trash2 } from 'lucide-react';
import type { ClientData, InvoiceItem, TransportOrder } from '@/types/fleet';
import type { FormProps } from '../types';
import { api, isoDate, today } from '@/lib/labels';
import { invoiceTotals, lineTotals } from '@/lib/invoice-math';
import { Button, Field, FormError, FormSection, Input, Modal, Select, Textarea } from '../ui';
import { FormFooter } from './FormFooter';
import { useForm } from './useForm';

type Item = Omit<InvoiceItem, 'quantity' | 'netPrice'> & { quantity: number | ''; netPrice: number | '' };

const addDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return isoDate(d);
};

/** Domestic = both places in Poland (no country given, or "Polska"). */
const isDomestic = (o: TransportOrder) => [o.loadingPlace, o.unloadingPlace].every((p) => !p.includes(',') || /polska|poland/i.test(p));

const money = (n: number, cur: string) => `${n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur === 'EUR' ? '€' : 'zł'}`;

const VAT_OPTIONS = [
  { value: '23', label: '23%' },
  { value: '8', label: '8%' },
  { value: '5', label: '5%' },
  { value: '0', label: '0%' },
  { value: '-1', label: 'np.' },
];

export function InvoiceForm({ data, order, onClose, onSaved }: FormProps & { data: ClientData; order?: TransportOrder }) {
  const client = data.clients.find((c) => c.id === order?.clientId) ?? data.clients.find((c) => c.name === order?.clientName);
  const issue = today();
  const { values: f, set, setValues, submit, error, saving } = useForm({
    clientId: client?.id ?? '',
    buyerName: client?.name ?? order?.clientName ?? '',
    buyerNip: client?.nip ?? '',
    buyerAddress: client?.address ?? '',
    buyerCountry: client?.country ?? '',
    issueDate: issue,
    saleDate: order?.unloadingDate ?? issue,
    dueDate: addDays(issue, client?.paymentDays ?? 30),
    currency: order?.currency ?? 'PLN',
    notes: order ? `Zlecenie ${order.orderNumber}` : '',
    items: [
      {
        description: order
          ? `Usługa transportowa: ${order.loadingPlace} → ${order.unloadingPlace}${order.cargoDescription ? ` (${order.cargoDescription})` : ''}`
          : 'Usługa transportowa',
        quantity: 1,
        unit: 'usł.',
        netPrice: order?.rate ?? '',
        vatRate: order && !isDomestic(order) ? 0 : 23,
      },
    ] as Item[],
  });

  const pickClient = (id: string) => {
    const c = data.clients.find((x) => x.id === id);
    setValues((v) => ({
      ...v,
      clientId: id,
      ...(c && { buyerName: c.name, buyerNip: c.nip ?? '', buyerAddress: c.address ?? '', buyerCountry: c.country ?? '', dueDate: addDays(v.issueDate, c.paymentDays) }),
    }));
  };
  const setItem = (i: number, patch: Partial<Item>) => setValues((v) => ({ ...v, items: v.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));

  const numeric = f.items.map((i) => ({ ...i, quantity: Number(i.quantity) || 0, netPrice: Number(i.netPrice) || 0 }));
  const totals = invoiceTotals(numeric);

  const onSubmit = submit(
    async (v) => {
      await api('/api/invoices', 'POST', {
        orderId: order?.id,
        clientId: v.clientId || undefined,
        buyer: { name: v.buyerName.trim(), nip: v.buyerNip.trim(), address: v.buyerAddress.trim(), country: v.buyerCountry.trim() },
        issueDate: v.issueDate,
        saleDate: v.saleDate,
        dueDate: v.dueDate,
        currency: v.currency,
        items: numeric,
        notes: v.notes.trim() || undefined,
      });
      onSaved();
    },
    (v) => {
      if (!v.buyerName.trim()) return 'Podaj nabywcę.';
      if (numeric.some((i) => !i.description.trim() || !i.quantity)) return 'Uzupełnij opis i ilość każdej pozycji.';
    },
  );

  return (
    <Modal title={order ? `Faktura do ${order.orderNumber}` : 'Nowa faktura'} onClose={onClose} size="xl" footer={<FormFooter formId="invoice-form" saving={saving} onClose={onClose} label="Wystaw fakturę" />}>
      <form id="invoice-form" onSubmit={onSubmit}>
        <FormError message={error} />
        {!data.settings.company.nip && (
          <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Uzupełnij dane swojej firmy w Ustawieniach — są wymagane na fakturze.</p>
        )}
        <FormSection title="Nabywca">
          <Field label="Klient z listy" className="sm:col-span-2">
            <Select value={f.clientId} onChange={(e) => pickClient(e.target.value)} options={[{ value: '', label: '— wpisz ręcznie —' }, ...data.clients.map((c) => ({ value: c.id, label: c.name }))]} />
          </Field>
          <Field label="Nazwa *" className="sm:col-span-2"><Input value={f.buyerName} onChange={set('buyerName')} /></Field>
          <Field label="NIP / VAT UE"><Input value={f.buyerNip} onChange={set('buyerNip')} /></Field>
          <Field label="Kraj"><Input value={f.buyerCountry} onChange={set('buyerCountry')} /></Field>
          <Field label="Adres" className="sm:col-span-2"><Input value={f.buyerAddress} onChange={set('buyerAddress')} /></Field>
        </FormSection>

        <FormSection title="Daty i waluta">
          <Field label="Data wystawienia"><Input type="date" value={f.issueDate} onChange={set('issueDate')} /></Field>
          <Field label="Data sprzedaży"><Input type="date" value={f.saleDate} onChange={set('saleDate')} /></Field>
          <Field label="Termin płatności"><Input type="date" value={f.dueDate} onChange={set('dueDate')} /></Field>
          <Field label="Waluta"><Select value={f.currency} onChange={set('currency')} options={[{ value: 'PLN', label: 'PLN' }, { value: 'EUR', label: 'EUR' }]} /></Field>
        </FormSection>

        <fieldset className="mt-6 border-t border-slate-100 pt-6">
          <legend className="mb-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Pozycje</legend>
          <div className="space-y-3">
            {f.items.map((it, i) => (
              <div key={i} className="grid grid-cols-6 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-12">
                <Input className="col-span-6 sm:col-span-12" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Opis usługi" aria-label="Opis" />
                <Input className="col-span-2 sm:col-span-2" type="number" min={0} step="0.001" value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value === '' ? '' : Number(e.target.value) })} aria-label="Ilość" />
                <Input className="col-span-2 sm:col-span-2" value={it.unit} onChange={(e) => setItem(i, { unit: e.target.value })} aria-label="Jednostka" />
                <Select className="col-span-2 sm:col-span-2" value={String(it.vatRate)} onChange={(e) => setItem(i, { vatRate: Number(e.target.value) })} options={VAT_OPTIONS} aria-label="VAT" />
                <Input className="col-span-4 sm:col-span-3" type="number" min={0} step="0.01" value={it.netPrice} onChange={(e) => setItem(i, { netPrice: e.target.value === '' ? '' : Number(e.target.value) })} placeholder="Cena netto" aria-label="Cena netto" />
                <div className="col-span-2 flex items-center justify-end gap-2 sm:col-span-3">
                  <span className="truncate text-sm tabular-nums text-slate-700">{money(lineTotals(numeric[i]).gross, f.currency)}</span>
                  {f.items.length > 1 && (
                    <Button type="button" variant="danger" size="icon" aria-label="Usuń pozycję" onClick={() => setValues((v) => ({ ...v, items: v.items.filter((_, j) => j !== i) }))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={Plus}
            className="mt-3"
            onClick={() => setValues((v) => ({ ...v, items: [...v.items, { description: '', quantity: 1, unit: 'usł.', netPrice: '', vatRate: v.items[0]?.vatRate ?? 23 }] }))}
          >
            Dodaj pozycję
          </Button>
          <dl className="mt-4 ml-auto grid max-w-xs grid-cols-2 gap-y-1 text-sm">
            <dt className="text-slate-500">Netto</dt><dd className="text-right tabular-nums">{money(totals.totalNet, f.currency)}</dd>
            <dt className="text-slate-500">VAT</dt><dd className="text-right tabular-nums">{money(totals.totalVat, f.currency)}</dd>
            <dt className="font-semibold text-slate-900">Brutto</dt><dd className="text-right font-semibold tabular-nums text-slate-900">{money(totals.totalGross, f.currency)}</dd>
          </dl>
          <p className="mt-2 text-xs text-slate-400">Transport międzynarodowy zwykle 0% lub „np.” (odwrotne obciążenie) — stawkę potwierdź z księgowością.</p>
        </fieldset>

        <FormSection title="Uwagi">
          <Field label="Uwagi na fakturze" className="sm:col-span-2"><Textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        </FormSection>
      </form>
    </Modal>
  );
}
