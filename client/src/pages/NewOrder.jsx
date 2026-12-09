import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import GarmentFormSection from '../components/orders/GarmentFormSection';
import { customerService } from '../services/customerService';
import { orderService } from '../services/orderService';
import { orderGroupService } from '../services/orderGroupService';
import {
  buildGarmentOrderPayload,
  createBlankGarmentEntry,
  getTodayDateInputValue,
  validateGarmentEntry,
} from '../utils/orderHelpers';
import { ArrowLeft, Layers, Plus, User } from 'lucide-react';

export default function NewOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const preselectedCustomerId = searchParams.get('customerId') || '';
  const targetGroupId = searchParams.get('groupId') || '';

  const [customers, setCustomers] = useState([]);
  const [existingGroup, setExistingGroup] = useState(null);
  const [primaryCustomerId, setPrimaryCustomerId] = useState(preselectedCustomerId);
  const [requestTitle, setRequestTitle] = useState('');
  const [requestNotes, setRequestNotes] = useState('');
  const [items, setItems] = useState(() => [createBlankGarmentEntry(getTodayDateInputValue())]);
  const [isGroupMode, setIsGroupMode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const requests = [customerService.list()];
        if (targetGroupId) {
          requests.push(orderGroupService.get(targetGroupId));
        }

        const [custRes, groupRes] = await Promise.all(requests);
        if (cancelled) return;

        setCustomers(custRes.data || []);
        if (groupRes?.data) {
          setExistingGroup(groupRes.data);
          setPrimaryCustomerId(groupRes.data.primaryCustomer?._id || '');
        } else if (preselectedCustomerId) {
          setPrimaryCustomerId(preselectedCustomerId);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load form data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [preselectedCustomerId, targetGroupId]);

  const customerMap = customers.reduce((acc, c) => {
    acc[c._id] = c;
    return acc;
  }, {});

  const primaryCustomer = customerMap[primaryCustomerId] || null;
  const multiGarmentActive = Boolean(targetGroupId) || isGroupMode || items.length > 1;

  const handleItemChange = (index, updatedItem) => {
    setItems((prev) => prev.map((it, i) => (i === index ? updatedItem : it)));
  };

  const handleAddAnotherGarment = () => {
    setIsGroupMode(true);
    setItems((prev) => [...prev, createBlankGarmentEntry(getTodayDateInputValue())]);
  };

  const handleRemoveGarment = (index) => {
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length <= 1 && !targetGroupId) {
        setIsGroupMode(false);
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!targetGroupId && !primaryCustomerId) {
      setError('Please choose a customer first.');
      return;
    }

    if (!targetGroupId && multiGarmentActive && !requestTitle.trim()) {
      setError('Please give this multi-garment request a name (e.g. Dupont Wedding).');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const label = items.length > 1 ? `Garment ${i + 1}` : 'Garment';
      const itemError = validateGarmentEntry(items[i], primaryCustomerId, label);
      if (itemError) {
        setError(itemError);
        return;
      }
    }

    setSaving(true);
    try {
      const resolvedMap = { ...customerMap };
      if (existingGroup?.primaryCustomer?._id) {
        resolvedMap[existingGroup.primaryCustomer._id] = existingGroup.primaryCustomer;
      }

      const buildItem = (item) => {
        const normalizedItem =
          item.recipientMode === 'primary'
            ? { ...item, recipientMode: 'customer', customerId: primaryCustomerId }
            : item;
        return buildGarmentOrderPayload(normalizedItem, resolvedMap);
      };

      if (targetGroupId) {
        const res = await orderGroupService.addOrder(targetGroupId, buildItem(items[0]));
        navigate(`/orders/${res.data._id}`);
      } else if (multiGarmentActive) {
        const res = await orderGroupService.create({
          primaryCustomerId,
          title: requestTitle.trim(),
          notes: requestNotes.trim(),
          orders: items.map(buildItem),
        });
        navigate(`/requests/${res.data._id}`);
      } else {
        const res = await orderService.createOrder(buildItem(items[0]));
        navigate(`/orders/${res.data._id}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to create garment order');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-6 w-32 rounded bg-atelier-sand/70 animate-pulse" />
        <div className="h-40 rounded-2xl bg-white/70 border border-stone-200/60 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <NavLink
          to={targetGroupId ? `/requests/${targetGroupId}` : '/orders'}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-atelier-burgundy hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{targetGroupId ? 'Back to Customer Request' : 'Back to Orders'}</span>
        </NavLink>
      </div>

      <header className="pb-6 border-b border-stone-200/70 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-atelier-sand/60 text-atelier-burgundy text-xs font-medium tracking-wider uppercase border border-stone-200/60">
          <span className="w-1.5 h-1.5 rounded-full bg-atelier-burgundy" />
          <span>{targetGroupId ? 'ADD GARMENT TO REQUEST' : 'NEW GARMENT ORDER'}</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-atelier-espresso">
          {targetGroupId
            ? `Add Garment to ${existingGroup?.title || 'Request'}`
            : multiGarmentActive
            ? 'New Multi-Garment Customer Request'
            : 'New Garment Order'}
        </h1>
      </header>

      {existingGroup && (
        <div className="p-4 rounded-xl bg-atelier-sand/50 border border-stone-200/70 flex items-center gap-2.5 text-sm text-atelier-espresso">
          <Layers className="w-4 h-4 text-atelier-burgundy shrink-0" />
          <span>
            Adding a garment to <strong>{existingGroup.title}</strong> ({existingGroup.requestNumber}) for{' '}
            <strong>{existingGroup.primaryCustomer?.name}</strong>.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Primary Customer Selection (for new standalone order or new multi-garment request) */}
        {!targetGroupId && (
          <Card className="space-y-4">
            <div className="flex items-center gap-2 text-atelier-espresso font-medium">
              <User className="w-4 h-4 text-atelier-burgundy" />
              <h2 className="font-serif text-xl">
                {multiGarmentActive ? 'Primary Customer' : 'Customer'}
              </h2>
            </div>

            <label className="block text-sm font-medium text-atelier-espresso">
              Select Customer *
              <select
                required
                value={primaryCustomerId}
                onChange={(e) => setPrimaryCustomerId(e.target.value)}
                className="w-full p-3 rounded-xl border border-atelier-taupe/40 mt-1 bg-white focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso"
              >
                <option value="">Choose a customer profile</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} &bull; {c.phone}
                  </option>
                ))}
              </select>
            </label>

            {customers.length === 0 && (
              <p className="text-xs text-atelier-burgundy">
                No customers found. Create a customer profile before creating a garment order.
              </p>
            )}

            {/* Request Title & Notes shown smoothly when multi-garment request is active */}
            {multiGarmentActive && (
              <div className="pt-4 border-t border-stone-200/60 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="block text-sm font-medium text-atelier-espresso">
                    Request Name *
                    <input
                      required
                      value={requestTitle}
                      onChange={(e) => setRequestTitle(e.target.value)}
                      placeholder="e.g. Dupont Wedding Outfits or Choir Uniforms"
                      className="w-full p-3 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso"
                    />
                  </label>

                  <label className="block text-sm font-medium text-atelier-espresso">
                    Request Notes (Optional)
                    <input
                      value={requestNotes}
                      onChange={(e) => setRequestNotes(e.target.value)}
                      placeholder="Overall occasion, theme, or shared notes..."
                      className="w-full p-3 border border-atelier-taupe/40 rounded-xl mt-1 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 text-atelier-espresso"
                    />
                  </label>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Garment Section(s) */}
        {items.map((item, idx) => (
          <GarmentFormSection
            key={idx}
            item={item}
            index={idx}
            showRecipientSelector={multiGarmentActive}
            showRemove={!targetGroupId && items.length > 1}
            customers={customers}
            primaryCustomer={primaryCustomer || existingGroup?.primaryCustomer || null}
            onChange={handleItemChange}
            onRemove={handleRemoveGarment}
          />
        ))}

        {/* Add Another Garment Trigger (when creating a new request, not when adding 1 garment to existing group) */}
        {!targetGroupId && (
          <div className="flex justify-start">
            <Button
              type="button"
              variant="outline"
              icon={Plus}
              onClick={handleAddAnotherGarment}
            >
              Add another garment to this request
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-sm text-atelier-rose"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(targetGroupId ? `/requests/${targetGroupId}` : '/orders')}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving || (!targetGroupId && customers.length === 0)}
          >
            {saving
              ? 'Saving...'
              : targetGroupId
              ? 'Add Garment to Request'
              : multiGarmentActive
              ? `Create Request (${items.length} Garments)`
              : 'Create Garment Order'}
          </Button>
        </div>
      </form>
    </div>
  );
}
