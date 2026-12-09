const Customer = require('../models/Customer');

const STATUS_VALUES = ['preparing', 'in_progress', 'fitting_adjustments', 'completed'];

function cloneMeasurementSnapshot(source) {
  if (!source) {
    return { unit: 'inches', standard: {}, custom: [], notes: '' };
  }
  const plain = typeof source.toObject === 'function' ? source.toObject() : source;
  const defaultUnit = plain.unit || 'inches';
  return {
    unit: defaultUnit,
    standard: { ...(plain.standard || {}) },
    custom: Array.isArray(plain.custom)
      ? plain.custom.map((item) => ({
          label: item.label,
          value: item.value,
          unit: item.unit || defaultUnit,
        }))
      : [],
    notes: plain.notes || '',
  };
}

function normalizeSpecHistoryEntries(input) {
  const items = Array.isArray(input) ? input : input ? [input] : [];
  return items
    .filter((item) => item && typeof item.text === 'string' && item.text.trim())
    .map((item) => ({
      ...(item.date ? { date: new Date(item.date) } : {}),
      text: item.text.trim(),
    }));
}

function normalizeRecipient(recipient) {
  return {
    name: typeof recipient?.name === 'string' ? recipient.name.trim() : '',
    phone: typeof recipient?.phone === 'string' ? recipient.phone.trim() : '',
    notes: typeof recipient?.notes === 'string' ? recipient.notes.trim() : '',
  };
}

/**
 * Resolves and validates a child or standalone order payload.
 * Returns either { error: { status, message } } or { data }.
 */
async function prepareOrderCreateData(body, orderGroupId = null, ownerId = null) {
  if (!ownerId) {
    return {
      error: {
        status: 401,
        message: 'Authentication required',
      },
    };
  }

  const {
    customerId,
    recipient,
    garment,
    measurementSnapshot,
    designReferences,
    production,
    orderNotes,
    specificationHistory,
  } = body || {};

  const cleanRecipient = normalizeRecipient(recipient);
  const hasCustomer = Boolean(customerId);
  const hasRecipientName = Boolean(cleanRecipient.name);

  if ((!hasCustomer && !hasRecipientName) || !garment?.title?.trim()) {
    return {
      error: {
        status: 400,
        message: 'Customer or recipient name, and garment name are required',
      },
    };
  }

  let customerRef = null;
  let customerMeasurements = null;

  if (hasCustomer) {
    const customerDoc = await Customer.findOne({ _id: customerId, owner: ownerId });
    if (!customerDoc) {
      return { error: { status: 404, message: 'Customer not found' } };
    }
    customerRef = customerDoc._id;
    customerMeasurements = customerDoc.measurements;
  }

  const snapshot = cloneMeasurementSnapshot(
    measurementSnapshot || (hasCustomer ? customerMeasurements : null)
  );

  return {
    data: {
      owner: ownerId,
      orderGroup: orderGroupId || null,
      customer: customerRef,
      recipient: hasCustomer ? { name: '', phone: '', notes: '' } : cleanRecipient,
      garment: {
        title: garment.title.trim(),
        category: garment.category || 'Dress',
        description: garment.description || '',
        fabricDetails: garment.fabricDetails || '',
      },
      measurementSnapshot: snapshot,
      designReferences: designReferences || { urls: [], notes: '' },
      production: {
        orderDate: production?.orderDate ? new Date(production.orderDate) : new Date(),
        deadline: production?.deadline || null,
        fittingDate: production?.fittingDate || null,
        status: STATUS_VALUES.includes(production?.status) ? production.status : 'preparing',
      },
      orderNotes: orderNotes || [],
      specificationHistory: normalizeSpecHistoryEntries(specificationHistory),
    },
  };
}

module.exports = {
  STATUS_VALUES,
  cloneMeasurementSnapshot,
  normalizeSpecHistoryEntries,
  normalizeRecipient,
  prepareOrderCreateData,
};
