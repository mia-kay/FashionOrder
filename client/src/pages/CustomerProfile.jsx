import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import CustomerFormModal from '../components/customers/CustomerFormModal';
import OrderStatusBadge from '../components/orders/OrderStatusBadge';
import { customerService } from '../services/customerService';
import { orderService } from '../services/orderService';
import { orderGroupService } from '../services/orderGroupService';
import {
  STANDARD_MEASUREMENT_FIELDS,
  filterOrdersForCustomer,
} from '../utils/customerHelpers';
import { getOrderGroupRef } from '../utils/orderHelpers';
import { formatDate } from '../utils/formatters';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit,
  FileText,
  Layers,
  Mail,
  Phone,
  Plus,
  Ruler,
  Scissors,
  Trash2,
  User,
} from 'lucide-react';

export default function CustomerProfile() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState(null);
  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    setNotFound(false);

    try {
      const [customerRes, ordersRes, groupsRes] = await Promise.all([
        customerService.get(id),
        orderService.getOrders({ status: 'all' }),
        orderGroupService.list(id).catch(() => ({ data: [] })),
      ]);
      setCustomer(customerRes.data);
      setOrders(filterOrdersForCustomer(ordersRes.data || [], id));
      setRequests(groupsRes.data || []);
    } catch (err) {
      if (
        err.message?.toLowerCase().includes('not found') ||
        err.message?.toLowerCase().includes('resource not found')
      ) {
        setNotFound(true);
      }
      setError(err.message || 'Unable to load customer profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [id]);

  const handleDelete = async () => {
    if (!customer) return;
    if (
      confirm(
        `Delete customer profile for ${customer.name}? This will only succeed if they have no garment orders or customer requests.`
      )
    ) {
      try {
        await customerService.remove(customer._id);
        navigate('/customers');
      } catch (err) {
        setError(err.message || 'Failed to delete customer');
      }
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-36 rounded bg-atelier-sand/70 animate-pulse" />
        <div className="h-20 rounded-2xl bg-white/70 border border-stone-200/60 animate-pulse" />
        <div className="h-48 rounded-2xl bg-white/70 border border-stone-200/60 animate-pulse" />
        <div className="h-64 rounded-2xl bg-white/70 border border-stone-200/60 animate-pulse" />
      </div>
    );
  }

  if (notFound || !customer) {
    return (
      <div className="max-w-2xl mx-auto py-10 space-y-6">
        <NavLink
          to="/customers"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-atelier-burgundy hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Customers</span>
        </NavLink>

        <Card className="text-center py-12 space-y-4">
          <div className="w-12 h-12 rounded-full bg-atelier-sand text-atelier-burgundy mx-auto flex items-center justify-center border border-atelier-taupe/40">
            <User className="w-5 h-5" />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-atelier-espresso">
            Customer Profile Not Found
          </h1>
          <p className="text-sm text-atelier-espresso-muted max-w-md mx-auto">
            {error || 'The requested customer profile could not be found or may have been removed.'}
          </p>
          <div className="pt-2">
            <NavLink to="/customers">
              <Button variant="secondary" icon={ArrowLeft}>
                Return to Directory
              </Button>
            </NavLink>
          </div>
        </Card>
      </div>
    );
  }

  const defaultUnit = customer.measurements?.unit || 'inches';
  const standard = customer.measurements?.standard || {};
  const customMeasurements = Array.isArray(customer.measurements?.custom)
    ? customer.measurements.custom
    : [];
  const hasAnyStandard = STANDARD_MEASUREMENT_FIELDS.some(
    ([key]) => standard[key] != null && standard[key] !== ''
  );

  return (
    <div className="space-y-8">
      {/* Top Navigation & Profile Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <NavLink
          to="/customers"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-atelier-burgundy hover:text-atelier-burgundy-dark hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Customers</span>
        </NavLink>

        <div className="flex flex-wrap items-center gap-2.5">
          <NavLink to={`/orders/new?customerId=${customer._id}`}>
            <Button size="sm" icon={Plus}>
              New Order
            </Button>
          </NavLink>
          <Button
            size="sm"
            variant="secondary"
            icon={Edit}
            onClick={() => setIsEditOpen(true)}
          >
            Edit Profile
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={Trash2}
            onClick={handleDelete}
            className="text-atelier-rose hover:bg-atelier-rose-soft border-atelier-taupe/40"
          >
            Delete Customer
          </Button>
        </div>
      </div>

      {/* Editorial Customer Header */}
      <header className="pb-6 border-b border-stone-200/70 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-atelier-sand/60 text-atelier-burgundy text-xs font-medium tracking-wider uppercase border border-stone-200/60">
          <span className="w-1.5 h-1.5 rounded-full bg-atelier-burgundy" />
          <span>CUSTOMER PROFILE</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-atelier-espresso leading-tight">
          {customer.name}
        </h1>
      </header>

      {/* Error Alert (e.g., 409 deletion protection) */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-sm text-atelier-rose"
        >
          {error}
        </div>
      )}

      {/* 1. Client Overview: Contact Information & Customer Notes */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-stone-200/60">
              <User className="w-4 h-4 text-atelier-burgundy" />
              <h2 className="font-serif text-xl font-medium text-atelier-espresso">
                Contact Information
              </h2>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-atelier-espresso-muted mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs uppercase tracking-wider text-atelier-espresso-muted">
                    Phone
                  </dt>
                  <dd className="text-atelier-espresso font-medium mt-0.5">
                    {customer.phone}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-atelier-espresso-muted mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs uppercase tracking-wider text-atelier-espresso-muted">
                    Email
                  </dt>
                  <dd className="mt-0.5">
                    {customer.email ? (
                      <span className="text-atelier-espresso">{customer.email}</span>
                    ) : (
                      <span className="text-atelier-espresso-muted italic">Not provided</span>
                    )}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Ruler className="w-4 h-4 text-atelier-espresso-muted mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs uppercase tracking-wider text-atelier-espresso-muted">
                    Preferred Unit
                  </dt>
                  <dd className="text-atelier-espresso mt-0.5 capitalize">
                    {defaultUnit === 'cm' ? 'Centimetres (cm)' : 'Inches (in)'}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="md:col-span-7 md:border-l md:border-stone-200/60 md:pl-6 lg:pl-8 space-y-4">
            <div className="flex items-center gap-2 pb-2.5 border-b border-stone-200/60">
              <FileText className="w-4 h-4 text-atelier-burgundy" />
              <h2 className="font-serif text-xl font-medium text-atelier-espresso">
                Customer Notes
              </h2>
            </div>

            {customer.notes ? (
              <p className="text-sm text-atelier-espresso whitespace-pre-wrap leading-relaxed">
                {customer.notes}
              </p>
            ) : (
              <p className="text-sm text-atelier-espresso-muted italic">
                No customer notes recorded yet.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 2. Body Measurements */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200/60">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-xl font-medium text-atelier-espresso">
              Current Measurements
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs px-2.5 py-1 rounded-full bg-atelier-sand/80 text-atelier-espresso-muted border border-stone-200/60">
              Default unit: <strong className="text-atelier-espresso">{defaultUnit}</strong>
            </span>
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="text-xs sm:text-sm font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark hover:underline"
            >
              Update Measurements
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-atelier-espresso-muted">
            Standard Measurements
          </h3>

          {hasAnyStandard ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {STANDARD_MEASUREMENT_FIELDS.map(([key, label]) => {
                const value = standard[key];
                const hasValue = value != null && value !== '';
                return (
                  <div
                    key={key}
                    className="rounded-xl p-3.5 bg-atelier-ivory/75 border border-stone-200/70"
                  >
                    <p className="text-xs text-atelier-espresso-muted">{label}</p>
                    {hasValue ? (
                      <p className="text-base font-medium text-atelier-espresso mt-1">
                        {value}{' '}
                        <span className="text-xs font-normal text-atelier-espresso-muted">
                          {defaultUnit}
                        </span>
                      </p>
                    ) : (
                      <p className="text-base text-atelier-espresso-light mt-1">&mdash;</p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-atelier-espresso-muted italic">
              No standard measurements recorded yet.
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-stone-200/50 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-atelier-espresso-muted">
            Custom Measurements
          </h3>

          {customMeasurements.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {customMeasurements.map((cm, idx) => {
                const unit = cm.unit || defaultUnit;
                return (
                  <div
                    key={cm._id || `${cm.label}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl p-3.5 bg-atelier-ivory/75 border border-stone-200/70"
                  >
                    <span className="text-sm text-atelier-espresso font-medium truncate">
                      {cm.label}
                    </span>
                    <span className="text-sm font-medium text-atelier-burgundy shrink-0">
                      {cm.value}{' '}
                      <span className="text-xs font-normal text-atelier-espresso-muted">
                        {unit}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-atelier-espresso-muted italic">
              No custom measurements recorded yet.
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-stone-200/50 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-atelier-espresso-muted">
            Measurement Notes
          </h3>
          {customer.measurements?.notes ? (
            <p className="text-sm text-atelier-espresso whitespace-pre-wrap leading-relaxed bg-atelier-ivory/70 border border-stone-200/60 rounded-xl p-3.5">
              {customer.measurements.notes}
            </p>
          ) : (
            <p className="text-sm text-atelier-espresso-muted italic">
              No measurement notes recorded.
            </p>
          )}
        </div>
      </section>

      {/* 3. Multi-Garment Customer Requests (when customer is primaryCustomer) */}
      {requests.length > 0 && (
        <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200/60">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-atelier-burgundy" />
              <h2 className="font-serif text-xl font-medium text-atelier-espresso">
                Multi-Garment Requests
              </h2>
            </div>

            <span className="font-mono text-xs text-atelier-espresso-muted">
              {requests.length} {requests.length === 1 ? 'request' : 'requests'}
            </span>
          </div>

          <div className="space-y-3">
            {requests.map((req) => (
              <NavLink
                key={req._id}
                to={`/requests/${req._id}`}
                className="block group bg-atelier-ivory/60 hover:bg-white border border-stone-200/60 hover:border-stone-300/90 rounded-xl p-4 transition-all duration-200 shadow-sm hover:shadow-atelier-card"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-atelier-sand/70 text-atelier-espresso-muted border border-stone-200/60">
                        {req.requestNumber}
                      </span>
                      <h3 className="font-serif text-lg font-medium text-atelier-espresso group-hover:text-atelier-burgundy truncate">
                        {req.title}
                      </h3>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-atelier-espresso-muted shrink-0">
                    {req.garmentCount || 0} {req.garmentCount === 1 ? 'garment' : 'garments'}
                  </span>
                </div>
              </NavLink>
            ))}
          </div>
        </section>
      )}

      {/* 4. Associated Garment Orders */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200/60">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-atelier-burgundy" />
            <h2 className="font-serif text-xl font-medium text-atelier-espresso">
              Garment Orders
            </h2>
          </div>

          <span className="font-mono text-xs text-atelier-espresso-muted">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'}
          </span>
        </div>

        {orders.length > 0 ? (
          <div className="space-y-3">
            {orders.map((order) => {
              const fittingDate = order.production?.fittingDate;
              const deadline = order.production?.deadline;
              const groupRef = getOrderGroupRef(order);

              return (
                <NavLink
                  key={order._id}
                  to={`/orders/${order._id}`}
                  className="block group bg-atelier-ivory/60 hover:bg-white border border-stone-200/60 hover:border-stone-300/90 rounded-xl p-4 sm:p-5 transition-all duration-200 shadow-sm hover:shadow-atelier-card focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-serif text-lg sm:text-xl font-medium text-atelier-espresso group-hover:text-atelier-burgundy transition-colors truncate">
                          {order.garment?.title || 'Untitled Garment'}
                        </h3>
                        <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-stone-100 text-atelier-espresso-muted border border-stone-200/60 font-medium shrink-0">
                          {order.garment?.category || 'Dress'}
                        </span>
                        {groupRef && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-atelier-burgundy/8 text-atelier-burgundy border border-atelier-burgundy/20">
                            {groupRef.title}
                          </span>
                        )}
                      </div>

                      <p className="font-mono text-xs text-atelier-espresso-light">
                        {order.orderNumber}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                      <OrderStatusBadge status={order.production?.status} size="sm" />

                      {(fittingDate || deadline) && (
                        <div className="flex items-center gap-3 text-xs text-atelier-espresso-muted font-light">
                          {fittingDate && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-atelier-taupe-dark" />
                              <span>Fitting: {formatDate(fittingDate)}</span>
                            </span>
                          )}
                          {deadline && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-atelier-taupe-dark" />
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
          <div className="py-8 px-4 rounded-xl bg-atelier-ivory/50 border border-dashed border-stone-200/80 text-center text-sm text-atelier-espresso-muted">
            No garment orders recorded directly for this customer yet.
          </div>
        )}

        {(orders.length > 0 || requests.length > 0) && (
          <p className="text-xs text-atelier-espresso-muted pt-1">
            This customer is linked to garment orders or customer requests and cannot be deleted until those records are removed.
          </p>
        )}
      </section>

      {/* Shared Edit Customer Modal */}
      {isEditOpen && (
        <CustomerFormModal
          initialCustomer={customer}
          onClose={() => setIsEditOpen(false)}
          onSaved={(updatedCustomer) => {
            if (updatedCustomer) {
              setCustomer(updatedCustomer);
            } else {
              loadProfile();
            }
          }}
        />
      )}
    </div>
  );
}
