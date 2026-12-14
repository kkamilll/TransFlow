import { Button } from '../ui';

export function FormFooter({ formId, saving, onClose, label = 'Zapisz' }: { formId: string; saving: boolean; onClose: () => void; label?: string }) {
  return (
    <>
      <Button type="button" variant="secondary" onClick={onClose}>Anuluj</Button>
      <Button type="submit" form={formId} disabled={saving}>{saving ? 'Zapisywanie…' : label}</Button>
    </>
  );
}
