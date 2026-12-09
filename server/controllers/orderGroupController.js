const OrderGroup = require('../models/OrderGroup');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const { prepareOrderCreateData } = require('../utils/orderPayload');

const ORDER_POPULATE = [
  { path: 'customer' },
  { path: 'orderGroup', select: 'requestNumber title primaryCustomer' },
];

function getAuthenticatedOwnerId(req) {
  return req.user?._id || null;
}

function summarizeOrders(orders) {
  const statusCounts = {
    preparing: 0,
    in_progress: 0,
    fitting_adjustments: 0,
    completed: 0,
  };
  for (const order of orders) {
    const status = order?.production?.status;
    if (status && Object.prototype.hasOwnProperty.call(statusCounts, status)) {
      statusCounts[status]++;
    }
  }
  return {
    garmentCount: orders.length,
    statusCounts,
  };
}

exports.list = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const filter = { owner: ownerId };
    if (req.query.customerId) {
      filter.primaryCustomer = req.query.customerId;
    }

    const groups = await OrderGroup.find(filter)
      .populate('primaryCustomer')
      .sort({ createdAt: -1 });

    const groupIds = groups.map((g) => g._id);
    const childOrders =
      groupIds.length > 0
        ? await Order.find({ orderGroup: { $in: groupIds }, owner: ownerId }).select(
            'orderGroup production.status'
          )
        : [];

    const ordersByGroup = new Map();
    for (const order of childOrders) {
      const gid = String(order.orderGroup);
      if (!ordersByGroup.has(gid)) ordersByGroup.set(gid, []);
      ordersByGroup.get(gid).push(order);
    }

    const enriched = groups.map((group) => {
      const plain = typeof group.toObject === 'function' ? group.toObject() : { ...group };
      const children = ordersByGroup.get(String(plain._id)) || [];
      return {
        ...plain,
        ...summarizeOrders(children),
      };
    });

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (e) {
    next(e);
  }
};

exports.get = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const group = await OrderGroup.findOne({ _id: req.params.id, owner: ownerId }).populate(
      'primaryCustomer'
    );
    if (!group) {
      return res.status(404).json({ success: false, message: 'Customer request not found' });
    }

    const orders = await Order.find({ orderGroup: group._id, owner: ownerId })
      .populate(ORDER_POPULATE)
      .sort({ createdAt: 1 });

    const plain = typeof group.toObject === 'function' ? group.toObject() : { ...group };
    res.json({
      success: true,
      data: {
        ...plain,
        ...summarizeOrders(orders),
        orders,
      },
    });
  } catch (e) {
    next(e);
  }
};

exports.create = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const { primaryCustomerId, title, notes, orders } = req.body || {};

    if (!primaryCustomerId || !title?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Primary customer and request title are required',
      });
    }

    if (!Array.isArray(orders) || orders.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one garment order is required for a customer request',
      });
    }

    const primaryCustomer = await Customer.findOne({ _id: primaryCustomerId, owner: ownerId });
    if (!primaryCustomer) {
      return res.status(404).json({ success: false, message: 'Primary customer not found' });
    }

    // Prepare and validate every child order before persisting anything
    const preparedChildren = [];
    for (const item of orders) {
      const prepared = await prepareOrderCreateData(item, null, ownerId);
      if (prepared.error) {
        return res.status(prepared.error.status).json({
          success: false,
          message: prepared.error.message,
        });
      }
      preparedChildren.push(prepared.data);
    }

    const group = await OrderGroup.create({
      owner: ownerId,
      primaryCustomer: primaryCustomer._id,
      title: title.trim(),
      notes: typeof notes === 'string' ? notes.trim() : '',
    });

    const createdOrders = [];
    try {
      for (const childData of preparedChildren) {
        const order = await Order.create({ ...childData, owner: ownerId, orderGroup: group._id });
        createdOrders.push(await order.populate(ORDER_POPULATE));
      }
    } catch (err) {
      // Roll back partially created child orders and group if a failure occurs
      for (const created of createdOrders) {
        await Order.findOneAndDelete({ _id: created._id, owner: ownerId }).catch(() => {});
      }
      await OrderGroup.findOneAndDelete({ _id: group._id, owner: ownerId }).catch(() => {});
      throw err;
    }

    const populatedGroup = await group.populate('primaryCustomer');
    const plainGroup =
      typeof populatedGroup.toObject === 'function'
        ? populatedGroup.toObject()
        : { ...populatedGroup };

    res.status(201).json({
      success: true,
      data: {
        ...plainGroup,
        ...summarizeOrders(createdOrders),
        orders: createdOrders,
      },
    });
  } catch (e) {
    next(e);
  }
};

exports.addOrder = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const group = await OrderGroup.findOne({ _id: req.params.id, owner: ownerId });
    if (!group) {
      return res.status(404).json({ success: false, message: 'Customer request not found' });
    }

    const prepared = await prepareOrderCreateData(req.body, group._id, ownerId);
    if (prepared.error) {
      return res.status(prepared.error.status).json({
        success: false,
        message: prepared.error.message,
      });
    }

    const order = await Order.create({ ...prepared.data, owner: ownerId });
    res.status(201).json({ success: true, data: await order.populate(ORDER_POPULATE) });
  } catch (e) {
    next(e);
  }
};

exports.update = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const group = await OrderGroup.findOne({ _id: req.params.id, owner: ownerId });
    if (!group) {
      return res.status(404).json({ success: false, message: 'Customer request not found' });
    }

    const { title, notes } = req.body || {};
    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({ success: false, message: 'Request title is required' });
      }
      group.title = title.trim();
    }
    if (notes !== undefined) {
      group.notes = typeof notes === 'string' ? notes.trim() : '';
    }

    await group.save();
    res.json({ success: true, data: await group.populate('primaryCustomer') });
  } catch (e) {
    next(e);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const ownerId = getAuthenticatedOwnerId(req);
    if (!ownerId) return res.status(401).json({ success: false, message: 'Authentication required' });

    const existing = await OrderGroup.findOne({ _id: req.params.id, owner: ownerId });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Customer request not found' });
    }

    const childCount = await Order.countDocuments({ orderGroup: existing._id, owner: ownerId });
    if (childCount > 0) {
      return res.status(409).json({
        success: false,
        message:
          'This customer request still contains garment orders. Delete those garments before deleting the request.',
      });
    }

    const group = await OrderGroup.findOneAndDelete({ _id: existing._id, owner: ownerId });
    if (!group) {
      return res.status(404).json({ success: false, message: 'Customer request not found' });
    }

    res.json({ success: true, message: 'Customer request deleted' });
  } catch (e) {
    next(e);
  }
};
