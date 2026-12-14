import type { DatabaseData, Invoice } from '@/types/fleet';
import { mutate } from '@/lib/server/db';
import { body, fail, idParam, newId, nowIso, route } from '@/lib/server/http';
import { invoicePaidSchema, invoiceSchema } from '@/lib/server/schemas';
import { invoiceTotals } from '@/lib/invoice-math';

const OWNER = { roles: ['owner' as const] };

/** FV/2026/12/001 — sequential within the month of issue. */
function nextNumber(db: DatabaseData, issueDate: string) {
  const prefix = `FV/${issueDate.slice(0, 4)}/${issueDate.slice(5, 7)}/`;
  const max = db.invoices
    .filter((i) => i.number.startsWith(prefix))
    .reduce((m, i) => Math.max(m, parseInt(i.number.slice(prefix.length), 10) || 0), 0);
  return prefix + String(max + 1).padStart(3, '0');
}

export const POST = route(async (req) => {
  const input = await body(req, invoiceSchema);
  return mutate((db) => {
    const c = db.settings.company;
    if (!c.name || !c.nip || !c.address) fail(400, 'Uzupełnij dane firmy (nazwa, NIP, adres) w Ustawieniach');
    const order = input.orderId ? db.orders.find((o) => o.id === input.orderId) : undefined;
    if (input.orderId && !order) fail(400, 'Zlecenie nie istnieje');
    if (order && db.invoices.some((i) => i.orderId === order.id)) fail(409, 'To zlecenie ma już fakturę');
    if (input.clientId && !db.clients.some((x) => x.id === input.clientId)) fail(400, 'Klient nie istnieje');

    const invoice: Invoice = {
      ...input,
      ...invoiceTotals(input.items),
      id: newId('inv'),
      number: nextNumber(db, input.issueDate),
      seller: { name: c.name, nip: c.nip, address: c.address, bankAccount: c.bankAccount },
      createdAt: nowIso(),
    };
    db.invoices.unshift(invoice);
    if (order && order.status === 'delivered') {
      order.status = 'settled';
      order.updatedAt = nowIso();
    }
    return invoice;
  });
}, OWNER);

/** Mark as paid / unpaid. */
export const PUT = route(async (req) => {
  const { id, paidAt } = await body(req, invoicePaidSchema);
  return mutate((db) => {
    const inv = db.invoices.find((i) => i.id === id);
    if (!inv) fail(404, 'Faktura nie istnieje');
    inv!.paidAt = paidAt || undefined;
    return inv;
  });
}, OWNER);

export const DELETE = route(async (req) => {
  const id = idParam(req);
  await mutate((db) => {
    const inv = db.invoices.find((i) => i.id === id);
    db.invoices = db.invoices.filter((i) => i.id !== id);
    // the order goes back to "delivered" so it can be invoiced again
    const order = inv?.orderId ? db.orders.find((o) => o.id === inv.orderId) : undefined;
    if (order && order.status === 'settled') {
      order.status = 'delivered';
      order.updatedAt = nowIso();
    }
  });
}, OWNER);
