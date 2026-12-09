import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import OrderStatusBadge from '../components/orders/OrderStatusBadge';
import { orderService } from '../services/orderService';
import { customerService } from '../services/customerService';
import { formatDate } from '../utils/formatters';
import { 
  Plus, 
  Users, 
  Scissors, 
  ArrowRight, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Layers
} from 'lucide-react';

export default function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [customerCount, setCustomerCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      orderService.getOrders({ status: 'all' }),
      customerService.list(),
    ])
      .then(([ordersRes, customersRes]) => {
        setOrders(ordersRes.data || []);
        setCustomerCount(customersRes.count || customersRes.data?.length || 0);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message || 'Unable to load atelier records');
        setLoading(false);
      });
  }, []);

  const activeOrders = orders.filter((x) => x.production?.status !== 'completed');
  const completedOrders = orders.filter((x) => x.production?.status === 'completed');

  // Breakdown across the 4 frozen production statuses
  const statusCounts = {
    preparing: orders.filter((x) => x.production?.status === 'preparing').length,
    in_progress: orders.filter((x) => x.production?.status === 'in_progress').length,
    fitting_adjustments: orders.filter((x) => x.production?.status === 'fitting_adjustments').length,
    completed: completedOrders.length,
  };

  const statusList = [
    { key: 'preparing', label: 'Preparing', count: statusCounts.preparing, dot: 'bg-atelier-taupe-dark' },
    { key: 'in_progress', label: 'In Progress', count: statusCounts.in_progress, dot: 'bg-amber-600' },
    { key: 'fitting_adjustments', label: 'Fitting / Adjustments', count: statusCounts.fitting_adjustments, dot: 'bg-atelier-burgundy' },
    { key: 'completed', label: 'Completed', count: statusCounts.completed, dot: 'bg-emerald-700' },
  ];

  const totalOrdersText = `${orders.length} ${orders.length === 1 ? 'order' : 'orders'}`;

  return (
    <div className="space-y-8 lg:space-y-10">
      
      {/* 1. Dashboard Introduction: Minimal Eyebrow & Primary Action */}
      <header className="flex items-center justify-between pb-6 border-b border-stone-200/70">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-atelier-sand/60 text-atelier-burgundy text-xs font-medium tracking-wider uppercase border border-stone-200/60">
          <span className="w-1.5 h-1.5 rounded-full bg-atelier-burgundy" />
          <span>ATELIER OVERVIEW</span>
        </div>

        <NavLink
          to="/orders/new"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-atelier-burgundy hover:bg-atelier-burgundy-dark text-atelier-ivory text-xs sm:text-sm font-medium shadow-atelier hover:shadow-atelier-card transition-all active:scale-[0.98] border border-atelier-burgundy-dark/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40"
        >
          <Plus className="w-4 h-4" />
          <span>New Garment Order</span>
        </NavLink>
      </header>

      {/* Error Alert if any */}
      {error && (
        <div className="p-4 rounded-xl bg-atelier-rose-soft border border-atelier-rose/20 text-atelier-rose text-sm">
          {error}
        </div>
      )}

      {/* 2. Expanded Asymmetrical Two-Column Layout (67% Active Garments / 33% Summary) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-start">
        
        {/* Left Column: Active Garments in Production Card (approx 67% width) */}
        <section className="lg:col-span-8 bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-6">
          
          <div className="flex items-center justify-between pb-3 border-b border-stone-200/60 min-h-[44px]">
            <h2 className="font-serif text-xl font-medium text-atelier-espresso">
              Active Garments in Production
            </h2>
            {activeOrders.length > 0 && (
              <NavLink 
                to="/orders" 
                className="text-xs sm:text-sm font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark flex items-center gap-1 group transition-colors shrink-0"
              >
                <span>All Orders</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </NavLink>
            )}
          </div>

          {/* Loading Skeleton */}
          {loading && (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="animate-pulse p-6 rounded-2xl bg-white/50 border border-stone-200/50 h-28" />
              ))}
            </div>
          )}

          {/* Active Orders List */}
          {!loading && activeOrders.length > 0 && (
            <div className="space-y-3.5">
              {activeOrders.map((order) => {
                const customerName =
                  order.customer?.name || order.recipient?.name || 'Unassigned Customer';
                const garmentTitle = order.garment?.title || 'Untitled Garment';
                const category = order.garment?.category || 'Bespoke Piece';
                const fittingDate = order.production?.fittingDate;
                const deadline = order.production?.deadline;

                return (
                  <NavLink
                    key={order._id}
                    to={`/orders/${order._id}`}
                    className="block group bg-atelier-ivory/60 hover:bg-white border border-stone-200/60 hover:border-stone-300/90 rounded-xl p-4 sm:p-5 transition-all duration-200 shadow-sm hover:shadow-atelier-card"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      
                      {/* Left: Garment Title & Customer Details */}
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h3 className="font-serif text-lg sm:text-xl font-medium text-atelier-espresso group-hover:text-atelier-burgundy transition-colors truncate">
                            {garmentTitle}
                          </h3>
                          <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-stone-100 text-atelier-espresso-muted border border-stone-200/60 font-medium shrink-0">
                            {category}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs sm:text-sm text-atelier-espresso-muted flex-wrap">
                          <span className="flex items-center gap-1.5 font-medium text-atelier-espresso">
                            <Users className="w-3.5 h-3.5 text-atelier-espresso-light shrink-0" />
                            <span>{customerName}</span>
                          </span>
                          <span className="text-stone-300">&bull;</span>
                          <span className="font-mono text-xs text-atelier-espresso-light">
                            {order.orderNumber}
                          </span>
                        </div>
                      </div>

                      {/* Right: Dates & Status Badge */}
                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                        <OrderStatusBadge status={order.production?.status} size="sm" />
                        
                        {(fittingDate || deadline) && (
                          <div className="flex items-center gap-2 text-xs text-atelier-espresso-muted font-light">
                            {fittingDate ? (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-atelier-taupe-dark" />
                                <span>Fitting: {formatDate(fittingDate)}</span>
                              </span>
                            ) : deadline ? (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-atelier-taupe-dark" />
                                <span>Due: {formatDate(deadline)}</span>
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>

                    </div>
                  </NavLink>
                );
              })}
            </div>
          )}

          {/* Refined Empty State */}
          {!loading && activeOrders.length === 0 && (
            <div className="py-10 sm:py-12 px-6 rounded-xl bg-atelier-ivory/50 border border-dashed border-stone-200/80 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-atelier-burgundy/10 text-atelier-burgundy mx-auto flex items-center justify-center border border-atelier-burgundy/20">
                <Scissors className="w-5 h-5" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="font-serif text-xl sm:text-2xl font-medium text-atelier-espresso">
                  Your Cutting Table is Clear
                </h3>
                <p className="text-xs sm:text-sm text-atelier-espresso-muted font-light">
                  You don't have any active garment orders yet.
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
                <NavLink
                  to="/orders/new"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-atelier-burgundy hover:bg-atelier-burgundy-dark text-atelier-ivory text-xs sm:text-sm font-medium shadow-sm transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Start New Order</span>
                </NavLink>
                <NavLink
                  to="/customers"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-stone-50 text-atelier-espresso text-xs sm:text-sm font-medium border border-stone-200 shadow-sm transition-all"
                >
                  <Users className="w-3.5 h-3.5 text-atelier-espresso-muted" />
                  <span>Browse Customers</span>
                </NavLink>
              </div>
            </div>
          )}

          {/* Completed Orders Summary Footer if completed orders exist */}
          {!loading && completedOrders.length > 0 && (
            <div className="pt-3 flex items-center justify-between text-xs text-atelier-espresso-muted border-t border-stone-200/40">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>{completedOrders.length} completed {completedOrders.length === 1 ? 'order' : 'orders'} archived</span>
              </span>
              <NavLink to="/orders?status=completed" className="text-atelier-burgundy hover:underline font-medium">
                View completed &rarr;
              </NavLink>
            </div>
          )}

        </section>

        {/* Right Column: Atelier Summary Card (approx 33% width) */}
        <aside className="lg:col-span-4 bg-atelier-canvas border border-stone-200/80 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-stone-200/60 min-h-[44px]">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-atelier-burgundy/10 text-atelier-burgundy flex items-center justify-center border border-atelier-burgundy/20">
                <Scissors className="w-3.5 h-3.5" />
              </div>
              <h3 className="font-serif text-xl font-medium text-atelier-espresso">
                Atelier Summary
              </h3>
            </div>
          </div>

          {/* Metric 1: Active Commissions */}
          <div className="space-y-1">
            <span className="text-xs uppercase tracking-wider text-atelier-espresso-muted font-medium block">
              Active Commissions
            </span>
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-3xl sm:text-4xl font-medium text-atelier-burgundy tracking-tight">
                {activeOrders.length}
              </span>
              <NavLink 
                to="/orders" 
                className="text-xs font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 rounded"
              >
                View active orders &rarr;
              </NavLink>
            </div>
          </div>

          {/* Delicate Basting Stitch Divider */}
          <div className="atelier-basting-divider h-px w-full my-3" />

          {/* Metric 2: Customers */}
          <div className="space-y-1">
            <span className="text-xs uppercase tracking-wider text-atelier-espresso-muted font-medium block">
              Customers
            </span>
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-3xl sm:text-4xl font-medium text-atelier-burgundy tracking-tight">
                {customerCount}
              </span>
              <NavLink 
                to="/customers" 
                className="text-xs font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 rounded"
              >
                Browse customers &rarr;
              </NavLink>
            </div>
          </div>

          {/* Delicate Basting Stitch Divider */}
          <div className="atelier-basting-divider h-px w-full my-3" />

          {/* Metric 3: Completed Orders */}
          <div className="space-y-1">
            <span className="text-xs uppercase tracking-wider text-atelier-espresso-muted font-medium block">
              Completed Orders
            </span>
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-3xl sm:text-4xl font-medium text-atelier-burgundy tracking-tight">
                {completedOrders.length}
              </span>
              <NavLink 
                to="/orders?status=completed" 
                className="text-xs font-medium text-atelier-burgundy hover:text-atelier-burgundy-dark underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 rounded"
              >
                View completed &rarr;
              </NavLink>
            </div>
          </div>

        </aside>

      </div>

      {/* 3. Lower Section: Full-Width Production Stages */}
      <section className="bg-white/80 border border-stone-200/70 rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
        
        <div className="flex items-center justify-between pb-3 border-b border-stone-200/50">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-atelier-espresso-muted" />
            <h3 className="font-serif text-xl font-medium text-atelier-espresso">
              Production Stages
            </h3>
          </div>
          <span className="text-xs text-atelier-espresso-muted font-mono font-medium">
            {totalOrdersText}
          </span>
        </div>

        {/* Horizontal 4-column grid on desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {statusList.map(({ key, label, count, dot }) => (
            <NavLink
              key={key}
              to={`/orders?status=${key}`}
              className="flex items-center justify-between p-3.5 rounded-xl bg-atelier-ivory/60 hover:bg-white border border-stone-200/60 hover:border-stone-300 transition-all duration-200 shadow-sm hover:shadow-atelier-card group focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-atelier-espresso group-hover:text-atelier-burgundy transition-colors">
                <span className={`w-2 h-2 rounded-full ${dot} shrink-0`} />
                <span>{label}</span>
              </span>
              <span className="font-mono text-xs text-atelier-espresso-muted px-2 py-0.5 rounded-md bg-stone-100/70 border border-stone-200/50">
                {count} {count === 1 ? 'order' : 'orders'}
              </span>
            </NavLink>
          ))}
        </div>

      </section>

    </div>
  );
}
