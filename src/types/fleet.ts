export type VehicleType = 'tractor' | 'solo' | 'van';
export type VehicleStatus = 'available' | 'in_transit' | 'maintenance' | 'out_of_service';
export type FuelType = 'diesel' | 'lng' | 'electric';

export type TrailerType = 
  | 'curtainsider' // Firanka / Standard
  | 'mega'         // Mega 3m
  | 'reefer'       // Chłodnia
  | 'tipper'       // Wywrotka
  | 'flatbed'      // Platforma
  | 'tanker'       // Cysterna
  | 'container';   // Podkontenerowa

export type TrailerStatus = 'available' | 'attached' | 'maintenance' | 'out_of_service';
export type DriverStatus = 'active' | 'on_leave' | 'sick_leave' | 'inactive';
export type ServiceType = 'inspection' | 'oil_filters' | 'tires' | 'brakes' | 'repair' | 'bodywork' | 'other';
export type OrderStatus = 'draft' | 'assigned' | 'in_transit' | 'delivered' | 'settled';

/** Uploaded file (photo or document) stored on the server. */
export interface Attachment {
  id: string;
  name: string; // original file name shown to the user
  file: string; // stored file name, served from /api/files/<file>
  mime: string;
  size: number;
  uploadedAt: string;
}

export type LatLng = [number, number];

/** Road route computed on the server (OSRM) and cached on the order. */
export interface RouteInfo {
  distanceKm: number;
  durationH: number;
  geometry: LatLng[];
}

export interface Vehicle {
  id: string;
  registration: string;
  brand: string;
  model: string;
  year: number;
  type: VehicleType;
  vin: string;
  mileage: number;
  fuelType: FuelType;
  averageFuelConsumption?: number;
  status: VehicleStatus;
  assignedDriverId?: string;
  assignedTrailerId?: string;
  
  // Terminy badań i przeglądów
  inspectionDate: string;
  inspectionExpiry: string;
  
  // Ubezpieczenia
  ocNumber: string;
  ocInsurer: string;
  ocExpiry: string;
  ocCost: number;
  
  acNumber?: string;
  acInsurer?: string;
  acExpiry?: string;
  acCost?: number;
  
  ocpdExpiry?: string;
  
  // Tachograf i UDT
  tachographCalibrationExpiry?: string;
  udtExpiry?: string;
  
  photo?: string;
  documents?: Attachment[];
  /** Last position reported by a GPS tracker (POST /api/gps). */
  position?: GpsPosition;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GpsPosition {
  lat: number;
  lng: number;
  speedKmh?: number;
  at: string; // ISO time of the reading
}

export interface Trailer {
  id: string;
  registration: string;
  brand: string;
  type: TrailerType;
  year: number;
  vin: string;
  status: TrailerStatus;
  currentVehicleId?: string;
  
  inspectionExpiry: string;
  ocNumber: string;
  ocInsurer: string;
  ocExpiry: string;
  ocCost: number;
  atpExpiry?: string; // dla chłodni
  
  photo?: string;
  documents?: Attachment[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Driver {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  drivingLicenseNumber: string;
  drivingLicenseCategories: string[];
  licenseExpiry: string;
  medicalCheckupExpiry: string;
  psychologicalCheckupExpiry: string;
  driverCardExpiry: string;
  code95Expiry: string;
  status: DriverStatus;
  assignedVehicleId?: string;
  photo?: string;
  documents?: Attachment[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRecord {
  id: string;
  targetType: 'vehicle' | 'trailer';
  targetId: string;
  targetRegistration: string;
  date: string;
  mileageAtService?: number;
  serviceType: ServiceType;
  description: string;
  workshopName: string;
  costNetto: number;
  costBrutto: number;
  invoiceNumber?: string;
  notes?: string;
  createdAt: string;
}

export interface TransportOrder {
  id: string;
  orderNumber: string;
  clientName: string;
  clientId?: string;
  loadingPlace: string;
  loadingDate: string;
  unloadingPlace: string;
  unloadingDate: string;
  cargoDescription: string;
  cargoWeightKg: number;
  rate: number;
  currency: 'PLN' | 'EUR';
  assignedVehicleId?: string;
  assignedDriverId?: string;
  status: OrderStatus;
  loadingCoords?: LatLng | null;
  unloadingCoords?: LatLng | null;
  route?: RouteInfo | null;
  documents?: Attachment[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Client {
  id: string;
  name: string;
  nip?: string;
  address?: string; // street, postal code, city
  country?: string;
  email?: string;
  phone?: string;
  paymentDays: number; // default payment term for invoices
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CostCategory = 'fuel' | 'toll' | 'other';

/** Running cost of a vehicle: fuel, road tolls, other. Amounts are net PLN. */
export interface CostRecord {
  id: string;
  vehicleId: string;
  orderId?: string;
  date: string;
  category: CostCategory;
  amount: number;
  liters?: number; // fuel only
  mileage?: number; // odometer at refuelling — used for consumption
  fullTank?: boolean;
  description?: string;
  createdAt: string;
}

export interface InvoiceParty {
  name: string;
  nip?: string;
  address?: string;
  country?: string;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit: string;
  netPrice: number;
  vatRate: number; // 23, 8, 0 or -1 for "np." (reverse charge / export)
}

export interface Invoice {
  id: string;
  number: string;
  orderId?: string;
  clientId?: string;
  seller: InvoiceParty & { bankAccount?: string };
  buyer: InvoiceParty;
  issueDate: string;
  saleDate: string;
  dueDate: string;
  currency: 'PLN' | 'EUR';
  items: InvoiceItem[];
  totalNet: number;
  totalVat: number;
  totalGross: number;
  paidAt?: string;
  notes?: string;
  createdAt: string;
}

export interface Issue {
  id: string;
  vehicleId: string;
  driverId?: string;
  reportedBy: string; // user name
  description: string;
  photo?: string;
  status: 'open' | 'resolved';
  createdAt: string;
  resolvedAt?: string;
}

export type Role = 'owner' | 'dispatcher' | 'driver';

/** User as sent to the client — never contains the password hash. */
export interface PublicUser {
  id: string;
  login: string;
  name: string;
  role: Role;
  driverId?: string;
  active: boolean;
  createdAt: string;
  /** two-step login (authenticator app) is on */
  twoFactor?: boolean;
}

export interface User extends Omit<PublicUser, 'twoFactor'> {
  passwordHash: string;
  /** bumped on password change / deactivation → invalidates sessions */
  tokenVersion: number;
  /** base32 TOTP secret when two-step login is on */
  totpSecret?: string;
  /** last accepted TOTP time step — a code cannot be reused */
  totpLastStep?: number;
}

export interface CompanySettings {
  name: string;
  nip: string;
  address: string;
  bankAccount: string;
  email: string;
  phone: string;
  invoicePlace: string;
}

export interface Settings {
  company: CompanySettings;
  /** e-mail addresses for daily deadline reminders */
  reminderEmails: string[];
}

export interface DatabaseData {
  vehicles: Vehicle[];
  trailers: Trailer[];
  drivers: Driver[];
  services: ServiceRecord[];
  orders: TransportOrder[];
  clients: Client[];
  costs: CostRecord[];
  invoices: Invoice[];
  issues: Issue[];
  users: User[];
  settings: Settings;
  meta: { lastReminder?: string; lastBackup?: string; adminTotp?: { secret: string; lastStep?: number } };
}

/** What the browser receives: users without secrets, current session info. */
export interface ClientData extends Omit<DatabaseData, 'users' | 'meta'> {
  users: PublicUser[];
  me: { id: string; name: string; role: Role; driverId?: string; twoFactor?: boolean };
  features: { email: boolean; gps: boolean; backup: boolean; lastBackup?: string; lastReminder?: string };
}

export type DeadlineStatus = 'expired' | 'critical' | 'warning' | 'valid';

export interface DeadlineItem {
  id: string;
  targetType: 'vehicle' | 'trailer' | 'driver';
  targetId: string;
  targetName: string;
  subTitle: string;
  deadlineType: 
    | 'inspection' 
    | 'oc' 
    | 'ac' 
    | 'ocpd' 
    | 'tachograph' 
    | 'udt' 
    | 'atp' 
    | 'medical' 
    | 'psychological' 
    | 'driver_card' 
    | 'code95';
  title: string;
  expiryDate: string;
  daysRemaining: number;
  status: DeadlineStatus;
}

