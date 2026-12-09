import React, { useEffect, useState } from 'react';
import { NavLink, useSearchParams } from 'react-router-dom';
import Button from '../components/common/Button';
import OrderStatusBadge from '../components/orders/OrderStatusBadge';
import { orderService } from '../services/orderService';
import { PRODUCTION_STATUSES, formatDate } from '../utils/formatters';
import {
  buildStatusSearchParams,
  getOrderGroupRef,
  getOrderRecipientInfo,
  resolveOrderStatusFilter,
} from '../utils/orderHelpers';
import { Calendar, Clock, Layers, Plus, Scissors, Search, Users, X } from 'lucide-react';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  ...PRODUCTION_STATUSES,
];

export default function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = resolveOrderStatusFilter(searchParams.get('status'));

  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    orderService
      .getOrders({ status, search })
      .then((r) => {
        if (!cancelled) {
          setOrders(r.data || []);
          setError('');
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e.message || 'Failed to load garment orders');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [status, search]);

  const handleStatusChange = (nextStatus) => {
    setSearchParams(buildStatusSearchParams(searchParams, nextStatus), { replace: true });
  };

  return (
    <div className="space-y-8">
      {/* Minimal Header: Eyebrow & Primary Action */}
      <header className="flex items-center justify-between gap-4 pb-6 border-b border-stone-200/70">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-atelier-sand/60 text-atelier-burgundy text-xs font-medium tracking-wider uppercase border border-stone-200/60">
          <span className="w-1.5 h-1.5 rounded-full bg-atelier-burgundy" />
          <span>GARMENT ORDERS</span>
        </div>

        <NavLink to="/orders/new">
          <Button icon={Plus} className="rounded-full">
            New Order
          </Button>
        </NavLink>
      </header>

      {/* Filters & Warm Translucent Glass Search */}
      <div className="space-y-4">
        <div className="atelier-glass-search relative flex items-center rounded-2xl px-4 py-1">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-atelier-espresso-muted shrink-0"
          />
          <input
            type="search"
            aria-label="Search orders"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search orders by number, garment, customer, recipient, or phone..."
            className="w-full bg-transparent px-3 py-2.5 text-sm sm:text-base text-atelier-espresso placeholder:text-atelier-espresso-muted/65 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="p-1.5 rounded-full text-atelier-espresso-muted hover:text-atelier-espresso hover:bg-atelier-sand/70 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter orders by production status"
          className="flex flex-wrap gap-2"
        >
          {FILTER_TABS.map((tab) => {
            const active = status === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => handleStatusChange(tab.key)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all min-h-[38px] focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 ${
                  active
                    ? 'bg-atelier-burgundy text-atelier-ivory shadow-sm border border-atelier-burgundy-dark/20'
                    : 'bg-white/75 hover:bg-atelier-sand/70 border border-stone-200/70 text-atelier-espresso'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-sm text-atelier-rose">
          {error}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="animate-pulse h-36 rounded-2xl bg-white/60 border border-stone-200/60"
            />
          ))}
        </div>
      )}

      {/* Unified Orders Grid */}
      {!loading && orders.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {orders.map((o) => {
            const fittingDate = o.production?.fittingDate;
            const deadline = o.production?.deadline;
            const recipient = getOrderRecipientInfo(o);
            const groupRef = getOrderGroupRef(o);

            return (
              <div
                key={o._id}
                className="group bg-white/80 hover:bg-white border border-stone-200/70 hover:border-stone-300/90 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-atelier-card transition-all duration-200 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-xs font-mono font-medium text-atelier-espresso-muted bg-atelier-sand/70 px-2.5 py-1 rounded-md border border-stone-200/60 shrink-0">
                      {o.orderNumber}
                    </span>
                    <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-stone-100 text-atelier-espresso-muted border border-stone-200/60 font-medium truncate">
                      {o.garment?.category || 'Dress'}
                    </span>
                    {groupRef && (
                      <NavLink
                        to={`/requests/${groupRef._id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-atelier-burgundy/8 hover:bg-atelier-burgundy/15 text-atelier-burgundy border border-atelier-burgundy/20 transition-colors max-w-[190px] truncate"
                        title={`View parent request: ${groupRef.title}`}
                      >
                        <Layers className="w-3 h-3 shrink-0" />
                        <span className="truncate">{groupRef.title}</span>
                      </NavLink>
                    )}
                  </div>

                  <OrderStatusBadge status={o.production?.status} size="sm" />
                </div>

                <NavLink
                  to={`/orders/${o._id}`}
                  className="block space-y-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 rounded-lg"
                >
                  <h2 className="font-serif text-xl font-medium text-atelier-espresso group-hover:text-atelier-burgundy transition-colors truncate">
                    {o.garment?.title || 'Untitled Garment'}
                  </h2>

                  <p className="flex items-center gap-1.5 text-sm text-atelier-espresso-muted truncate">
                    <Users className="w-3.5 h-3.5 text-atelier-espresso-light shrink-0" />
                    <span className="font-medium text-atelier-espresso truncate">
                      {recipient.name}
                    </span>
                    {recipient.phone && (
                      <>
                        <span className="text-stone-300">&bull;</span>
                        <span className="truncate">{recipient.phone}</span>
                      </>
                    )}
                  </p>

                  <div className="pt-3 border-t border-stone-200/50 flex flex-wrap items-center justify-between gap-2 text-xs text-atelier-espresso-muted">
                    {fittingDate ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-atelier-taupe-dark shrink-0" />
                        <span>Fitting: {formatDate(fittingDate)}</span>
                      </span>
                    ) : (
                      <span className="text-atelier-espresso-light">No fitting scheduled</span>
                    )}

                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-atelier-taupe-dark shrink-0" />
                      <span>
                        {deadline ? `Due ${formatDate(deadline)}` : 'No delivery date'}
                      </span>
                    </span>
                  </div>
                </NavLink>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && orders.length === 0 && !error && (
        <div className="py-12 px-6 rounded-2xl bg-white/70 border border-dashed border-stone-200/80 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-atelier-burgundy/10 text-atelier-burgundy mx-auto flex items-center justify-center border border-atelier-burgundy/20">
            <Scissors className="w-5 h-5" />
          </div>
          <p className="font-serif text-xl text-atelier-espresso">
            {search || status !== 'all'
              ? 'No matching garment orders found'
              : 'No garment orders yet'}
          </p>
          <p className="text-sm text-atelier-espresso-muted font-light max-w-md mx-auto">
            {search || status !== 'all'
              ? 'Try clearing your search or switching to All orders.'
              : 'Create your first garment order linked to a customer profile.'}
          </p>
          {(search || status !== 'all') && (
            <div className="pt-1 flex justify-center gap-2 flex-wrap">
              {search && (
                <Button size="sm" variant="secondary" onClick={() => setSearch('')}>
                  Clear Search
                </Button>
              )}
              {status !== 'all' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleStatusChange('all')}
                >
                  Show All Orders
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
