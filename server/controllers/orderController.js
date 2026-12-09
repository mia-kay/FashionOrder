const Order = require('../models/Order');
const OrderGroup = require('../models/OrderGroup');
const Customer = require('../models/Customer');
const { escapeRegex } = require('../utils/regex');
const {
  STATUS_VALUES,
  cloneMeasurementSnapshot,
  normalizeSpecHistoryEntries,
  normalizeRecipient,
  prepareOrderCreateData,
} = require('../utils/orderPayload');

const ORDER_POPULATE = [
  { path: 'customer' },
  { path: 'orderGroup', select: 'requestNumber title primaryCustomer' },
];

function getAuthenticatedOwnerId(req) {
  return req.user?._id || null;
}

exports.create = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const { orderGroupId } = req.body || {};
    let resolvedGroupId = null;

    if (orderGroupId) {
      const group = await OrderGroup.findOne({ _id: orderGroupId, owner: ownerId });
      if (!group) {
        return res.status(404).json({ success: false, message: 'Customer request not found' });
      }
      resolvedGroupId = group._id;
    }

    const prepared = await prepareOrderCreateData(req.body, resolvedGroupId, ownerId);
    if (prepared.error) {
      return res.status(prepared.error.status).json({
        success: false,
        message: prepared.error.message,
      });
    }

    const order = await Order.create(prepared.data);
    res.status(201).json({ success: true, data: await order.populate(ORDER_POPULATE) });
  } catch (e) {
    next(e);
  }
};

exports.list = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const { status = 'all', search } = req.query;
    const filter = { owner: ownerId };

    if (status !== 'all') {
      filter['production.status'] = status;
    }

    if (search?.trim()) {
      const safe = escapeRegex(search.trim());
      const regex = new RegExp(safe, 'i');

      const customers = await Customer.find({
        owner: ownerId,
        $or: [{ name: regex }, { phone: regex }],
      }).select('_id');

      filter.$or = [
        { orderNumber: regex },
        { 'garment.title': regex },
        { 'recipient.name': regex },
        { 'recipient.phone': regex },
        { customer: { $in: customers.map((c) => c._id) } },
      ];
    }

    const orders = await Order.find(filter).populate(ORDER_POPULATE).sort({ createdAt: -1 });
    res.json({ success: true, count: orders.length, data: orders });
  } catch (e) {
    next(e);
  }
};

exports.get = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const o = await Order.findOne({ _id: req.params.id, owner: ownerId }).populate(ORDER_POPULATE);
    if (!o) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({ success: true, data: o });
  } catch (e) {
    next(e);
  }
};

exports.update = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const o = await Order.findOne({ _id: req.params.id, owner: ownerId });
    if (!o) return res.status(404).json({ success: false, message: 'Order not found' });

    const {
      garment,
      recipient,
      measurementSnapshot,
      designReferences,
      production,
      orderNotes,
      specificationHistory,
    } = req.body;

    if (garment) {
      if (garment.title !== undefined && !garment.title.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Garment name is required',
        });
      }
      o.garment = {
        title: garment.title !== undefined ? garment.title.trim() : o.garment.title,
        category: garment.category || o.garment.category,
        description: garment.description !== undefined ? garment.description : o.garment.description,
        fabricDetails: garment.fabricDetails !== undefined ? garment.fabricDetails : o.garment.fabricDetails,
      };
    }

    if (recipient !== undefined && !o.customer) {
      const cleanRecipient = normalizeRecipient(recipient);
      if (!cleanRecipient.name) {
        return res.status(400).json({
          success: false,
          message: 'Recipient name is required when no customer profile is linked',
        });
      }
      o.recipient = cleanRecipient;
    }

    if (measurementSnapshot) {
      o.measurementSnapshot = cloneMeasurementSnapshot(measurementSnapshot);
    }
    if (designReferences) o.designReferences = designReferences;

    if (production) {
      if (production.orderDate !== undefined && production.orderDate) {
        o.production.orderDate = new Date(production.orderDate);
      }
      if (production.deadline !== undefined) o.production.deadline = production.deadline;
      if (production.fittingDate !== undefined) o.production.fittingDate = production.fittingDate;
      if (production.status && STATUS_VALUES.includes(production.status)) {
        o.production.status = production.status;
      }
    }

    if (orderNotes) o.orderNotes = orderNotes;

    if (specificationHistory) {
      const newEntries = normalizeSpecHistoryEntries(specificationHistory);
      if (newEntries.length > 0) {
        o.specificationHistory = Array.isArray(o.specificationHistory)
          ? [...o.specificationHistory, ...newEntries]
          : newEntries;
      }
    }

    await o.save();
    res.json({ success: true, data: await o.populate(ORDER_POPULATE) });
  } catch (e) {
    next(e);
  }
};

exports.status = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    if (!req.body?.status || !STATUS_VALUES.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: 'Invalid production status' });
    }
    const o = await Order.findOneAndUpdate(
      { _id: req.params.id, owner: ownerId },
      { 'production.status': req.body.status },
      { new: true }
    ).populate(ORDER_POPULATE);

    if (!o) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({ success: true, data: o });
  } catch (e) {
    next(e);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const o = await Order.findOneAndDelete({ _id: req.params.id, owner: ownerId });
    if (!o) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({ success: true, message: 'Order deleted' });
  } catch (e) {
    next(e);
  }
};
