import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import OrderStatusBadge from '../components/orders/OrderStatusBadge';
import { orderGroupService } from '../services/orderGroupService';
import { formatDate } from '../utils/formatters';
import { getOrderRecipientInfo } from '../utils/orderHelpers';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit,
  Layers,
  Plus,
  Scissors,
  Trash2,
  User,
} from 'lucide-react';

export default function OrderGroupDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const loadGroup = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await orderGroupService.get(id);
      setGroup(res.data);
      setEditTitle(res.data?.title || '');
      setEditNotes(res.data?.notes || '');
    } catch (err) {
      setError(err.message || 'Unable to load customer request');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroup();
  }, [id]);

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      setError('Request title is required.');
      return;
    }
    setSavingMeta(true);
    setError('');
    try {
      await orderGroupService.update(id, {
        title: editTitle.trim(),
        notes: editNotes.trim(),
      });
      setIsEditingMeta(false);
      await loadGroup();
    } catch (err) {
      setError(err.message || 'Failed to update customer request');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDelete = async () => {
    if (!group) return;
    if (
      confirm(
        `Delete customer request "${group.title}"? This will only succeed if all garments inside it have been deleted first.`
      )
    ) {
      try {
        await orderGroupService.remove(id);
        navigate('/orders');
      } catch (err) {
        setError(err.message || 'Failed to delete customer request');
      }
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-32 rounded bg-atelier-sand/70 animate-pulse" />
        <div className="h-24 rounded-2xl bg-white/70 border border-stone-200/60 animate-pulse" />
        <div className="h-48 rounded-2xl bg-white/70 border border-stone-200/60 animate-pulse" />
      </div>
    );
  }

  if (!group) {
    return (
      <div className="max-w-2xl mx-auto py-10 space-y-6">
        <NavLink
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-atelier-burgundy hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Orders</span>
        </NavLink>

        <Card className="text-center py-12 space-y-4">
          <h1 className="font-serif text-2xl text-atelier-espresso">
            Customer Request Not Found
          </h1>
          <p className="text-sm text-atelier-espresso-muted">
            {error || 'This customer request could not be found or may have been deleted.'}
          </p>
        </Card>
      </div>
    );
  }

  const orders = Array.isArray(group.orders) ? group.orders : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <NavLink
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-atelier-burgundy hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Orders</span>
        </NavLink>

        <div className="flex items-center gap-2.5 flex-wrap">
          <NavLink to={`/orders/new?groupId=${group._id}`}>
            <Button size="sm" icon={Plus}>
              Add Garment
            </Button>
          </NavLink>
          <Button
            size="sm"
            variant="secondary"
            icon={Edit}
            onClick={() => setIsEditingMeta((v) => !v)}
          >
            {isEditingMeta ? 'Cancel Edit' : 'Edit Request'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={Trash2}
            onClick={handleDelete}
            className="text-atelier-rose hover:bg-atelier-rose-soft border-atelier-taupe/40"
          >
            Delete Request
          </Button>
        </div>
      </div>

      {/* Header */}
      <header className="pb-6 border-b border-stone-200/70 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-atelier-sand/70 text-atelier-burgundy text-xs font-medium tracking-wider uppercase border border-stone-200/60">
            <Layers className="w-3.5 h-3.5" />
            <span>CUSTOMER REQUEST</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-atelier-cream text-atelier-espresso-muted text-xs font-mono border border-stone-200/60">
            {group.requestNumber}
          </span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-atelier-espresso leading-tight">
          {group.title}
        </h1>
      </header>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-sm text-atelier-rose"
        >
          {error}
        </div>
      )}

      {/* Optional Inline Edit Request Details */}
      {isEditingMeta && (
        <Card>
          <form onSubmit={handleSaveMeta} className="space-y-4">
            <h2 className="font-serif text-xl text-atelier-espresso">Edit Request Details</h2>
            <label className="block text-sm font-medium text-atelier-espresso">
              Request Name *
              <input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-atelier-taupe/40 mt-1 text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
            </label>
            <label className="block text-sm font-medium text-atelier-espresso">
              Request Notes
              <textarea
                rows="2"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-atelier-taupe/40 mt-1 text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setIsEditingMeta(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={savingMeta}>
                {savingMeta ? 'Saving...' : 'Save Request'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Primary Customer & Overview */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm grid sm:grid-cols-2 gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <User className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-lg">Primary Customer</h2>
          </div>

          {group.primaryCustomer ? (
            <>
              <NavLink
                to={`/customers/${group.primaryCustomer._id}`}
                className="inline-block font-medium text-atelier-burgundy hover:underline"
              >
                {group.primaryCustomer.name}
              </NavLink>
              <p className="text-sm text-atelier-espresso-muted">{group.primaryCustomer.phone}</p>
              {group.primaryCustomer.email && (
                <p className="text-sm text-atelier-espresso-muted">{group.primaryCustomer.email}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-atelier-espresso-muted">Not assigned</p>
          )}
        </div>

        <div className="sm:border-l sm:border-stone-200/60 sm:pl-6 space-y-2">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <Scissors className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-lg">Request Overview</h2>
          </div>
          <p className="text-sm text-atelier-espresso">
            <strong>{orders.length}</strong> {orders.length === 1 ? 'garment' : 'garments'} in this request
          </p>
          {group.notes ? (
            <p className="text-sm text-atelier-espresso-muted whitespace-pre-wrap">{group.notes}</p>
          ) : (
            <p className="text-xs text-atelier-espresso-muted italic">No request notes recorded.</p>
          )}
        </div>
      </section>

      {/* Child Garment Orders */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200/60">
          <h2 className="font-serif text-xl font-medium text-atelier-espresso">
            Garments in This Request
          </h2>
          <NavLink
            to={`/orders/new?groupId=${group._id}`}
            className="text-xs sm:text-sm font-medium text-atelier-burgundy hover:underline"
          >
            + Add Garment
          </NavLink>
        </div>

        {orders.length > 0 ? (
          <div className="space-y-3">
            {orders.map((order) => {
              const recipient = getOrderRecipientInfo(order);
              const fittingDate = order.production?.fittingDate;
              const deadline = order.production?.deadline;

              return (
                <NavLink
                  key={order._id}
                  to={`/orders/${order._id}`}
                  className="block group bg-atelier-ivory/60 hover:bg-white border border-stone-200/60 hover:border-stone-300/90 rounded-xl p-4 sm:p-5 transition-all duration-200 shadow-sm hover:shadow-atelier-card"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-atelier-sand/70 text-atelier-espresso-muted border border-stone-200/60">
                          {order.orderNumber}
                        </span>
                        <h3 className="font-serif text-lg sm:text-xl font-medium text-atelier-espresso group-hover:text-atelier-burgundy transition-colors truncate">
                          {order.garment?.title || 'Untitled Garment'}
                        </h3>
                        <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-stone-100 text-atelier-espresso-muted border border-stone-200/60">
                          {order.garment?.category || 'Dress'}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-atelier-espresso-muted">
                        For: <strong className="text-atelier-espresso">{recipient.name}</strong>
                        {!recipient.isLinkedCustomer && ' (no customer profile)'}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                      <OrderStatusBadge status={order.production?.status} size="sm" />
                      {(fittingDate || deadline) && (
                        <div className="flex items-center gap-3 text-xs text-atelier-espresso-muted">
                          {fittingDate && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>Fitting: {formatDate(fittingDate)}</span>
                            </span>
                          )}
                          {deadline && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              <span>Due: {formatDate(deadline)}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </NavLink>
              );
            })}
          </div>
        ) : (
          <div className="py-8 px-4 rounded-xl bg-atelier-ivory/50 border border-dashed border-stone-200/80 text-center space-y-2">
            <p className="text-sm text-atelier-espresso-muted">
              All garments in this request have been removed. You can add a new garment or delete this empty request.
            </p>
          </div>
        )}

        {orders.length > 0 && (
          <p className="text-xs text-atelier-espresso-muted pt-1">
            Each garment keeps its own measurements, dates, status, and specification history. Delete all garments inside this request before deleting the request itself.
          </p>
        )}
      </section>
    </div>
  );
}
