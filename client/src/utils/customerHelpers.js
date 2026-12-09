export const STANDARD_MEASUREMENT_FIELDS = [
  ['bust', 'Bust / Chest'],
  ['waist', 'Waist'],
  ['hips', 'Hips'],
  ['shoulderWidth', 'Shoulder Width'],
  ['sleeveLength', 'Sleeve Length'],
  ['fullLength', 'Full Length'],
  ['inseam', 'Inseam'],
  ['neck', 'Neck'],
];

export function createBlankCustomer() {
  return {
    name: '',
    phone: '',
    email: '',
    notes: '',
    measurements: {
      unit: 'inches',
      standard: {},
      custom: [],
      notes: '',
    },
  };
}

export function customerToFormState(customer) {
  if (!customer) return createBlankCustomer();
  const defaultUnit = customer.measurements?.unit || 'inches';
  return {
    _id: customer._id,
    name: customer.name || '',
    phone: customer.phone || '',
    email: customer.email || '',
    notes: customer.notes || '',
    measurements: {
      unit: defaultUnit,
      standard: { ...(customer.measurements?.standard || {}) },
      custom: Array.isArray(customer.measurements?.custom)
        ? customer.measurements.custom.map((c) => ({
            _id: c._id,
            label: c.label || '',
            value: c.value ?? '',
            unit: c.unit || defaultUnit,
          }))
        : [],
      notes: customer.measurements?.notes || '',
    },
  };
}

export function validateCustomerForm(formState) {
  if (!formState?.name?.trim() || !formState?.phone?.trim()) {
    return 'Name and phone number are required.';
  }
  return '';
}

export function buildCustomerPayload(formState) {
  const defaultUnit = formState?.measurements?.unit || 'inches';
  const cleanedCustom = (formState?.measurements?.custom || [])
    .filter(
      (c) =>
        c?.label &&
        String(c.label).trim() &&
        c.value !== '' &&
        c.value !== null &&
        c.value !== undefined &&
        !isNaN(Number(c.value))
    )
    .map((c) => ({
      ...(c._id ? { _id: c._id } : {}),
      label: String(c.label).trim(),
      value: Number(c.value),
      unit: c.unit || defaultUnit,
    }));

  return {
    name: formState.name.trim(),
    phone: formState.phone.trim(),
    email: formState.email?.trim() || '',
    notes: formState.notes?.trim() || '',
    measurements: {
      unit: defaultUnit,
      standard: formState.measurements?.standard || {},
      custom: cleanedCustom,
      notes: formState.measurements?.notes?.trim() || '',
    },
  };
}

export function filterOrdersForCustomer(orders, customerId) {
  if (!Array.isArray(orders) || !customerId) return [];
  const targetId = String(customerId);
  return orders.filter((order) => {
    const ref = order?.customer?._id ?? order?.customer;
    return ref != null && String(ref) === targetId;
  });
}
