import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import Button from '../components/common/Button';
import CustomerFormModal from '../components/customers/CustomerFormModal';
import { customerService } from '../services/customerService';
import { createBlankCustomer } from '../utils/customerHelpers';
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Phone,
  Mail,
  ArrowRight,
  X,
  Users,
} from 'lucide-react';

export default function Customers() {
  const [list, setList] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await customerService.list(search);
      setList(res.data || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  const handleOpenNew = () => {
    setEditing(createBlankCustomer());
  };

  const handleOpenEdit = (customer) => {
    setEditing(customer);
  };

  const handleDelete = async (customer) => {
    if (
      confirm(
        `Delete customer profile for ${customer.name}? This will only succeed if they have no garment orders.`
      )
    ) {
      try {
        await customerService.remove(customer._id);
        setError('');
        await load();
      } catch (err) {
        setError(err.message || 'Failed to delete customer');
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Minimal Header: Eyebrow & Primary Action */}
      <header className="flex items-center justify-between gap-4 pb-6 border-b border-stone-200/70">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-atelier-sand/60 text-atelier-burgundy text-xs font-medium tracking-wider uppercase border border-stone-200/60">
          <span className="w-1.5 h-1.5 rounded-full bg-atelier-burgundy" />
          <span>CUSTOMER PROFILES</span>
        </div>

        <Button
          icon={Plus}
          onClick={handleOpenNew}
          className="rounded-full"
        >
          Add Customer
        </Button>
      </header>

      {/* Warm Translucent Glass Search Bar */}
      <div className="atelier-glass-search relative flex items-center rounded-2xl px-4 py-1">
        <Search
          aria-hidden="true"
          className="w-4 h-4 text-atelier-espresso-muted shrink-0"
        />
        <input
          type="search"
          aria-label="Search customers"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customers by name, phone number, or email..."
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
              className="animate-pulse h-28 rounded-2xl bg-white/60 border border-stone-200/60"
            />
          ))}
        </div>
      )}

      {/* Simplified Directory Cards */}
      {!loading && list.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((c) => (
            <div
              key={c._id}
              className="group bg-white/80 hover:bg-white border border-stone-200/70 hover:border-stone-300/90 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-atelier-card transition-all duration-200 flex items-start justify-between gap-4"
            >
              <NavLink
                to={`/customers/${c._id}`}
                className="flex-1 min-w-0 space-y-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 rounded-lg"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-medium text-atelier-espresso group-hover:text-atelier-burgundy transition-colors truncate">
                    {c.name}
                  </h2>
                </div>

                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2 text-atelier-espresso">
                    <Phone className="w-3.5 h-3.5 text-atelier-espresso-muted shrink-0" />
                    <span className="truncate">{c.phone}</span>
                  </p>

                  {c.email && (
                    <p className="flex items-center gap-2 text-atelier-espresso-muted">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{c.email}</span>
                    </p>
                  )}
                </div>

                <div className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-atelier-burgundy group-hover:text-atelier-burgundy-dark">
                  <span>View Profile</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </NavLink>

              {/* Sibling Management Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(c)}
                  title={`Edit ${c.name}`}
                  aria-label={`Edit ${c.name}`}
                  className="p-2.5 rounded-xl text-atelier-espresso-muted hover:text-atelier-espresso hover:bg-atelier-sand/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  title={`Delete ${c.name}`}
                  aria-label={`Delete ${c.name}`}
                  className="p-2.5 rounded-xl text-atelier-espresso-muted hover:text-atelier-rose hover:bg-atelier-rose-soft transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && list.length === 0 && !error && (
        <div className="py-12 px-6 rounded-2xl bg-white/70 border border-dashed border-stone-200/80 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-atelier-burgundy/10 text-atelier-burgundy mx-auto flex items-center justify-center border border-atelier-burgundy/20">
            <Users className="w-5 h-5" />
          </div>
          <p className="font-serif text-xl text-atelier-espresso">
            {search ? 'No matching customers found' : 'No customer profiles yet'}
          </p>
          <p className="text-sm text-atelier-espresso-muted font-light max-w-md mx-auto">
            {search
              ? 'Try searching by a different name, phone number, or email address.'
              : 'Add your first customer to keep contact details and measurements organised.'}
          </p>
        </div>
      )}

      {/* Shared Add / Edit Customer Modal */}
      {editing && (
        <CustomerFormModal
          initialCustomer={editing}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
