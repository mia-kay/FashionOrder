const mongoose = require('mongoose');

const customMeasurementSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['inches', 'cm'], default: 'inches' },
  },
  { _id: true }
);

const referenceSchema = new mongoose.Schema(
  {
    label: { type: String, default: '', trim: true },
    url: { type: String, required: true, trim: true },
  },
  { _id: true }
);

const noteSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    text: { type: String, required: true, trim: true },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderNumber: { type: String, unique: true },
    orderGroup: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrderGroup',
      default: null,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    recipient: {
      name: { type: String, default: '', trim: true },
      phone: { type: String, default: '', trim: true },
      notes: { type: String, default: '', trim: true },
    },
    garment: {
      title: { type: String, required: true, trim: true },
      category: {
        type: String,
        enum: ['Dress', 'Suit', 'Skirt', 'Trousers', 'Blouse', 'Traditional/Ceremonial', 'Other'],
        default: 'Dress',
      },
      description: { type: String, default: '' },
      fabricDetails: { type: String, default: '' },
    },
    measurementSnapshot: {
      unit: { type: String, enum: ['inches', 'cm'], default: 'inches' },
      standard: {
        bust: Number,
        waist: Number,
        hips: Number,
        shoulderWidth: Number,
        sleeveLength: Number,
        fullLength: Number,
        inseam: Number,
        neck: Number,
      },
      custom: [customMeasurementSchema],
      notes: { type: String, default: '' },
    },
    designReferences: {
      urls: [referenceSchema],
      notes: { type: String, default: '' },
    },
    production: {
      orderDate: { type: Date, default: Date.now },
      deadline: { type: Date },
      fittingDate: { type: Date, default: null },
      status: {
        type: String,
        enum: ['preparing', 'in_progress', 'fitting_adjustments', 'completed'],
        default: 'preparing',
      },
    },
    orderNotes: [noteSchema],
    specificationHistory: [
      {
        date: { type: Date, default: Date.now },
        text: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

orderSchema.pre('validate', async function () {
  if (!this.customer && !this.recipient?.name?.trim()) {
    this.invalidate('customer', 'Either a customer profile or a recipient name is required');
  }

  if (this.isNew && !this.orderNumber) {
    let candidate;
    let exists = true;
    let attempts = 0;

    const isConnected = mongoose.connection && mongoose.connection.readyState === 1;

    while (exists && attempts < 10) {
      attempts++;
      candidate = `FO-${Math.floor(1000 + Math.random() * 9000)}`;

      if (isConnected && this.constructor && typeof this.constructor.findOne === 'function') {
        try {
          const found = await this.constructor.findOne({ orderNumber: candidate }).lean();
          if (!found) exists = false;
        } catch {
          exists = false;
        }
      } else {
        exists = false;
      }
    }

    // Fallback if all 10 4-digit attempts collide
    if (exists) {
      candidate = `FO-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
    }

    this.orderNumber = candidate;
  }
});

orderSchema.index({ owner: 1, createdAt: -1 });
orderSchema.index({ owner: 1, 'production.status': 1 });

module.exports = mongoose.model('Order', orderSchema);
