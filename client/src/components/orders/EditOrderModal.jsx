import React, { useEffect, useState } from 'react';
import Button from '../common/Button';
import {
  GARMENT_CATEGORIES,
  cleanDesignReferenceUrls,
  cleanMeasurementSnapshot,
  createSpecificationChangeEntry,
  getEffectiveOrderDate,
  isValidReferenceUrl,
  toDateInputValue,
} from '../../utils/orderHelpers';
import { STANDARD_MEASUREMENT_FIELDS } from '../../utils/customerHelpers';
import {
  Calendar,
  FileText,
  Link as LinkIcon,
  Ruler,
  Scissors,
  Trash2,
  User,
  X,
} from 'lucide-react';

function buildInitialState(order) {
  const defaultUnit = order?.measurementSnapshot?.unit || 'inches';
  return {
    recipient: {
      name: order?.recipient?.name || '',
      phone: order?.recipient?.phone || '',
      notes: order?.recipient?.notes || '',
    },
    garment: {
      title: order?.garment?.title || '',
      category: order?.garment?.category || 'Dress',
      description: order?.garment?.description || '',
      fabricDetails: order?.garment?.fabricDetails || '',
    },
    production: {
      orderDate: toDateInputValue(getEffectiveOrderDate(order)),
      fittingDate: toDateInputValue(order?.production?.fittingDate),
      deadline: toDateInputValue(order?.production?.deadline),
    },
    snapshot: {
      unit: defaultUnit,
      standard: { ...(order?.measurementSnapshot?.standard || {}) },
      custom: Array.isArray(order?.measurementSnapshot?.custom)
        ? order.measurementSnapshot.custom.map((c) => ({
            _id: c._id,
            label: c.label || '',
            value: c.value ?? '',
            unit: c.unit || defaultUnit,
          }))
        : [],
      notes: order?.measurementSnapshot?.notes || '',
    },
    designReferences: {
      urls: Array.isArray(order?.designReferences?.urls)
        ? order.designReferences.urls.map((u) => ({
            _id: u._id,
            label: u.label || '',
            url: u.url || '',
          }))
        : [],
      notes: order?.designReferences?.notes || '',
    },
  };
}

export default function EditOrderModal({ order, isOpen, onClose, onSave }) {
  const [recipient, setRecipient] = useState(() => buildInitialState(order).recipient);
  const [garment, setGarment] = useState(() => buildInitialState(order).garment);
  const [production, setProduction] = useState(() => buildInitialState(order).production);
  const [snapshot, setSnapshot] = useState(() => buildInitialState(order).snapshot);
  const [designReferences, setDesignReferences] = useState(
    () => buildInitialState(order).designReferences
  );
  const [newSpecificationChange, setNewSpecificationChange] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && order) {
      const initial = buildInitialState(order);
      setRecipient(initial.recipient);
      setGarment(initial.garment);
      setProduction(initial.production);
      setSnapshot(initial.snapshot);
      setDesignReferences(initial.designReferences);
      setNewSpecificationChange('');
      setError('');
    }
  }, [order, isOpen]);

  if (!isOpen || !order) return null;

  const isLinkedCustomer = Boolean(order.customer);

  const handleSetStandardMeasurement = (key, val) => {
    setSnapshot((prev) => ({
      ...prev,
      standard: {
        ...prev.standard,
        [key]: val === '' ? null : Number(val),
      },
    }));
  };

  const handleAddCustomMeasurement = () => {
    setSnapshot((prev) => ({
      ...prev,
      custom: [
        ...(prev.custom || []),
        { label: '', value: '', unit: prev.unit || 'inches' },
      ],
    }));
  };

  const handleUpdateCustomMeasurement = (index, field, val) => {
    setSnapshot((prev) => {
      const custom = [...(prev.custom || [])];
      custom[index] = {
        ...custom[index],
        [field]: field === 'value' ? (val === '' ? '' : val) : val,
      };
      return { ...prev, custom };
    });
  };

  const handleRemoveCustomMeasurement = (index) => {
    setSnapshot((prev) => ({
      ...prev,
      custom: (prev.custom || []).filter((_, i) => i !== index),
    }));
  };

  const handleAddReferenceUrl = () => {
    setDesignReferences((prev) => ({
      ...prev,
      urls: [...(prev.urls || []), { label: '', url: '' }],
    }));
  };

  const handleUpdateReferenceUrl = (index, field, val) => {
    setDesignReferences((prev) => {
      const urls = [...(prev.urls || [])];
      urls[index] = { ...urls[index], [field]: val };
      return { ...prev, urls };
    });
  };

  const handleRemoveReferenceUrl = (index) => {
    setDesignReferences((prev) => ({
      ...prev,
      urls: (prev.urls || []).filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!garment.title.trim()) {
      setError('Garment name is required.');
      return;
    }

    if (!isLinkedCustomer && !recipient.name.trim()) {
      setError('Recipient name is required when no customer profile is linked.');
      return;
    }

    const cleanedRefs = cleanDesignReferenceUrls(designReferences.urls);
    const invalidRef = cleanedRefs.find((r) => !isValidReferenceUrl(r.url));
    if (invalidRef) {
      setError('Design reference links must start with http:// or https://.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = {
        ...(!isLinkedCustomer
          ? {
              recipient: {
                name: recipient.name.trim(),
                phone: recipient.phone.trim(),
                notes: recipient.notes.trim(),
              },
            }
          : {}),
        garment: {
          title: garment.title.trim(),
          category: garment.category,
          description: garment.description?.trim() || '',
          fabricDetails: garment.fabricDetails?.trim() || '',
        },
        production: {
          ...(production.orderDate ? { orderDate: production.orderDate } : {}),
          deadline: production.deadline || null,
          fittingDate: production.fittingDate || null,
        },
        designReferences: {
          urls: cleanedRefs,
          notes: designReferences.notes?.trim() || '',
        },
        measurementSnapshot: cleanMeasurementSnapshot(snapshot),
      };

      const specEntry = createSpecificationChangeEntry(newSpecificationChange);
      if (specEntry) {
        payload.specificationHistory = specEntry;
      }

      await onSave(payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to update garment order');
    } finally {
      setSaving(false);
    }
  };

  const recipientDisplay = order.customer?.name || order.recipient?.name || 'Recipient';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 overflow-y-auto p-4 flex justify-center items-start"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-order-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl my-8 bg-white rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl border border-atelier-taupe/40"
      >
        {/* Header */}
        <div className="flex justify-between items-center border-b border-atelier-taupe/30 pb-4">
          <div>
            <div className="text-xs font-mono font-medium text-atelier-espresso-muted">
              {order.orderNumber} &bull; {recipientDisplay}
            </div>
            <h2
              id="edit-order-modal-title"
              className="font-serif text-2xl text-atelier-espresso font-medium mt-0.5"
            >
              Edit Garment Order
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit order modal"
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

        {/* Non-Profile Recipient Details (when not linked to a Customer profile) */}
        {!isLinkedCustomer && (
          <div className="space-y-4 pb-4 border-b border-atelier-taupe/30">
            <div className="flex items-center gap-2 text-atelier-espresso font-medium">
              <User className="w-4 h-4 text-atelier-burgundy" />
              <h3 className="font-serif text-lg">Garment Recipient</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-sm font-medium text-atelier-espresso">
                Recipient Name *
                <input
                  required
                  value={recipient.name}
                  onChange={(e) => setRecipient({ ...recipient, name: e.target.value })}
                  className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
              <label className="block text-sm font-medium text-atelier-espresso">
                Recipient Phone
                <input
                  value={recipient.phone}
                  onChange={(e) => setRecipient({ ...recipient, phone: e.target.value })}
                  placeholder="Optional"
                  className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
            </div>
            <label className="block text-sm font-medium text-atelier-espresso">
              Recipient Notes
              <input
                value={recipient.notes}
                onChange={(e) => setRecipient({ ...recipient, notes: e.target.value })}
                placeholder="Role or fitting note (e.g. Bridesmaid)"
                className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
              />
            </label>
          </div>
        )}

        {/* Garment Specifications */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <Scissors className="w-4 h-4 text-atelier-burgundy" />
            <h3 className="font-serif text-lg">Garment Specifications</h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-sm font-medium text-atelier-espresso">
              Garment Name *
              <input
                required
                value={garment.title}
                onChange={(e) => setGarment({ ...garment, title: e.target.value })}
                className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
            </label>

            <label className="block text-sm font-medium text-atelier-espresso">
              Garment Type
              <select
                value={garment.category}
                onChange={(e) => setGarment({ ...garment, category: e.target.value })}
                className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              >
                {GARMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-sm font-medium text-atelier-espresso">
            Specifications &amp; Design Notes
            <textarea
              rows="3"
              value={garment.description}
              onChange={(e) => setGarment({ ...garment, description: e.target.value })}
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
              placeholder="Silhouette, neckline, sleeves, lining details..."
            />
          </label>

          <label className="block text-sm font-medium text-atelier-espresso">
            Fabric Details
            <textarea
              rows="2"
              value={garment.fabricDetails}
              onChange={(e) => setGarment({ ...garment, fabricDetails: e.target.value })}
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
              placeholder="Fabric composition, weight, lining, colorway..."
            />
          </label>
        </div>

        {/* Dates */}
        <div className="pt-4 border-t border-atelier-taupe/30 space-y-4">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <Calendar className="w-4 h-4 text-atelier-burgundy" />
            <h3 className="font-serif text-lg">Order Dates</h3>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block text-sm font-medium text-atelier-espresso">
              Order Date
              <input
                type="date"
                value={production.orderDate}
                onChange={(e) => setProduction({ ...production, orderDate: e.target.value })}
                className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
            </label>

            <label className="block text-sm font-medium text-atelier-espresso">
              Fitting Date
              <input
                type="date"
                value={production.fittingDate}
                onChange={(e) => setProduction({ ...production, fittingDate: e.target.value })}
                className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
            </label>

            <label className="block text-sm font-medium text-atelier-espresso">
              Expected Delivery Date
              <input
                type="date"
                value={production.deadline}
                onChange={(e) => setProduction({ ...production, deadline: e.target.value })}
                className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
            </label>
          </div>
        </div>

        {/* Order Measurement Snapshot */}
        <div className="pt-4 border-t border-atelier-taupe/30 space-y-4">
          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-2 text-atelier-espresso font-medium">
              <Ruler className="w-4 h-4 text-atelier-burgundy" />
              <h3 className="font-serif text-lg">Order Measurement Snapshot</h3>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-atelier-espresso-muted">Unit:</span>
              <select
                value={snapshot.unit || 'inches'}
                onChange={(e) => setSnapshot({ ...snapshot, unit: e.target.value })}
                className="border border-atelier-taupe/40 rounded-lg px-2 py-1 text-xs bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              >
                <option value="inches">Inches (in)</option>
                <option value="cm">Centimetres (cm)</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-atelier-espresso-muted">
            These measurements belong only to this garment order. Updating them will not change any customer profile.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {STANDARD_MEASUREMENT_FIELDS.map(([key, label]) => (
              <label key={key} className="block text-xs text-atelier-espresso">
                {label}
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="—"
                  value={snapshot.standard?.[key] ?? ''}
                  onChange={(e) => handleSetStandardMeasurement(key, e.target.value)}
                  className="w-full border border-atelier-taupe/40 rounded-lg p-2 mt-1 text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
            ))}
          </div>

          {/* Custom Measurements */}
          <div className="pt-2">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-atelier-espresso-muted">
                Custom Measurements for this Garment
              </span>
              <button
                type="button"
                onClick={handleAddCustomMeasurement}
                className="text-xs text-atelier-burgundy underline hover:text-atelier-burgundy-dark font-medium"
              >
                + Add Custom
              </button>
            </div>

            {snapshot.custom?.length > 0 ? (
              <div className="space-y-2">
                {snapshot.custom.map((c, idx) => (
                  <div
                    key={c._id || idx}
                    className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-atelier-ivory border border-atelier-taupe/30"
                  >
                    <div className="col-span-5 sm:col-span-6">
                      <input
                        placeholder="Label (e.g. Wrist, Bicep)"
                        value={c.label}
                        onChange={(e) => handleUpdateCustomMeasurement(idx, 'label', e.target.value)}
                        className="w-full p-2 border border-atelier-taupe/40 rounded-lg text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Value"
                        value={c.value}
                        onChange={(e) => handleUpdateCustomMeasurement(idx, 'value', e.target.value)}
                        className="w-full p-2 border border-atelier-taupe/40 rounded-lg text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-2">
                      <select
                        value={c.unit || snapshot.unit || 'inches'}
                        onChange={(e) => handleUpdateCustomMeasurement(idx, 'unit', e.target.value)}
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
                        aria-label="Remove custom measurement"
                        className="p-1 text-atelier-espresso-muted hover:text-red-700 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-atelier-espresso-muted italic">
                No custom measurements recorded for this garment snapshot.
              </p>
            )}
          </div>

          <label className="block text-sm font-medium text-atelier-espresso pt-2">
            Snapshot Notes
            <textarea
              rows="2"
              value={snapshot.notes || ''}
              onChange={(e) => setSnapshot({ ...snapshot, notes: e.target.value })}
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
              placeholder="Notes on ease, seam allowances, or fitting adjustments..."
            />
          </label>
        </div>

        {/* Design References */}
        <div className="pt-4 border-t border-atelier-taupe/30 space-y-4">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <LinkIcon className="w-4 h-4 text-atelier-burgundy" />
            <h3 className="font-serif text-lg">Design References</h3>
          </div>

          {designReferences.urls?.map((r, idx) => (
            <div key={r._id || idx} className="grid sm:grid-cols-12 gap-2 items-center">
              <input
                value={r.label}
                onChange={(e) => handleUpdateReferenceUrl(idx, 'label', e.target.value)}
                placeholder="Label (e.g. Neckline reference)"
                className="sm:col-span-5 p-2.5 border border-atelier-taupe/40 rounded-lg text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
              <input
                type="url"
                value={r.url}
                onChange={(e) => handleUpdateReferenceUrl(idx, 'url', e.target.value)}
                placeholder="URL (https://...)"
                className="sm:col-span-6 p-2.5 border border-atelier-taupe/40 rounded-lg text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
              <div className="sm:col-span-1 text-center">
                <button
                  type="button"
                  onClick={() => handleRemoveReferenceUrl(idx)}
                  aria-label="Remove design reference"
                  className="p-1 text-atelier-espresso-muted hover:text-red-700 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddReferenceUrl}
            className="text-xs text-atelier-burgundy underline hover:text-atelier-burgundy-dark font-medium"
          >
            + Add reference URL
          </button>

          <label className="block text-sm font-medium text-atelier-espresso">
            Design Notes
            <textarea
              rows="2"
              value={designReferences.notes || ''}
              onChange={(e) =>
                setDesignReferences({ ...designReferences, notes: e.target.value })
              }
              className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
              placeholder="Trims, buttons, thread colors..."
            />
          </label>
        </div>

        {/* Optional Specification Change Entry (Append-only) */}
        <div className="pt-4 border-t border-atelier-taupe/30 space-y-2">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <FileText className="w-4 h-4 text-atelier-burgundy" />
            <h3 className="font-serif text-lg">Log a Specification Change (Optional)</h3>
          </div>
          <p className="text-xs text-atelier-espresso-muted">
            Leave this blank for routine edits. Fill this in only if the garment design or specifications changed, to add a new dated note to the history.
          </p>
          <textarea
            rows="2"
            value={newSpecificationChange}
            onChange={(e) => setNewSpecificationChange(e.target.value)}
            placeholder="e.g. Client requested higher neckline and 2 cm longer sleeve..."
            className="w-full border border-atelier-taupe/40 rounded-lg p-2.5 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-sm"
          />
        </div>

        {/* Modal Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-atelier-taupe/30">
          <Button variant="secondary" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving Changes...' : 'Save Order Changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}
