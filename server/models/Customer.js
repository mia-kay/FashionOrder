const mongoose = require('mongoose');

const customMeasurementSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['inches', 'cm'], default: 'inches' },
  },
  { _id: true }
);

const customerSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    measurements: {
      unit: { type: String, enum: ['inches', 'cm'], default: 'inches' },
      standard: {
        bust: { type: Number, default: null },
        waist: { type: Number, default: null },
        hips: { type: Number, default: null },
        shoulderWidth: { type: Number, default: null },
        sleeveLength: { type: Number, default: null },
        fullLength: { type: Number, default: null },
        inseam: { type: Number, default: null },
        neck: { type: Number, default: null },
      },
      custom: [customMeasurementSchema],
      notes: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

customerSchema.index({ owner: 1, name: 1, phone: 1 });

module.exports = mongoose.model('Customer', customerSchema);
