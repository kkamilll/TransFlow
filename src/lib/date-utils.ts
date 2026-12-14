import { DeadlineItem, DeadlineStatus, Driver, Trailer, Vehicle } from '@/types/fleet';

export function calculateDaysRemaining(dateString?: string): number {
  if (!dateString) return 9999;
  const targetDate = new Date(dateString);
  if (isNaN(targetDate.getTime())) return 9999;
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  targetDate.setHours(0, 0, 0, 0);
  
  const diffTime = targetDate.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getDeadlineStatus(days: number): DeadlineStatus {
  if (days < 0) return 'expired';
  if (days <= 14) return 'critical';
  if (days <= 30) return 'warning';
  return 'valid';
}

export function formatDate(dateString?: string): string {
  if (!dateString) return '-';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export function formatCurrency(amount?: number, currency = 'PLN'): string {
  if (amount === undefined || amount === null) return '0 PLN';
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function extractAllDeadlines(
  vehicles: Vehicle[],
  trailers: Trailer[],
  drivers: Driver[]
): DeadlineItem[] {
  const items: DeadlineItem[] = [];

  // Pojazdy
  for (const v of vehicles) {
    
    // Badanie techniczne
    if (v.inspectionExpiry) {
      const days = calculateDaysRemaining(v.inspectionExpiry);
      items.push({
        id: `${v.id}-inspection`,
        targetType: 'vehicle',
        targetId: v.id,
        targetName: v.registration,
        subTitle: `${v.brand} ${v.model}`,
        deadlineType: 'inspection',
        title: 'Przegląd techniczny',
        expiryDate: v.inspectionExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    // Ubezpieczenie OC
    if (v.ocExpiry) {
      const days = calculateDaysRemaining(v.ocExpiry);
      items.push({
        id: `${v.id}-oc`,
        targetType: 'vehicle',
        targetId: v.id,
        targetName: v.registration,
        subTitle: `${v.brand} ${v.model} - ${v.ocInsurer || 'Polisa OC'}`,
        deadlineType: 'oc',
        title: 'Polisa OC',
        expiryDate: v.ocExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    // Ubezpieczenie AC
    if (v.acExpiry) {
      const days = calculateDaysRemaining(v.acExpiry);
      items.push({
        id: `${v.id}-ac`,
        targetType: 'vehicle',
        targetId: v.id,
        targetName: v.registration,
        subTitle: `${v.brand} ${v.model} - Autocasco`,
        deadlineType: 'ac',
        title: 'Polisa AC',
        expiryDate: v.acExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    // Tachograf
    if (v.tachographCalibrationExpiry) {
      const days = calculateDaysRemaining(v.tachographCalibrationExpiry);
      items.push({
        id: `${v.id}-tacho`,
        targetType: 'vehicle',
        targetId: v.id,
        targetName: v.registration,
        subTitle: `${v.brand} ${v.model}`,
        deadlineType: 'tachograph',
        title: 'Legalizacja tachografu',
        expiryDate: v.tachographCalibrationExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    // OCPD
    if (v.ocpdExpiry) {
      const days = calculateDaysRemaining(v.ocpdExpiry);
      items.push({
        id: `${v.id}-ocpd`,
        targetType: 'vehicle',
        targetId: v.id,
        targetName: v.registration,
        subTitle: `${v.brand} ${v.model}`,
        deadlineType: 'ocpd',
        title: 'Polisa OCPD',
        expiryDate: v.ocpdExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }
  }

  // Naczepy
  for (const t of trailers) {
    if (t.inspectionExpiry) {
      const days = calculateDaysRemaining(t.inspectionExpiry);
      items.push({
        id: `${t.id}-inspection`,
        targetType: 'trailer',
        targetId: t.id,
        targetName: t.registration,
        subTitle: `Naczepa ${t.brand}`,
        deadlineType: 'inspection',
        title: 'Przegląd techniczny',
        expiryDate: t.inspectionExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    if (t.ocExpiry) {
      const days = calculateDaysRemaining(t.ocExpiry);
      items.push({
        id: `${t.id}-oc`,
        targetType: 'trailer',
        targetId: t.id,
        targetName: t.registration,
        subTitle: `Naczepa ${t.brand} - ${t.ocInsurer || 'OC'}`,
        deadlineType: 'oc',
        title: 'Polisa OC',
        expiryDate: t.ocExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    if (t.atpExpiry) {
      const days = calculateDaysRemaining(t.atpExpiry);
      items.push({
        id: `${t.id}-atp`,
        targetType: 'trailer',
        targetId: t.id,
        targetName: t.registration,
        subTitle: `Certyfikat ATP chłodni`,
        deadlineType: 'atp',
        title: 'Certyfikat ATP',
        expiryDate: t.atpExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }
  }

  // Kierowcy
  for (const d of drivers) {
    const dName = `${d.firstName} ${d.lastName}`;

    if (d.medicalCheckupExpiry) {
      const days = calculateDaysRemaining(d.medicalCheckupExpiry);
      items.push({
        id: `${d.id}-medical`,
        targetType: 'driver',
        targetId: d.id,
        targetName: dName,
        subTitle: `Kierowca - tel. ${d.phone}`,
        deadlineType: 'medical',
        title: 'Badania lekarskie',
        expiryDate: d.medicalCheckupExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    if (d.psychologicalCheckupExpiry) {
      const days = calculateDaysRemaining(d.psychologicalCheckupExpiry);
      items.push({
        id: `${d.id}-psych`,
        targetType: 'driver',
        targetId: d.id,
        targetName: dName,
        subTitle: `Kierowca`,
        deadlineType: 'psychological',
        title: 'Psychotesty',
        expiryDate: d.psychologicalCheckupExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    if (d.driverCardExpiry) {
      const days = calculateDaysRemaining(d.driverCardExpiry);
      items.push({
        id: `${d.id}-card`,
        targetType: 'driver',
        targetId: d.id,
        targetName: dName,
        subTitle: `Karta tachografu`,
        deadlineType: 'driver_card',
        title: 'Karta kierowcy',
        expiryDate: d.driverCardExpiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }

    if (d.code95Expiry) {
      const days = calculateDaysRemaining(d.code95Expiry);
      items.push({
        id: `${d.id}-code95`,
        targetType: 'driver',
        targetId: d.id,
        targetName: dName,
        subTitle: `Kwalifikacja zawodowa`,
        deadlineType: 'code95',
        title: 'Kod 95',
        expiryDate: d.code95Expiry,
        daysRemaining: days,
        status: getDeadlineStatus(days),
      });
    }
  }

  // Sort by days remaining (most urgent first)
  return items.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

