import React from 'react';
import Card from '../common/Card';
import { PRODUCTION_STATUSES } from '../../utils/formatters';
import { STANDARD_MEASUREMENT_FIELDS } from '../../utils/customerHelpers';
import { GARMENT_CATEGORIES } from '../../utils/orderHelpers';
import { Plus, Ruler, Trash2, User } from 'lucide-react';

export default function GarmentFormSection({
  item,
  index,
  showRecipientSelector,
  showRemove,
  customers,
  primaryCustomer,
  onChange,
  onRemove,
}) {
  const effectiveCustomerId =
    item.recipientMode === 'primary'
      ? primaryCustomer?._id || ''
      : item.recipientMode === 'customer'
      ? item.customerId
      : '';

  const linkedCustomer = customers.find((c) => c._id === effectiveCustomerId) || null;

  const updateItem = (patch) => onChange(index, { ...item, ...patch });

  const updateGarment = (patch) =>
    updateItem({ garment: { ...item.garment, ...patch } });

  const updateRecipient = (patch) =>
    updateItem({ recipient: { ...item.recipient, ...patch } });

  const updateSnapshot = (patch) =>
    updateItem({ measurementSnapshot: { ...item.measurementSnapshot, ...patch } });

  const handleSetStandardMeasurement = (key, val) => {
    updateSnapshot({
      standard: {
        ...(item.measurementSnapshot?.standard || {}),
        [key]: val === '' ? null : Number(val),
      },
    });
  };

  const handleAddCustomMeasurement = () => {
    updateSnapshot({
      custom: [
        ...(item.measurementSnapshot?.custom || []),
        { label: '', value: '', unit: item.measurementSnapshot?.unit || 'inches' },
      ],
    });
  };

  const handleUpdateCustomMeasurement = (cIdx, field, val) => {
    const custom = [...(item.measurementSnapshot?.custom || [])];
    custom[cIdx] = { ...custom[cIdx], [field]: val };
    updateSnapshot({ custom });
  };

  const handleRemoveCustomMeasurement = (cIdx) => {
    updateSnapshot({
      custom: (item.measurementSnapshot?.custom || []).filter((_, i) => i !== cIdx),
    });
  };

  const linkedStandardCount = linkedCustomer
    ? Object.values(linkedCustomer.measurements?.standard || {}).filter(
        (v) => v != null && v !== ''
      ).length
    : 0;
  const linkedCustomList = Array.isArray(linkedCustomer?.measurements?.custom)
    ? linkedCustomer.measurements.custom
    : [];

  return (
    <Card className="space-y-6">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200/60">
        <h2 className="font-serif text-xl sm:text-2xl text-atelier-espresso font-medium">
          {showRecipientSelector ? `Garment ${index + 1}` : 'Garment Details'}
        </h2>
        {showRemove && (
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-atelier-rose hover:underline"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Garment</span>
          </button>
        )}
      </div>

      {/* Per-Garment Recipient Selection (for multi-garment requests / adding to existing request) */}
      {showRecipientSelector && (
        <div className="space-y-3 p-4 rounded-xl bg-atelier-ivory/80 border border-stone-200/70">
          <div className="flex items-center gap-2 text-sm font-medium text-atelier-espresso">
            <User className="w-4 h-4 text-atelier-burgundy" />
            <span>Who is this garment for?</span>
          </div>

          <div className="grid sm:grid-cols-3 gap-2">
            {[
              {
                key: 'primary',
                label: primaryCustomer
                  ? `Primary (${primaryCustomer.name})`
                  : 'Primary customer',
              },
              { key: 'customer', label: 'Another saved customer' },
              { key: 'recipient', label: 'Enter name (no profile)' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  updateItem({
                    recipientMode: opt.key,
                    customerId: opt.key === 'customer' ? item.customerId : '',
                  })
                }
                className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${
                  item.recipientMode === opt.key
                    ? 'bg-atelier-burgundy text-atelier-ivory border-atelier-burgundy'
                    : 'bg-white text-atelier-espresso border-stone-200/80 hover:bg-atelier-sand/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {item.recipientMode === 'customer' && (
            <label className="block text-sm font-medium text-atelier-espresso pt-1">
              Select Recipient Customer *
              <select
                required
                value={item.customerId}
                onChange={(e) => updateItem({ customerId: e.target.value })}
                className="w-full p-2.5 rounded-lg border border-atelier-taupe/40 mt-1 bg-white text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              >
                <option value="">Choose a customer profile</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} &bull; {c.phone}
                  </option>
                ))}
              </select>
            </label>
          )}

          {item.recipientMode === 'recipient' && (
            <div className="grid sm:grid-cols-3 gap-3 pt-1">
              <label className="block text-xs font-medium text-atelier-espresso">
                Recipient Name *
                <input
                  required
                  value={item.recipient.name}
                  onChange={(e) => updateRecipient({ name: e.target.value })}
                  placeholder="e.g. Claire Martin"
                  className="w-full p-2.5 border border-atelier-taupe/40 rounded-lg mt-1 text-sm bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
              <label className="block text-xs font-medium text-atelier-espresso">
                Phone (Optional)
                <input
                  value={item.recipient.phone}
                  onChange={(e) => updateRecipient({ phone: e.target.value })}
                  placeholder="Optional phone"
                  className="w-full p-2.5 border border-atelier-taupe/40 rounded-lg mt-1 text-sm bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
              <label className="block text-xs font-medium text-atelier-espresso">
                Note (Optional)
                <input
                  value={item.recipient.notes}
                  onChange={(e) => updateRecipient({ notes: e.target.value })}
                  placeholder="e.g. Bridesmaid"
                  className="w-full p-2.5 border border-atelier-taupe/40 rounded-lg mt-1 text-sm bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Measurement Snapshot Preview (Linked Customer) OR Direct Measurements (Non-profile Recipient) */}
      {item.recipientMode !== 'recipient' && linkedCustomer && (
        <div className="p-4 rounded-xl bg-atelier-sand/45 border border-stone-200/70 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-atelier-espresso">
              <Ruler className="w-3.5 h-3.5 text-atelier-burgundy" />
              <span>
                Measurements captured from {linkedCustomer.name} (
                {linkedCustomer.measurements?.unit || 'inches'})
              </span>
            </span>
            <span className="text-atelier-espresso-muted">
              {linkedStandardCount} standard &bull; {linkedCustomList.length} custom
            </span>
          </div>

          {linkedStandardCount > 0 || linkedCustomList.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {STANDARD_MEASUREMENT_FIELDS.map(([key, label]) => {
                const v = linkedCustomer.measurements?.standard?.[key];
                if (v == null || v === '') return null;
                return (
                  <span
                    key={key}
                    className="px-2 py-0.5 rounded bg-white/80 border border-stone-200/70 text-atelier-espresso"
                  >
                    {label}: <strong>{v}</strong> {linkedCustomer.measurements?.unit || 'inches'}
                  </span>
                );
              })}
              {linkedCustomList.map((cm, cIdx) => (
                <span
                  key={cm._id || cIdx}
                  className="px-2 py-0.5 rounded bg-atelier-burgundy/10 border border-atelier-burgundy/20 text-atelier-burgundy"
                >
                  {cm.label}: <strong>{cm.value}</strong>{' '}
                  {cm.unit || linkedCustomer.measurements?.unit || 'inches'}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-atelier-espresso-muted italic">
              No measurements are recorded on this customer profile yet. You can add garment measurements after creation if needed.
            </p>
          )}
          <p className="text-atelier-espresso-muted">
            Saved as an isolated snapshot for this garment; later customer profile updates will not change it.
          </p>
        </div>
      )}

      {item.recipientMode === 'recipient' && (
        <div className="p-4 rounded-xl bg-atelier-ivory/75 border border-stone-200/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-atelier-espresso">
              <Ruler className="w-4 h-4 text-atelier-burgundy" />
              <span>Measurements for {item.recipient.name.trim() || 'Recipient'} (Optional)</span>
            </div>
            <select
              value={item.measurementSnapshot?.unit || 'inches'}
              onChange={(e) => updateSnapshot({ unit: e.target.value })}
              className="border border-atelier-taupe/40 rounded-lg px-2.5 py-1 text-xs bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            >
              <option value="inches">Inches (in)</option>
              <option value="cm">Centimetres (cm)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {STANDARD_MEASUREMENT_FIELDS.map(([key, label]) => (
              <label key={key} className="block text-xs text-atelier-espresso">
                {label}
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="—"
                  value={item.measurementSnapshot?.standard?.[key] ?? ''}
                  onChange={(e) => handleSetStandardMeasurement(key, e.target.value)}
                  className="w-full border border-atelier-taupe/40 rounded-lg p-2 mt-1 text-sm bg-white text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
                />
              </label>
            ))}
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-atelier-espresso-muted">
                Custom Measurements
              </span>
              <button
                type="button"
                onClick={handleAddCustomMeasurement}
                className="inline-flex items-center gap-1 text-xs font-medium text-atelier-burgundy hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom</span>
              </button>
            </div>

            {item.measurementSnapshot?.custom?.map((c, cIdx) => (
              <div key={cIdx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  placeholder="Label (e.g. Nape to Waist)"
                  value={c.label}
                  onChange={(e) => handleUpdateCustomMeasurement(cIdx, 'label', e.target.value)}
                  className="col-span-5 sm:col-span-6 p-2 border border-atelier-taupe/40 rounded-lg text-xs bg-white text-atelier-espresso"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Value"
                  value={c.value}
                  onChange={(e) => handleUpdateCustomMeasurement(cIdx, 'value', e.target.value)}
                  className="col-span-4 sm:col-span-3 p-2 border border-atelier-taupe/40 rounded-lg text-xs bg-white text-atelier-espresso"
                />
                <select
                  value={c.unit || item.measurementSnapshot?.unit || 'inches'}
                  onChange={(e) => handleUpdateCustomMeasurement(cIdx, 'unit', e.target.value)}
                  className="col-span-2 p-2 border border-atelier-taupe/40 rounded-lg text-xs bg-white text-atelier-espresso"
                >
                  <option value="inches">in</option>
                  <option value="cm">cm</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleRemoveCustomMeasurement(cIdx)}
                  aria-label="Remove custom measurement"
                  className="col-span-1 flex justify-center text-atelier-espresso-muted hover:text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Garment Core Details */}
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block text-sm font-medium text-atelier-espresso">
          Garment Name *
          <input
            required
            value={item.garment.title}
            onChange={(e) => updateGarment({ title: e.target.value })}
            placeholder="e.g. Ivory Silk Evening Gown"
            className="w-full p-3 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso"
          />
        </label>

        <label className="block text-sm font-medium text-atelier-espresso">
          Garment Type
          <select
            value={item.garment.category}
            onChange={(e) => updateGarment({ category: e.target.value })}
            className="w-full p-3 border border-atelier-taupe/40 rounded-xl mt-1 bg-white focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso"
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
        Specifications &amp; Design Requirements
        <textarea
          rows="3"
          value={item.garment.description}
          onChange={(e) => updateGarment({ description: e.target.value })}
          className="w-full p-3 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          placeholder="Silhouette, neckline, sleeves, lining, closures..."
        />
      </label>

      <label className="block text-sm font-medium text-atelier-espresso">
        Fabric Details
        <textarea
          rows="2"
          value={item.garment.fabricDetails}
          onChange={(e) => updateGarment({ fabricDetails: e.target.value })}
          placeholder="Fabric composition, weight, lining, colour..."
          className="w-full p-3 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
        />
      </label>

      {/* Dates & Initial Status */}
      <div className="pt-2 border-t border-stone-200/50 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="block text-sm font-medium text-atelier-espresso">
          Order Date
          <input
            type="date"
            value={item.orderDate}
            onChange={(e) => updateItem({ orderDate: e.target.value })}
            className="w-full p-2.5 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          />
        </label>

        <label className="block text-sm font-medium text-atelier-espresso">
          Fitting Date
          <input
            type="date"
            value={item.fittingDate}
            onChange={(e) => updateItem({ fittingDate: e.target.value })}
            className="w-full p-2.5 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          />
        </label>

        <label className="block text-sm font-medium text-atelier-espresso">
          Delivery Date
          <input
            type="date"
            value={item.deadline}
            onChange={(e) => updateItem({ deadline: e.target.value })}
            className="w-full p-2.5 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          />
        </label>

        <label className="block text-sm font-medium text-atelier-espresso">
          Status
          <select
            value={item.status}
            onChange={(e) => updateItem({ status: e.target.value })}
            className="w-full p-2.5 border border-atelier-taupe/40 rounded-xl mt-1 bg-white focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          >
            {PRODUCTION_STATUSES.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Design References */}
      <div className="pt-2 border-t border-stone-200/50 space-y-3">
        <span className="block text-sm font-medium text-atelier-espresso">
          Design References (Optional)
        </span>
        {item.refs.map((r, rIdx) => (
          <div className="grid sm:grid-cols-12 gap-2.5 items-center" key={rIdx}>
            <input
              value={r.label}
              onChange={(e) =>
                updateItem({
                  refs: item.refs.map((x, j) => (j === rIdx ? { ...x, label: e.target.value } : x)),
                })
              }
              placeholder="Reference label (e.g. Neckline sketch)"
              className="sm:col-span-5 p-2.5 border border-atelier-taupe/40 rounded-xl text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            />
            <input
              type="url"
              value={r.url}
              onChange={(e) =>
                updateItem({
                  refs: item.refs.map((x, j) => (j === rIdx ? { ...x, url: e.target.value } : x)),
                })
              }
              placeholder="Reference URL (https://...)"
              className="sm:col-span-6 p-2.5 border border-atelier-taupe/40 rounded-xl text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            />
            <div className="sm:col-span-1 flex justify-end sm:justify-center">
              {item.refs.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    updateItem({ refs: item.refs.filter((_, j) => j !== rIdx) })
                  }
                  aria-label="Remove reference URL"
                  className="p-1.5 text-atelier-espresso-muted hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => updateItem({ refs: [...item.refs, { label: '', url: '' }] })}
          className="text-xs text-atelier-burgundy underline hover:text-atelier-burgundy-dark font-medium"
        >
          + Add another reference link
        </button>

        <label className="block text-sm font-medium text-atelier-espresso">
          Design Notes
          <textarea
            rows="2"
            value={item.designNotes}
            onChange={(e) => updateItem({ designNotes: e.target.value })}
            placeholder="Notes on colour matching, trims, buttons..."
            className="w-full p-2.5 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          />
        </label>
      </div>

      {/* Optional Initial Specification Note */}
      <label className="block text-sm font-medium text-atelier-espresso pt-2 border-t border-stone-200/50">
        Initial Specification Note (Optional)
        <textarea
          rows="2"
          value={item.initialSpecNote}
          onChange={(e) => updateItem({ initialSpecNote: e.target.value })}
          className="w-full p-2.5 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso text-sm"
          placeholder="Record any initial client agreements or special modifications..."
        />
      </label>
    </Card>
  );
}
