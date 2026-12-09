export const VALID_ORDER_STATUSES = [
  'preparing',
  'in_progress',
  'fitting_adjustments',
  'completed',
];

export function resolveOrderStatusFilter(statusParam) {
  if (typeof statusParam !== 'string') return 'all';
  const normalized = statusParam.trim();
  return VALID_ORDER_STATUSES.includes(normalized) ? normalized : 'all';
}

export function buildStatusSearchParams(currentParams, nextStatus) {
  const next = new URLSearchParams(currentParams);
  const resolved = resolveOrderStatusFilter(nextStatus);
  if (resolved === 'all') {
    next.delete('status');
  } else {
    next.set('status', resolved);
  }
  return next;
}

export const GARMENT_CATEGORIES = [
  'Dress',
  'Suit',
  'Skirt',
  'Trousers',
  'Blouse',
  'Traditional/Ceremonial',
  'Other',
];

export function toDateInputValue(dateString) {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

export function getTodayDateInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getEffectiveOrderDate(order) {
  return order?.production?.orderDate || order?.createdAt || null;
}

export function isValidReferenceUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function cleanDesignReferenceUrls(urls) {
  if (!Array.isArray(urls)) return [];
  return urls
    .filter((entry) => entry && typeof entry.url === 'string' && entry.url.trim())
    .map((entry) => ({
      ...(entry._id ? { _id: entry._id } : {}),
      label: typeof entry.label === 'string' ? entry.label.trim() : '',
      url: entry.url.trim(),
    }));
}

export function cleanMeasurementSnapshot(snapshot) {
  const defaultUnit = snapshot?.unit || 'inches';
  const cleanedCustom = (snapshot?.custom || [])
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
    unit: defaultUnit,
    standard: { ...(snapshot?.standard || {}) },
    custom: cleanedCustom,
    notes: typeof snapshot?.notes === 'string' ? snapshot.notes.trim() : '',
  };
}

export function createSpecificationChangeEntry(text, date = new Date()) {
  if (typeof text !== 'string' || !text.trim()) return null;
  return {
    date,
    text: text.trim(),
  };
}

export function getOrderRecipientInfo(order) {
  if (order?.customer && typeof order.customer === 'object' && order.customer.name) {
    return {
      name: order.customer.name,
      phone: order.customer.phone || '',
      email: order.customer.email || '',
      notes: order.customer.notes || '',
      customerId: order.customer._id || null,
      isLinkedCustomer: true,
    };
  }

  if (order?.recipient?.name && order.recipient.name.trim()) {
    return {
      name: order.recipient.name.trim(),
      phone: order.recipient.phone || '',
      email: '',
      notes: order.recipient.notes || '',
      customerId: null,
      isLinkedCustomer: false,
    };
  }

  return {
    name: 'Unassigned Customer',
    phone: '',
    email: '',
    notes: '',
    customerId: null,
    isLinkedCustomer: false,
  };
}

export function getOrderGroupRef(order) {
  const group = order?.orderGroup;
  if (group && typeof group === 'object' && group._id) {
    return {
      _id: group._id,
      title: group.title || 'Customer Request',
      requestNumber: group.requestNumber || '',
    };
  }
  return null;
}

export function buildGarmentOrderPayload(item, selectedCustomerMap = {}) {
  const isLinked = item?.recipientMode !== 'recipient';
  const linkedCustomerId = isLinked ? item?.customerId || '' : '';
  const linkedCustomer = linkedCustomerId ? selectedCustomerMap[linkedCustomerId] : null;

  const snapshotSource = isLinked
    ? item?.measurementSnapshot || linkedCustomer?.measurements || { unit: 'inches', standard: {}, custom: [], notes: '' }
    : item?.measurementSnapshot || { unit: 'inches', standard: {}, custom: [], notes: '' };

  const specEntry = createSpecificationChangeEntry(item?.initialSpecNote);

  return {
    ...(linkedCustomerId
      ? { customerId: linkedCustomerId }
      : {
          recipient: {
            name: item?.recipient?.name?.trim() || '',
            phone: item?.recipient?.phone?.trim() || '',
            notes: item?.recipient?.notes?.trim() || '',
          },
        }),
    garment: {
      title: item?.garment?.title?.trim() || '',
      category: item?.garment?.category || 'Dress',
      description: item?.garment?.description?.trim() || '',
      fabricDetails: item?.garment?.fabricDetails?.trim() || '',
    },
    measurementSnapshot: cleanMeasurementSnapshot(snapshotSource),
    designReferences: {
      urls: cleanDesignReferenceUrls(item?.refs),
      notes: item?.designNotes?.trim() || '',
    },
    production: {
      orderDate: item?.orderDate || null,
      fittingDate: item?.fittingDate || null,
      deadline: item?.deadline || null,
      status: item?.status || 'preparing',
    },
    specificationHistory: specEntry ? [specEntry] : [],
  };
}

export function createBlankGarmentEntry(defaultOrderDate = getTodayDateInputValue()) {
  return {
    recipientMode: 'primary',
    customerId: '',
    recipient: { name: '', phone: '', notes: '' },
    garment: {
      title: '',
      category: 'Dress',
      description: '',
      fabricDetails: '',
    },
    measurementSnapshot: {
      unit: 'inches',
      standard: {},
      custom: [],
      notes: '',
    },
    refs: [{ label: '', url: '' }],
    designNotes: '',
    orderDate: defaultOrderDate,
    fittingDate: '',
    deadline: '',
    status: 'preparing',
    initialSpecNote: '',
  };
}

export function validateGarmentEntry(item, primaryCustomerId, indexLabel = 'Garment') {
  if (!item?.garment?.title?.trim()) {
    return `${indexLabel}: Garment name is required.`;
  }

  const mode = item?.recipientMode || 'primary';
  if (mode === 'primary' && !primaryCustomerId) {
    return `${indexLabel}: Please select a customer first.`;
  }
  if (mode === 'customer' && !item?.customerId) {
    return `${indexLabel}: Please choose a customer profile for this garment.`;
  }
  if (mode === 'recipient' && !item?.recipient?.name?.trim()) {
    return `${indexLabel}: Please enter the recipient's name.`;
  }

  const refs = cleanDesignReferenceUrls(item?.refs);
  if (refs.some((r) => !isValidReferenceUrl(r.url))) {
    return `${indexLabel}: Design reference links must start with http:// or https://.`;
  }

  return '';
}
