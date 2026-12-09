import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import EditOrderModal from '../components/orders/EditOrderModal';
import OrderStatusBadge from '../components/orders/OrderStatusBadge';
import { orderService } from '../services/orderService';
import { PRODUCTION_STATUSES, formatDate } from '../utils/formatters';
import {
  createSpecificationChangeEntry,
  getEffectiveOrderDate,
  getOrderGroupRef,
  getOrderRecipientInfo,
  isValidReferenceUrl,
} from '../utils/orderHelpers';
import {
  ArrowLeft,
  Calendar,
  Edit,
  ExternalLink,
  FileText,
  Layers,
  Link as LinkIcon,
  Plus,
  Ruler,
  Scissors,
  Trash2,
  User,
} from 'lucide-react';

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState('preparing');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [newChangeText, setNewChangeText] = useState('');
  const [loggingChange, setLoggingChange] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    orderService
      .getOrderById(id)
      .then((r) => {
        if (!cancelled) {
          setOrder(r.data);
          setStatus(r.data.production?.status || 'preparing');
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e.message || 'Unable to load garment order');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleStatusChange = async (e) => {
    const newStatus = e.target.value;
    setStatus(newStatus);
    setStatusUpdating(true);
    setError('');
    try {
      const res = await orderService.updateStatus(id, newStatus);
      setOrder(res.data);
    } catch (err) {
      setError(err.message || 'Failed to update production status');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleSaveOrder = async (payload) => {
    const res = await orderService.updateOrder(id, payload);
    setOrder(res.data);
    setStatus(res.data.production?.status || 'preparing');
  };

  const handleLogSpecChange = async (e) => {
    e.preventDefault();
    const entry = createSpecificationChangeEntry(newChangeText);
    if (!entry) return;

    setLoggingChange(true);
    setError('');
    try {
      const res = await orderService.updateOrder(id, { specificationHistory: entry });
      setOrder(res.data);
      setNewChangeText('');
    } catch (err) {
      setError(err.message || 'Failed to log specification change');
    } finally {
      setLoggingChange(false);
    }
  };

  const handleDelete = async () => {
    if (
      confirm(
        `Delete garment order ${order?.orderNumber || ''}? This action cannot be undone.`
      )
    ) {
      try {
        await orderService.deleteOrder(id);
        const group = getOrderGroupRef(order);
        navigate(group ? `/requests/${group._id}` : '/orders');
      } catch (err) {
        setError(err.message || 'Failed to delete order');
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

  if (!order) {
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
          <h1 className="font-serif text-2xl text-atelier-espresso">Garment Order Not Found</h1>
          <p className="text-sm text-atelier-espresso-muted">
            {error || 'This garment order could not be found or may have been deleted.'}
          </p>
        </Card>
      </div>
    );
  }

  const recipient = getOrderRecipientInfo(order);
  const groupRef = getOrderGroupRef(order);
  const snapshot = order.measurementSnapshot || {};
  const snapshotUnit = snapshot.unit || 'inches';
  const orderDate = getEffectiveOrderDate(order);
  const standardEntries = Object.entries(snapshot.standard || {}).filter(
    ([, v]) => v != null && v !== ''
  );
  const customEntries = Array.isArray(snapshot.custom) ? snapshot.custom : [];
  const refUrls = Array.isArray(order.designReferences?.urls)
    ? order.designReferences.urls
    : [];
  const specHistory = Array.isArray(order.specificationHistory)
    ? order.specificationHistory
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Navigation & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <NavLink
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-atelier-burgundy hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Orders</span>
        </NavLink>

        <div className="flex items-center gap-2.5">
          <Button
            size="sm"
            variant="secondary"
            icon={Edit}
            onClick={() => setIsEditModalOpen(true)}
          >
            Edit Order
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={Trash2}
            onClick={handleDelete}
            className="text-atelier-rose hover:bg-atelier-rose-soft border-atelier-taupe/40"
          >
            Delete Order
          </Button>
        </div>
      </div>

      {/* Editorial Header */}
      <header className="pb-6 border-b border-stone-200/70 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-atelier-sand/70 text-atelier-burgundy text-xs font-mono font-medium border border-stone-200/60">
            {order.orderNumber}
          </span>
          <OrderStatusBadge status={status} size="md" />
          {groupRef && (
            <NavLink
              to={`/requests/${groupRef._id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-atelier-cream hover:bg-atelier-sand text-atelier-espresso text-xs font-medium border border-stone-200/70 transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-atelier-burgundy" />
              <span>Request: {groupRef.title}</span>
            </NavLink>
          )}
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-atelier-espresso leading-tight">
          {order.garment?.title || 'Garment Order'}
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

      {/* Recipient & Production Stage */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm">
        <div className="grid sm:grid-cols-2 gap-6">
          {/* Recipient */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-atelier-espresso font-medium">
              <User className="w-4 h-4 text-atelier-burgundy" />
              <h2 className="font-serif text-lg">
                {recipient.isLinkedCustomer ? 'Customer' : 'Recipient'}
              </h2>
            </div>

            {recipient.isLinkedCustomer ? (
              <NavLink
                to={`/customers/${recipient.customerId}`}
                className="inline-block font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark hover:underline"
              >
                {recipient.name}
              </NavLink>
            ) : (
              <div className="space-y-1">
                <p className="font-medium text-atelier-espresso">{recipient.name}</p>
                <span className="inline-block text-[11px] px-2 py-0.5 rounded bg-atelier-sand/70 text-atelier-espresso-muted border border-stone-200/60">
                  Recorded without customer profile
                </span>
              </div>
            )}

            {recipient.phone && (
              <p className="text-sm text-atelier-espresso-muted">{recipient.phone}</p>
            )}
            {recipient.email && (
              <p className="text-sm text-atelier-espresso-muted">{recipient.email}</p>
            )}
            {!recipient.isLinkedCustomer && recipient.notes && (
              <p className="text-xs text-atelier-espresso-muted italic pt-1">
                {recipient.notes}
              </p>
            )}
          </div>

          {/* Production Stage & Dates */}
          <div className="sm:border-l sm:border-stone-200/60 sm:pl-6 space-y-3">
            <div className="flex items-center gap-2 text-atelier-espresso font-medium">
              <Calendar className="w-4 h-4 text-atelier-burgundy" />
              <h2 className="font-serif text-lg">Production Stage &amp; Dates</h2>
            </div>

            <div>
              <label className="sr-only" htmlFor="order-status-select">
                Production Status
              </label>
              <select
                id="order-status-select"
                value={status}
                disabled={statusUpdating}
                onChange={handleStatusChange}
                className="w-full p-2.5 rounded-xl border border-atelier-taupe/40 bg-white text-sm font-medium text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              >
                {PRODUCTION_STATUSES.map(({ key, label }) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <dl className="grid grid-cols-1 gap-1.5 text-xs text-atelier-espresso-muted pt-1">
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-atelier-espresso">Order Date</dt>
                <dd>{orderDate ? formatDate(orderDate) : 'Not recorded'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-atelier-espresso">Fitting Date</dt>
                <dd>
                  {order.production?.fittingDate
                    ? formatDate(order.production.fittingDate)
                    : 'Not scheduled'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-atelier-espresso">Delivery Date</dt>
                <dd>
                  {order.production?.deadline
                    ? formatDate(order.production.deadline)
                    : 'Not scheduled'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Garment Specifications */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-atelier-espresso font-medium pb-2 border-b border-stone-200/50">
          <Scissors className="w-4 h-4 text-atelier-burgundy" />
          <h2 className="font-serif text-xl">Garment Specifications</h2>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-atelier-espresso-muted">
          Garment Type: {order.garment?.category || 'Dress'}
        </p>

        <p className="text-sm text-atelier-espresso whitespace-pre-wrap leading-relaxed">
          {order.garment?.description || 'No detailed specifications recorded.'}
        </p>

        {order.garment?.fabricDetails && (
          <div className="pt-3 border-t border-stone-200/50 text-sm">
            <span className="font-medium text-atelier-espresso">Fabric: </span>
            <span className="text-atelier-espresso-muted whitespace-pre-wrap">
              {order.garment.fabricDetails}
            </span>
          </div>
        )}
      </section>

      {/* Measurement Snapshot */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-2 pb-2 border-b border-stone-200/50">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-xl text-atelier-espresso">Measurement Snapshot</h2>
          </div>

          <span className="text-xs px-2.5 py-1 rounded-full bg-atelier-sand/80 text-atelier-espresso-muted border border-stone-200/60">
            Unit: <strong className="text-atelier-espresso">{snapshotUnit}</strong>
          </span>
        </div>

        <p className="text-xs text-atelier-espresso-muted">
          Captured specifically for this garment. Changing this snapshot will not affect any customer profile.
        </p>

        {standardEntries.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {standardEntries.map(([key, value]) => (
              <div
                key={key}
                className="border border-stone-200/70 rounded-xl p-3 bg-atelier-ivory/75"
              >
                <p className="text-xs capitalize text-atelier-espresso-muted">
                  {key.replace(/([A-Z])/g, ' $1')}
                </p>
                <p className="text-base font-medium text-atelier-espresso mt-0.5">
                  {value}{' '}
                  <span className="text-xs font-normal text-atelier-espresso-muted">
                    {snapshotUnit}
                  </span>
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-atelier-espresso-muted italic">
            No standard measurements recorded on this order snapshot.
          </p>
        )}

        {customEntries.length > 0 && (
          <div className="pt-3 border-t border-stone-200/50 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-atelier-espresso-muted">
              Custom Measurements
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {customEntries.map((c, idx) => (
                <div
                  key={c._id || `${c.label}-${idx}`}
                  className="flex items-center justify-between gap-3 border border-stone-200/70 rounded-xl p-3 bg-atelier-ivory/75"
                >
                  <span className="text-sm font-medium text-atelier-espresso truncate">
                    {c.label}
                  </span>
                  <span className="text-sm font-medium text-atelier-burgundy shrink-0">
                    {c.value}{' '}
                    <span className="text-xs font-normal text-atelier-espresso-muted">
                      {c.unit || snapshotUnit}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {snapshot.notes && (
          <p className="text-xs text-atelier-espresso-muted bg-atelier-ivory/70 border border-stone-200/60 rounded-xl p-3">
            <strong className="text-atelier-espresso">Snapshot Note:</strong> {snapshot.notes}
          </p>
        )}
      </section>

      {/* Design References (Always Visible) */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-3 pb-2 border-b border-stone-200/50">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <LinkIcon className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-xl">Design References</h2>
          </div>

          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="text-xs font-medium text-atelier-burgundy hover:underline"
          >
            {refUrls.length > 0 || order.designReferences?.notes ? 'Edit References' : '+ Add Reference'}
          </button>
        </div>

        {refUrls.length > 0 ? (
          <ul className="space-y-2">
            {refUrls.map((ref, idx) => {
              const safeUrl = isValidReferenceUrl(ref.url);
              return (
                <li key={ref._id || idx} className="text-sm">
                  {safeUrl ? (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-atelier-burgundy underline hover:text-atelier-burgundy-dark break-all"
                    >
                      <span>{ref.label || ref.url}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-atelier-espresso-muted">
                      {ref.label ? `${ref.label}: ` : ''}
                      {ref.url}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-atelier-espresso-muted italic">
            No design reference links added yet.
          </p>
        )}

        {order.designReferences?.notes && (
          <p className="text-sm text-atelier-espresso-muted border-t border-stone-200/50 pt-3 whitespace-pre-wrap">
            {order.designReferences.notes}
          </p>
        )}
      </section>

      {/* Specification Change History (Always Visible, Append-Only) */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200/50">
          <div className="flex items-center gap-2 text-atelier-espresso font-medium">
            <FileText className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-xl">Specification Changes</h2>
          </div>

          <span className="text-xs font-mono text-atelier-espresso-muted">
            {specHistory.length} {specHistory.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {specHistory.length > 0 ? (
          <div className="space-y-2.5">
            {specHistory.map((item, idx) => (
              <div
                key={item._id || idx}
                className="rounded-xl p-3.5 bg-atelier-ivory/70 border border-stone-200/60 text-sm"
              >
                <span className="text-xs text-atelier-espresso-muted block mb-1">
                  {formatDate(item.date)}
                </span>
                <p className="text-atelier-espresso whitespace-pre-wrap">{item.text}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-atelier-espresso-muted italic">
            No specification changes logged yet.
          </p>
        )}

        {/* Quick Append-Only Log Form */}
        <form
          onSubmit={handleLogSpecChange}
          className="pt-3 border-t border-stone-200/50 space-y-2.5"
        >
          <label className="block text-xs font-medium text-atelier-espresso">
            Record a new specification change
            <div className="mt-1.5 flex flex-col sm:flex-row gap-2">
              <input
                value={newChangeText}
                onChange={(e) => setNewChangeText(e.target.value)}
                placeholder="e.g. Client asked to raise neckline by 1 cm after first fitting..."
                className="flex-1 p-2.5 rounded-xl border border-atelier-taupe/40 bg-white text-sm text-atelier-espresso focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
              />
              <Button
                type="submit"
                size="sm"
                icon={Plus}
                disabled={loggingChange || !newChangeText.trim()}
              >
                {loggingChange ? 'Logging...' : 'Log Change'}
              </Button>
            </div>
          </label>
        </form>
      </section>

      {/* Conditional Edit Modal */}
      {isEditModalOpen && (
        <EditOrderModal
          order={order}
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveOrder}
        />
      )}
    </div>
  );
}
