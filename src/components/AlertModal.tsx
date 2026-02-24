import { useState } from 'react';
import { AlertConfig, AlertFrequency } from '../types';

interface AlertModalProps {
  open: boolean;
  onClose: () => void;
  pineVariables: string[];
  onSaved: () => void;
}

const frequencies: AlertFrequency[] = ['Only Once', 'Once Per Bar', 'Once Per Bar Close'];

export function AlertModal({ open, onClose, pineVariables, onSaved }: AlertModalProps) {
  const [form, setForm] = useState<AlertConfig>({
    condition: pineVariables[0] ?? 'Long Signal',
    frequency: 'Once Per Bar Close',
    webhookEnabled: false,
    webhookUrl: '',
    message: '{"signal":"long"}'
  });

  if (!open) return null;

  const save = async () => {
    await fetch('http://localhost:8787/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    });
    onSaved();
    onClose();
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal">
        <h3>Create Alert</h3>
        <label>
          Condition
          <select
            value={form.condition}
            onChange={(e) => setForm({ ...form, condition: e.target.value })}
          >
            {pineVariables.map((variable) => (
              <option key={variable}>{variable}</option>
            ))}
          </select>
        </label>

        <label>
          Frequency
          <select
            value={form.frequency}
            onChange={(e) => setForm({ ...form, frequency: e.target.value as AlertFrequency })}
          >
            {frequencies.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={form.webhookEnabled}
            onChange={(e) => setForm({ ...form, webhookEnabled: e.target.checked })}
          />
          Webhook
        </label>

        {form.webhookEnabled && (
          <>
            <label>
              Webhook URL
              <input
                type="url"
                value={form.webhookUrl}
                onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })}
              />
            </label>
            <label>
              Message (JSON)
              <textarea
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </label>
          </>
        )}

        <div className="actions">
          <button onClick={onClose}>Cancel</button>
          <button className="primary" onClick={save}>Save Alert</button>
        </div>
      </div>
    </div>
  );
}
