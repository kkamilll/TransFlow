'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { ClientData } from '@/types/fleet';
import { extractAllDeadlines } from '@/lib/date-utils';
import { api, today } from '@/lib/labels';
import { Navbar, tabsFor, type ActiveTab } from '@/components/Navbar';
import type { ModalState, Resource } from '@/components/types';
import { DashboardView } from '@/components/views/DashboardView';
import { FleetView } from '@/components/views/FleetView';
import { DriversView } from '@/components/views/DriversView';
import { OrdersView } from '@/components/views/OrdersView';
import { DeadlinesView } from '@/components/views/DeadlinesView';
import { ServicesView } from '@/components/views/ServicesView';
import { VehicleForm } from '@/components/forms/VehicleForm';
import { TrailerForm } from '@/components/forms/TrailerForm';
import { DriverForm } from '@/components/forms/DriverForm';
import { OrderForm } from '@/components/forms/OrderForm';
import { ServiceForm } from '@/components/forms/ServiceForm';
import { RenewForm } from '@/components/forms/RenewForm';
import { Toaster, toast } from '@/components/Toaster';
import { VehicleDetail } from '@/components/VehicleDetail';
import { GlobalSearch } from '@/components/GlobalSearch';
import { ClientsView } from '@/components/views/ClientsView';
import { InvoicesView } from '@/components/views/InvoicesView';
import { CostsView } from '@/components/views/CostsView';
import { SettingsView } from '@/components/views/SettingsView';
import { DriverPanel } from '@/components/views/DriverPanel';
import { ClientForm } from '@/components/forms/ClientForm';
import { CostForm } from '@/components/forms/CostForm';
import { InvoiceForm } from '@/components/forms/InvoiceForm';
import { IssueForm } from '@/components/forms/IssueForm';
import { UserForm } from '@/components/forms/UserForm';
import { AccountForm } from '@/components/forms/AccountForm';

const loadData = () => api<ClientData>('/api/data');

const empty: ClientData = {
  vehicles: [], trailers: [], drivers: [], services: [], orders: [], clients: [], costs: [], invoices: [], issues: [], users: [],
  settings: { company: { name: '', nip: '', address: '', bankAccount: '', email: '', phone: '', invoicePlace: '' }, reminderEmails: [] },
  me: { id: '', name: '', role: 'driver' },
  features: { email: false, gps: false, backup: false },
};

export default function HomePage() {
  const [data, setData] = useState<ClientData | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<ActiveTab>('dashboard');
  const [modal, setModal] = useState<ModalState>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  // Ctrl/⌘ + K opens global search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refresh = useCallback(() => {
    loadData().then(
      (json) => {
        setData(json);
        setError('');
      },
      () => setError('Nie udało się wczytać danych. Odśwież stronę.'),
    );
  }, []);

  useEffect(refresh, [refresh]);

  const db = data ?? empty;
  const deadlines = useMemo(() => extractAllDeadlines(db.vehicles, db.trailers, db.drivers), [db]);
  const urgentCount = deadlines.filter((d) => d.status === 'expired' || d.status === 'critical').length;
  const isOwner = db.me.role === 'owner';
  const openIssues = db.issues.filter((i) => i.status === 'open').length;
  const todayIso = today();
  const overdueInvoices = db.invoices.filter((i) => !i.paidAt && i.dueDate < todayIso).length;

  const remove = async (resource: Resource, id: string, name: string): Promise<boolean> => {
    if (!confirm(`Usunąć ${name}?`)) return false;
    let ok = false;
    try {
      await api(`/api/${resource}?id=${encodeURIComponent(id)}`, 'DELETE');
      toast('Usunięto');
      ok = true;
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    refresh();
    return ok;
  };

  // full server-side backup (same format as the daily copies, usable for restore)
  const exportData = () => {
    const a = document.createElement('a');
    a.href = '/api/backup';
    a.download = '';
    a.click();
  };

  const close = useCallback(() => setModal(null), []);
  const saved = () => {
    setModal(null);
    toast('Zapisano zmiany');
    refresh();
  };

  const logout = async () => {
    await api('/api/auth/logout', 'POST').catch(() => {});
    window.location.replace('/login');
  };

  if (!data && !error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-900">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  const viewProps = { data: db, open: setModal, remove };

  if (db.me.role === 'driver') {
    return (
      <>
        <DriverPanel data={db} open={setModal} onChanged={refresh} onLogout={logout} />
        {modal?.kind === 'issue' && <IssueForm data={db} vehicleId={modal.vehicleId} onClose={close} onSaved={saved} />}
        {modal?.kind === 'account' && <AccountForm data={db} onClose={close} onSaved={saved} />}
        <Toaster />
      </>
    );
  }

  const current: ActiveTab = tabsFor(isOwner).includes(tab) ? tab : 'dashboard';

  return (
    <div className="min-h-dvh lg:flex">
      <Navbar
        activeTab={current}
        setActiveTab={setTab}
        urgentCount={urgentCount + overdueInvoices}
        badges={{ deadlines: urgentCount, invoices: overdueInvoices, fleet: openIssues }}
        isOwner={isOwner}
        userName={db.me.name}
        onExportData={exportData}
        onLogout={logout}
        onAccount={() => setModal({ kind: 'account' })}
        onSearch={() => setSearchOpen(true)}
      />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-7xl">
          {error && <p className="mb-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

          {current === 'dashboard' && <DashboardView {...viewProps} deadlines={deadlines} navigate={setTab} onChanged={refresh} />}
          {current === 'fleet' && <FleetView {...viewProps} />}
          {current === 'drivers' && <DriversView {...viewProps} />}
          {current === 'orders' && <OrdersView {...viewProps} onChanged={refresh} />}
          {current === 'clients' && <ClientsView {...viewProps} />}
          {current === 'invoices' && <InvoicesView {...viewProps} onChanged={refresh} />}
          {current === 'costs' && <CostsView {...viewProps} />}
          {current === 'deadlines' && <DeadlinesView deadlines={deadlines} open={setModal} />}
          {current === 'services' && <ServicesView {...viewProps} />}
          {current === 'settings' && <SettingsView {...viewProps} onChanged={refresh} />}
        </div>
      </main>

      {modal?.kind === 'vehicle' && <VehicleForm vehicle={modal.item} data={db} onClose={close} onSaved={saved} />}
      {modal?.kind === 'trailer' && <TrailerForm trailer={modal.item} onClose={close} onSaved={saved} />}
      {modal?.kind === 'driver' && <DriverForm driver={modal.item} onClose={close} onSaved={saved} />}
      {modal?.kind === 'order' && <OrderForm order={modal.item} data={db} open={setModal} onClose={close} onSaved={saved} />}
      {modal?.kind === 'service' && <ServiceForm data={db} vehicleId={modal.vehicleId} onClose={close} onSaved={saved} />}
      {modal?.kind === 'vehicleDetail' && (
        <VehicleDetail
          vehicle={db.vehicles.find((v) => v.id === modal.item.id) ?? modal.item}
          data={db}
          open={setModal}
          onClose={close}
          onDelete={async () => {
            if (await remove('vehicles', modal.item.id, `pojazd ${modal.item.registration}`)) close();
          }}
        />
      )}
      {modal?.kind === 'cost' && <CostForm data={db} vehicleId={modal.vehicleId} orderId={modal.orderId} onClose={close} onSaved={saved} />}
      {modal?.kind === 'client' && <ClientForm client={modal.item} onClose={close} onSaved={saved} />}
      {modal?.kind === 'invoice' && <InvoiceForm data={db} order={modal.order} onClose={close} onSaved={saved} />}
      {modal?.kind === 'issue' && <IssueForm data={db} vehicleId={modal.vehicleId} onClose={close} onSaved={saved} />}
      {modal?.kind === 'account' && <AccountForm data={db} onClose={close} onSaved={saved} />}
      {modal?.kind === 'user' && <UserForm user={modal.item} data={db} onClose={close} onSaved={saved} />}
      {searchOpen && <GlobalSearch data={db} open={setModal} onClose={() => setSearchOpen(false)} />}
      <Toaster />
      {modal?.kind === 'renew' && <RenewForm item={modal.item} onClose={close} onSaved={saved} />}
    </div>
  );
}
