const mongoose = require('mongoose');

const orderGroupSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestNumber: { type: String, unique: true },
    primaryCustomer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

orderGroupSchema.pre('validate', async function () {
  if (this.isNew && !this.requestNumber) {
    let candidate;
    let exists = true;
    let attempts = 0;

    const isConnected = mongoose.connection && mongoose.connection.readyState === 1;

    while (exists && attempts < 10) {
      attempts++;
      candidate = `REQ-${Math.floor(1000 + Math.random() * 9000)}`;

      if (isConnected && this.constructor && typeof this.constructor.findOne === 'function') {
        try {
          const found = await this.constructor.findOne({ requestNumber: candidate }).lean();
          if (!found) exists = false;
        } catch {
          exists = false;
        }
      } else {
        exists = false;
      }
    }

    if (exists) {
      candidate = `REQ-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
    }

    this.requestNumber = candidate;
  }
});

orderGroupSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('OrderGroup', orderGroupSchema);
