import type { Client, ClientData, DeadlineItem, Driver, PublicUser, Trailer, TransportOrder, Vehicle } from '@/types/fleet';

export type ModalState =
  | { kind: 'vehicle'; item?: Vehicle }
  | { kind: 'trailer'; item?: Trailer }
  | { kind: 'driver'; item?: Driver }
  | { kind: 'order'; item?: TransportOrder }
  | { kind: 'vehicleDetail'; item: Vehicle }
  | { kind: 'service'; vehicleId?: string }
  | { kind: 'cost'; vehicleId?: string; orderId?: string }
  | { kind: 'client'; item?: Client }
  | { kind: 'invoice'; order?: TransportOrder }
  | { kind: 'issue'; vehicleId?: string }
  | { kind: 'user'; item?: PublicUser }
  | { kind: 'renew'; item: DeadlineItem }
  | { kind: 'account' }
  | null;

export type Resource = 'vehicles' | 'trailers' | 'drivers' | 'orders' | 'services' | 'costs' | 'clients' | 'invoices' | 'issues' | 'users';

export interface ViewProps {
  data: ClientData;
  open: (modal: ModalState) => void;
  remove: (resource: Resource, id: string, name: string) => Promise<boolean> | void;
}

export interface FormProps {
  onClose: () => void;
  onSaved: () => void;
}
