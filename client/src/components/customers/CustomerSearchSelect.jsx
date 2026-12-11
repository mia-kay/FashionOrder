import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { filterCustomersByQuery } from '../../utils/customerHelpers';

export default function CustomerSearchSelect({
  customers = [],
  value = '',
  onChange,
  id,
  label = 'Select Customer *',
  placeholder = 'Search customer by name or phone...',
  required = false,
  disabled = false,
  compact = false,
  helperText = '',
  className = '',
}) {
  const generatedId = useId();
  const inputId = id || `customer-search-${generatedId}`;
  const listboxId = `${inputId}-listbox`;

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const optionRefs = useRef([]);
  const skipNextEmptySyncRef = useRef(false);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c._id === value) || null,
    [customers, value]
  );

  const [inputValue, setInputValue] = useState(selectedCustomer?.name || '');
  const [isOpen, setIsOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  // Sync display text when `value` or loaded `customers` changes externally (e.g. URL preselection)
  useEffect(() => {
    if (selectedCustomer) {
      setInputValue(selectedCustomer.name || '');
      setIsFiltering(false);
      return;
    }

    if (!value) {
      if (skipNextEmptySyncRef.current) {
        skipNextEmptySyncRef.current = false;
        return;
      }
      setInputValue('');
      setIsFiltering(false);
    }
  }, [selectedCustomer, value]);

  // Close dropdown on outside click/tap
  useEffect(() => {
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const activeQuery = isFiltering ? inputValue : '';
  const filteredCustomers = useMemo(
    () => filterCustomersByQuery(customers, activeQuery),
    [customers, activeQuery]
  );

  // Keep highlighted option visible when navigating via keyboard
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && optionRefs.current[highlightedIndex]) {
      optionRefs.current[highlightedIndex].scrollIntoView({
        block: 'nearest',
      });
    }
  }, [isOpen, highlightedIndex]);

  const selectCustomer = (customer) => {
    if (!customer) return;
    setInputValue(customer.name || '');
    setIsFiltering(false);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onChange(customer._id);
  };

  const handleClear = () => {
    skipNextEmptySyncRef.current = false;
    setInputValue('');
    setIsFiltering(false);
    setIsOpen(true);
    setHighlightedIndex(filteredCustomers.length > 0 ? 0 : -1);
    if (value) {
      onChange('');
    }
    inputRef.current?.focus();
  };

  const handleInputChange = (e) => {
    const nextValue = e.target.value;
    setInputValue(nextValue);
    setIsFiltering(true);
    setIsOpen(true);
    setHighlightedIndex(0);

    if (value && nextValue !== selectedCustomer?.name) {
      skipNextEmptySyncRef.current = true;
      onChange('');
    }
  };

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    const currentIndex = selectedCustomer
      ? filteredCustomers.findIndex((c) => c._id === selectedCustomer._id)
      : 0;
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(filteredCustomers.length > 0 ? 0 : -1);
        return;
      }
      if (filteredCustomers.length === 0) return;
      setHighlightedIndex((prev) =>
        prev < filteredCustomers.length - 1 ? prev + 1 : 0
      );
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(
          filteredCustomers.length > 0 ? filteredCustomers.length - 1 : -1
        );
        return;
      }
      if (filteredCustomers.length === 0) return;
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredCustomers.length - 1
      );
      return;
    }

    if (e.key === 'Enter' && isOpen) {
      e.preventDefault();
      if (highlightedIndex >= 0 && filteredCustomers[highlightedIndex]) {
        selectCustomer(filteredCustomers[highlightedIndex]);
      }
      return;
    }

    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (e.key === 'Tab') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const toggleDropdown = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        inputRef.current?.focus();
        const currentIndex = selectedCustomer
          ? filteredCustomers.findIndex((c) => c._id === selectedCustomer._id)
          : 0;
        setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
      } else {
        setHighlightedIndex(-1);
      }
      return next;
    });
  };

  const hasClearableContent = Boolean(inputValue || value);
  const inputSpacingClass = compact
    ? 'py-2.5 pl-9 pr-16 rounded-lg text-sm'
    : 'py-3 pl-10 pr-16 rounded-xl text-base sm:text-sm';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-atelier-espresso"
      >
        {label}
      </label>

      <div className="relative mt-1">
        <Search
          aria-hidden="true"
          className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${
            isOpen ? 'text-atelier-burgundy' : 'text-atelier-espresso/45'
          }`}
        />

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={
            isOpen &&
            highlightedIndex >= 0 &&
            filteredCustomers[highlightedIndex]
              ? `${listboxId}-option-${highlightedIndex}`
              : undefined
          }
          aria-required={required}
          autoComplete="off"
          disabled={disabled}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full border border-atelier-taupe/40 bg-white text-atelier-espresso placeholder:text-atelier-espresso/45 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30 focus:border-atelier-burgundy/60 disabled:bg-atelier-cream disabled:cursor-not-allowed ${inputSpacingClass}`}
        />

        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {hasClearableContent && !disabled && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              aria-label="Clear customer selection"
              title="Clear customer selection"
              className="p-1.5 rounded-md text-atelier-espresso/55 hover:text-atelier-burgundy hover:bg-atelier-sand/70 focus:outline-none focus:ring-2 focus:ring-atelier-burgundy/30"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleDropdown}
            aria-label={isOpen ? 'Close customer list' : 'Open customer list'}
            className="p-1.5 rounded-md text-atelier-espresso/55 hover:text-atelier-espresso hover:bg-atelier-sand/60 disabled:opacity-40"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {isOpen && (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Matching customers"
            className="absolute z-30 left-0 right-0 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-atelier-taupe/50 bg-atelier-ivory shadow-lg py-1"
          >
            {customers.length === 0 ? (
              <div className="px-3.5 py-3 text-sm text-atelier-espresso/70">
                No customer profiles available yet.
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="px-3.5 py-3 text-sm text-atelier-espresso/75 space-y-2">
                <p>
                  No customers match{' '}
                  <span className="font-medium text-atelier-espresso">
                    "{inputValue.trim()}"
                  </span>
                  .
                </p>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleClear}
                  className="text-xs font-medium text-atelier-burgundy hover:underline focus:outline-none focus:underline"
                >
                  Clear search to show all customers
                </button>
              </div>
            ) : (
              filteredCustomers.map((customer, index) => {
                const isSelected = customer._id === value;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={customer._id}
                    ref={(el) => {
                      optionRefs.current[index] = el;
                    }}
                    id={`${listboxId}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectCustomer(customer)}
                    className={`w-full text-left px-3.5 py-2.5 min-h-[44px] flex items-center justify-between gap-3 transition-colors ${
                      isHighlighted
                        ? 'bg-atelier-sand text-atelier-espresso'
                        : isSelected
                          ? 'bg-atelier-burgundy/8 text-atelier-espresso'
                          : 'text-atelier-espresso hover:bg-atelier-sand/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">
                        {customer.name}
                      </p>
                      <p className="text-xs text-atelier-espresso/65 truncate">
                        {customer.phone}
                        {customer.email ? ` • ${customer.email}` : ''}
                      </p>
                    </div>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="w-4 h-4 shrink-0 text-atelier-burgundy"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {selectedCustomer ? (
        <p className="mt-1.5 text-xs text-atelier-espresso/70">
          Selected:{' '}
          <span className="font-medium text-atelier-burgundy">
            {selectedCustomer.name}
          </span>
          {selectedCustomer.phone ? ` • ${selectedCustomer.phone}` : ''}
          {selectedCustomer.email ? ` • ${selectedCustomer.email}` : ''}
        </p>
      ) : !isOpen && inputValue.trim() ? (
        <p className="mt-1.5 text-xs text-atelier-burgundy">
          Choose a matching customer from the list to confirm selection.
        </p>
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-atelier-espresso/65">{helperText}</p>
      ) : null}
    </div>
  );
}
