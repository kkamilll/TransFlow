import { z } from 'zod';
import { MAX_FILE_BYTES, STORED_NAME } from './files';

z.config(z.locales.pl());

const text = (max = 200) => z.string().trim().max(max);
const required = (max = 200) => text(max).min(1, 'Pole wymagane');
const date = z.union([z.literal(''), z.iso.date()]);
const optDate = date.optional();
const optId = z.string().max(64).optional();
const money = z.coerce.number().min(0).max(100_000_000);
const currentYear = new Date().getFullYear();

const storedFile = z.string().regex(STORED_NAME, 'Nieprawidłowy plik');
const attachment = z.object({
  id: z.string().max(64),
  name: text(120),
  file: storedFile,
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  size: z.number().int().min(0).max(MAX_FILE_BYTES),
  uploadedAt: z.string().max(40),
});
const files = {
  photo: z.union([z.literal(''), storedFile]).optional(),
  documents: z.array(attachment).max(30).optional(),
};

export const vehicleSchema = z.object({
  ...files,
  id: optId,
  registration: required(20).transform((s) => s.toUpperCase()),
  brand: required(60),
  model: text(80).default(''),
  year: z.coerce.number().int().min(1950).max(currentYear + 1),
  type: z.enum(['tractor', 'solo', 'van']),
  vin: text(17).transform((s) => s.toUpperCase()).default(''),
  mileage: z.coerce.number().int().min(0).max(10_000_000),
  fuelType: z.enum(['diesel', 'lng', 'electric']).default('diesel'),
  averageFuelConsumption: z.coerce.number().min(0).max(200).optional(),
  status: z.enum(['available', 'in_transit', 'maintenance', 'out_of_service']),
  assignedDriverId: optId,
  assignedTrailerId: optId,
  inspectionDate: optDate,
  inspectionExpiry: date,
  ocNumber: text(60).default(''),
  ocInsurer: text(80).default(''),
  ocExpiry: date,
  ocCost: money.default(0),
  acNumber: text(60).optional(),
  acInsurer: text(80).optional(),
  acExpiry: optDate,
  acCost: money.optional(),
  ocpdExpiry: optDate,
  tachographCalibrationExpiry: optDate,
  udtExpiry: optDate,
  notes: text(2000).optional(),
});

export const trailerSchema = z.object({
  ...files,
  id: optId,
  registration: required(20).transform((s) => s.toUpperCase()),
  brand: required(60),
  type: z.enum(['curtainsider', 'mega', 'reefer', 'tipper', 'flatbed', 'tanker', 'container']),
  year: z.coerce.number().int().min(1950).max(currentYear + 1),
  vin: text(17).transform((s) => s.toUpperCase()).default(''),
  status: z.enum(['available', 'attached', 'maintenance', 'out_of_service']),
  inspectionExpiry: date,
  ocNumber: text(60).default(''),
  ocInsurer: text(80).default(''),
  ocExpiry: date,
  ocCost: money.default(0),
  atpExpiry: optDate,
  notes: text(2000).optional(),
});

export const driverSchema = z.object({
  ...files,
  id: optId,
  firstName: required(60),
  lastName: required(60),
  phone: required(30).regex(/^[+\d\s()-]+$/, 'Nieprawidłowy numer telefonu'),
  email: z.union([z.literal(''), z.email().max(120)]).optional(),
  drivingLicenseNumber: text(40).default(''),
  drivingLicenseCategories: z.array(text(10)).max(20).default([]),
  licenseExpiry: optDate.default(''),
  medicalCheckupExpiry: date,
  psychologicalCheckupExpiry: date,
  driverCardExpiry: date,
  code95Expiry: date,
  status: z.enum(['active', 'on_leave', 'sick_leave', 'inactive']),
  notes: text(2000).optional(),
});

export const orderSchema = z
  .object({
    id: optId,
    documents: files.documents,
    orderNumber: text(40).optional(),
    clientName: required(120),
    loadingPlace: required(120),
    loadingDate: z.iso.date(),
    unloadingPlace: required(120),
    unloadingDate: z.iso.date(),
    cargoDescription: text(300).default(''),
    cargoWeightKg: z.coerce.number().min(0).max(100_000).default(0),
    rate: money,
    currency: z.enum(['PLN', 'EUR']),
    assignedVehicleId: optId,
    assignedDriverId: optId,
    status: z.enum(['draft', 'assigned', 'in_transit', 'delivered', 'settled']),
    notes: text(2000).optional(),
  })
  .refine((o) => o.unloadingDate >= o.loadingDate, { message: 'Rozładunek nie może być przed załadunkiem', path: ['unloadingDate'] });

export const serviceSchema = z.object({
  targetType: z.enum(['vehicle', 'trailer']),
  targetId: required(64),
  date: z.iso.date(),
  mileageAtService: z.coerce.number().int().min(0).max(10_000_000).optional(),
  serviceType: z.enum(['inspection', 'oil_filters', 'tires', 'brakes', 'repair', 'bodywork', 'other']),
  description: required(300),
  workshopName: text(120).default(''),
  costNetto: money,
  invoiceNumber: text(60).optional(),
  notes: text(2000).optional(),
});

export const clientSchema = z.object({
  id: optId,
  name: required(160),
  nip: text(20).default(''),
  address: text(200).default(''),
  country: text(60).default(''),
  email: z.union([z.literal(''), z.email().max(120)]).default(''),
  phone: z.union([z.literal(''), text(30).regex(/^[+\d\s()-]+$/, 'Nieprawidłowy numer telefonu')]).default(''),
  paymentDays: z.coerce.number().int().min(0).max(180).default(30),
  notes: text(2000).optional(),
});

export const costSchema = z.object({
  vehicleId: required(64),
  orderId: optId,
  date: z.iso.date(),
  category: z.enum(['fuel', 'toll', 'other']),
  amount: money,
  liters: z.coerce.number().min(0).max(5000).optional(),
  mileage: z.coerce.number().int().min(0).max(10_000_000).optional(),
  fullTank: z.boolean().optional(),
  description: text(200).optional(),
});

const invoiceItem = z.object({
  description: required(200),
  quantity: z.coerce.number().min(0.001).max(100_000),
  unit: text(10).default('usł.'),
  netPrice: z.coerce.number().min(0).max(100_000_000),
  vatRate: z.union([z.literal(23), z.literal(8), z.literal(5), z.literal(0), z.literal(-1)]),
});

export const invoiceSchema = z
  .object({
    orderId: optId,
    clientId: optId,
    buyer: z.object({ name: required(160), nip: text(20).default(''), address: text(200).default(''), country: text(60).default('') }),
    issueDate: z.iso.date(),
    saleDate: z.iso.date(),
    dueDate: z.iso.date(),
    currency: z.enum(['PLN', 'EUR']),
    items: z.array(invoiceItem).min(1, 'Dodaj co najmniej jedną pozycję').max(50),
    notes: text(1000).optional(),
  })
  .refine((i) => i.dueDate >= i.issueDate, { message: 'nie może być przed datą wystawienia', path: ['dueDate'] });

export const invoicePaidSchema = z.object({ id: required(64), paidAt: z.union([z.literal(''), z.iso.date()]) });

export const issueSchema = z.object({
  vehicleId: required(64),
  description: required(1000),
  photo: z.union([z.literal(''), storedFile]).optional(),
});

export const issueResolveSchema = z.object({ id: required(64), status: z.enum(['open', 'resolved']) });

/** Driver progress on an order: status step and/or added documents (e.g. CMR photo). */
export const orderProgressSchema = z.object({
  id: required(64),
  status: z.enum(['in_transit', 'delivered']).optional(),
  addDocuments: z.array(attachment).max(10).optional(),
});

const login = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Min. 3 znaki')
  .max(40)
  .regex(/^[a-z0-9._-]+$/, 'Dozwolone: litery, cyfry, kropka, myślnik')
  .refine((l) => l !== 'admin', 'ten login jest zarezerwowany');
const newPassword = z.string().min(10, 'min. 10 znaków').max(200);

export const userSchema = z.object({
  id: optId,
  login,
  name: required(80),
  role: z.enum(['owner', 'dispatcher', 'driver']),
  driverId: optId,
  active: z.boolean().default(true),
  password: z.union([z.literal(''), newPassword]).optional(),
  /** owner turns off a user's two-step login (lost phone) */
  resetTwoFactor: z.boolean().optional(),
});

export const settingsSchema = z.object({
  company: z.object({
    name: text(160).default(''),
    nip: text(20).default(''),
    address: text(200).default(''),
    bankAccount: text(60).default(''),
    email: z.union([z.literal(''), z.email().max(120)]).default(''),
    phone: text(30).default(''),
    invoicePlace: text(60).default(''),
  }),
  reminderEmails: z.array(z.email().max(120)).max(10).default([]),
});

const gpsPoint = z
  .object({
    vehicleId: z.string().max(64).optional(),
    registration: z.string().max(20).optional(),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    speedKmh: z.number().min(0).max(300).optional(),
    at: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((p) => p.vehicleId || p.registration, { message: 'Podaj vehicleId lub registration' });

export const gpsSchema = z.union([gpsPoint, z.array(gpsPoint).min(1).max(500)]);

const vehicleDeadlines = ['inspection', 'oc', 'ac', 'ocpd', 'tachograph'] as const;
const trailerDeadlines = ['inspection', 'oc', 'atp'] as const;
const driverDeadlines = ['medical', 'psychological', 'driver_card', 'code95'] as const;

const renewBase = {
  targetId: required(64),
  newExpiryDate: z.iso.date(),
  policyNumber: text(60).optional(),
  insurer: text(80).optional(),
  cost: money.optional(),
};

export const renewSchema = z.discriminatedUnion('targetType', [
  z.object({ targetType: z.literal('vehicle'), deadlineType: z.enum(vehicleDeadlines), ...renewBase }),
  z.object({ targetType: z.literal('trailer'), deadlineType: z.enum(trailerDeadlines), ...renewBase }),
  z.object({ targetType: z.literal('driver'), deadlineType: z.enum(driverDeadlines), ...renewBase }),
]);

const totpCode = z.string().trim().regex(/^\d{6}$/, 'kod ma 6 cyfr');

export const loginSchema = z.object({
  login: z.string().trim().toLowerCase().min(1).max(40).default('admin'),
  password: z.string().min(1).max(200),
  code: z.union([z.literal(''), totpCode]).optional(),
});

/** "My account": own password and two-step login. */
export const accountSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('password'), current: z.string().min(1, 'Pole wymagane').max(200), password: newPassword }),
  z.object({ action: z.literal('totp-setup') }),
  z.object({ action: z.literal('totp-enable'), current: z.string().min(1, 'Pole wymagane').max(200), secret: z.string().regex(/^[A-Z2-7]{32}$/), code: totpCode }),
  z.object({ action: z.literal('totp-disable'), current: z.string().min(1, 'Pole wymagane').max(200), code: totpCode }),
]);

const fieldLabels: Record<string, string> = {
  registration: 'Nr rejestracyjny', brand: 'Marka', model: 'Model', year: 'Rok', type: 'Typ', vin: 'VIN', mileage: 'Przebieg',
  status: 'Status', firstName: 'Imię', lastName: 'Nazwisko', phone: 'Telefon', email: 'E-mail', clientName: 'Klient',
  loadingPlace: 'Załadunek', unloadingPlace: 'Rozładunek', loadingDate: 'Data załadunku', unloadingDate: 'Data rozładunku',
  rate: 'Stawka', description: 'Opis', costNetto: 'Koszt', newExpiryDate: 'Nowa data', password: 'Hasło',
  name: 'Nazwa', nip: 'NIP', address: 'Adres', paymentDays: 'Termin płatności', amount: 'Kwota', liters: 'Litry',
  date: 'Data', items: 'Pozycje', buyer: 'Nabywca', dueDate: 'Termin płatności', issueDate: 'Data wystawienia',
  login: 'Login', role: 'Rola', code: 'Kod', current: 'Obecne hasło', company: 'Dane firmy', reminderEmails: 'Adresy e-mail', vehicleId: 'Pojazd',
};

/** Human-readable first validation error. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const key = String(issue.path[0] ?? '');
  return key ? `${fieldLabels[key] ?? key}: ${issue.message}` : issue.message;
}
