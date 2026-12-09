import React, { useState } from 'react';
import Button from '../common/Button';
import { customerService } from '../../services/customerService';
import {
  STANDARD_MEASUREMENT_FIELDS,
  customerToFormState,
  validateCustomerForm,
  buildCustomerPayload,
} from '../../utils/customerHelpers';
import { Plus, Trash2, X } from 'lucide-react';

export default function CustomerFormModal({ initialCustomer, onClose, onSaved }) {
  const [form, setForm] = useState(() => customerToFormState(initialCustomer));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSetStandardMeasurement = (key, val) => {
    setForm((prev) => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        standard: {
          ...prev.measurements.standard,
          [key]: val === '' ? null : Number(val),
        },
      },
    }));
  };

  const handleAddCustomMeasurement = () => {
    setForm((prev) => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        custom: [
          ...(prev.measurements?.custom || []),
          { label: '', value: '', unit: prev.measurements?.unit || 'inches' },
        ],
      },
    }));
  };

  const handleUpdateCustomMeasurement = (index, field, val) => {
    setForm((prev) => {
      const custom = [...(prev.measurements?.custom || [])];
      custom[index] = {
        ...custom[index],
        [field]: field === 'value' ? (val === '' ? '' : val) : val,
      };
      return {
        ...prev,
        measurements: {
          ...prev.measurements,
          custom,
        },
      };
    });
  };

  const handleRemoveCustomMeasurement = (index) => {
    setForm((prev) => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        custom: (prev.measurements?.custom || []).filter((_, i) => i !== index),
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateCustomerForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = buildCustomerPayload(form);
      const res = form._id
        ? await customerService.update(form._id, payload)
        : await customerService.create(payload);

      await onSaved?.(res.data);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save customer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 overflow-y-auto p-4 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl my-8 bg-white rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl border border-atelier-taupe/40"
      >
        <div className="flex justify-between items-center border-b border-atelier-taupe/30 pb-4">
          <h2 id="customer-modal-title" className="font-serif text-2xl text-atelier-espresso font-medium">
            {form._id ? 'Edit Customer Profile' : 'New Customer Profile'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer form"
            className="p-1.5 rounded-lg text-atelier-espresso-muted hover:bg-atelier-sand transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-sm text-atelier-rose">
            {error}
          </div>
        )}

        {/* Contact Details */}
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-sm font-medium text-atelier-espresso">
            Full Name *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Adeline Dupont"
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            />
          </label>

          <label className="block text-sm font-medium text-atelier-espresso">
            Phone Number *
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. +1 (555) 234-5678"
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            />
          </label>

          <label className="block text-sm font-medium text-atelier-espresso">
            Email Address
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="e.g. adeline@example.com"
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            />
          </label>

          <label className="block text-sm font-medium text-atelier-espresso">
            Default Measurement Unit
            <select
              value={form.measurements?.unit || 'inches'}
              onChange={(e) =>
                setForm({
                  ...form,
                  measurements: {
                    ...form.measurements,
                    unit: e.target.value,
                  },
                })
              }
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            >
              <option value="inches">Inches (in)</option>
              <option value="cm">Centimetres (cm)</option>
            </select>
          </label>
        </div>

        {/* Standard Measurements */}
        <div className="pt-2 border-t border-atelier-taupe/30">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-serif text-lg text-atelier-espresso font-medium">
              Standard Body Measurements (Optional)
            </h3>
            <span className="text-xs text-atelier-espresso-muted">
              Unit: {form.measurements?.unit || 'inches'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STANDARD_MEASUREMENT_FIELDS.map(([key, label]) => (
              <label key={key} className="block text-xs text-atelier-espresso">
                {label}
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="—"
                  value={form.measurements?.standard?.[key] ?? ''}
                  onChange={(e) => handleSetStandardMeasurement(key, e.target.value)}
                  className="w-full border border-atelier-taupe/40 rounded-lg p-2 mt-1 text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Custom Measurements */}
        <div className="pt-2 border-t border-atelier-taupe/30">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-3">
            <div>
              <h3 className="font-serif text-lg text-atelier-espresso font-medium">
                Custom Atelier Measurements
              </h3>
              <p className="text-xs text-atelier-espresso-muted">
                Record unique measurements (e.g. Nape to Waist, Cross Back, Bicep) with independent units.
              </p>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={Plus}
              onClick={handleAddCustomMeasurement}
            >
              Add Custom
            </Button>
          </div>

          {form.measurements?.custom?.length > 0 ? (
            <div className="space-y-2.5">
              {form.measurements.custom.map((c, idx) => (
                <div
                  key={c._id || idx}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-atelier-ivory border border-atelier-taupe/30"
                >
                  <div className="col-span-5 sm:col-span-6">
                    <input
                      placeholder="Measurement label (e.g. Bicep)"
                      aria-label={`Custom measurement ${idx + 1} label`}
                      value={c.label}
                      onChange={(e) =>
                        handleUpdateCustomMeasurement(idx, 'label', e.target.value)
                      }
                      className="w-full p-2 border border-atelier-taupe/40 rounded-lg text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                    />
                  </div>

                  <div className="col-span-4 sm:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Value"
                      aria-label={`Custom measurement ${idx + 1} value`}
                      value={c.value}
                      onChange={(e) =>
                        handleUpdateCustomMeasurement(idx, 'value', e.target.value)
                      }
                      className="w-full p-2 border border-atelier-taupe/40 rounded-lg text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-2">
                    <select
                      aria-label={`Custom measurement ${idx + 1} unit`}
                      value={c.unit || form.measurements?.unit || 'inches'}
                      onChange={(e) =>
                        handleUpdateCustomMeasurement(idx, 'unit', e.target.value)
                      }
                      className="w-full p-2 border border-atelier-taupe/40 rounded-lg text-xs bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                    >
                      <option value="inches">in</option>
                      <option value="cm">cm</option>
                    </select>
                  </div>

                  <div className="col-span-1 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomMeasurement(idx)}
                      className="p-1 text-atelier-espresso-muted hover:text-red-700 transition-colors"
                      title="Remove custom measurement"
                      aria-label="Remove custom measurement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-atelier-espresso-muted italic py-1">
              No custom measurements added. Click &ldquo;+ Add Custom&rdquo; to record specific tailoring measurements.
            </p>
          )}
        </div>

        {/* Studio Notes */}
        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-atelier-taupe/30">
          <label className="block text-sm font-medium text-atelier-espresso">
            Customer Notes
            <textarea
              rows="2"
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Preferences, fitting availability, styling notes..."
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-atelier-espresso">
            Measurement Notes
            <textarea
              rows="2"
              value={form.measurements?.notes || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  measurements: {
                    ...form.measurements,
                    notes: e.target.value,
                  },
                })
              }
              placeholder="Posture, asymmetry notes, ease adjustments..."
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
            />
          </label>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-atelier-taupe/30">
          <Button
            variant="secondary"
            type="button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : form._id ? 'Update Customer' : 'Save Customer'}
          </Button>
        </div>
      </form>
    </div>
  );
}
