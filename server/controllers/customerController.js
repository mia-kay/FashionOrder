const Customer = require('../models/Customer');
const { escapeRegex } = require('../utils/regex');

function getAuthenticatedOwnerId(req) {
  return req.user?._id || null;
}

function buildCustomerWritePayload(body = {}, isCreate = false) {
  const payload = {};

  if (isCreate || body.name !== undefined) payload.name = body.name;
  if (isCreate || body.phone !== undefined) payload.phone = body.phone;
  if (isCreate || body.email !== undefined) payload.email = body.email ?? '';
  if (isCreate || body.notes !== undefined) payload.notes = body.notes ?? '';

  if (body.measurements !== undefined) {
    const m = body.measurements || {};
    const cleanMeasurements = {};
    if (m.unit !== undefined) cleanMeasurements.unit = m.unit;
    if (m.standard !== undefined) cleanMeasurements.standard = m.standard;
    if (m.custom !== undefined) cleanMeasurements.custom = m.custom;
    if (m.notes !== undefined) cleanMeasurements.notes = m.notes;
    payload.measurements = cleanMeasurements;
  }

  return payload;
}

exports.list = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const { search } = req.query;
    const filter = { owner: ownerId };
    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      const regex = new RegExp(safe, 'i');
      filter.$or = [{ name: regex }, { phone: regex }, { email: regex }];
    }

    const customers = await Customer.find(filter).sort({ name: 1 });
    res.json({ success: true, count: customers.length, data: customers });
  } catch (e) {
    next(e);
  }
};

exports.get = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const c = await Customer.findOne({ _id: req.params.id, owner: ownerId });
    if (!c) return res.status(404).json({ success: false, message: 'Customer not found' });
    res.json({ success: true, data: c });
  } catch (e) {
    next(e);
  }
};

exports.create = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const { name, phone } = req.body || {};
    if (!name?.trim() || !phone?.trim()) {
      return res.status(400).json({ success: false, message: 'Customer name and phone are required' });
    }

    const data = buildCustomerWritePayload(req.body, true);
    data.owner = ownerId;

    const c = await Customer.create(data);
    res.status(201).json({ success: true, data: c });
  } catch (e) {
    next(e);
  }
};

exports.update = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const data = buildCustomerWritePayload(req.body, false);

    const c = await Customer.findOneAndUpdate(
      { _id: req.params.id, owner: ownerId },
      data,
      {
        new: true,
        runValidators: true,
      }
    );
    if (!c) return res.status(404).json({ success: false, message: 'Customer not found' });
    res.json({ success: true, data: c });
  } catch (e) {
    next(e);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const mongoose = require('mongoose');
    const Order = require('../models/Order');
    const OrderGroup = require('../models/OrderGroup');

    const existing = await Customer.findOne({ _id: req.params.id, owner: ownerId });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const count = await Order.countDocuments({ customer: existing._id, owner: ownerId });
    if (count) {
      return res.status(409).json({
        success: false,
        message: 'This customer has garment orders. Delete or reassign those orders before deleting the customer.',
      });
    }

    const canQueryGroups =
      mongoose.connection?.readyState === 1 ||
      OrderGroup.countDocuments !== mongoose.Model.countDocuments;
    const groupCount = canQueryGroups
      ? await OrderGroup.countDocuments({ primaryCustomer: existing._id, owner: ownerId })
      : 0;
    if (groupCount) {
      return res.status(409).json({
        success: false,
        message:
          'This customer is linked to customer requests. Delete those requests before deleting the customer.',
      });
    }

    const c = await Customer.findOneAndDelete({ _id: existing._id, owner: ownerId });
    if (!c) return res.status(404).json({ success: false, message: 'Customer not found' });
    res.json({ success: true, message: 'Customer deleted' });
  } catch (e) {
    next(e);
  }
};
