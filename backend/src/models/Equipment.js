const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Equipment name is required.'], trim: true },
    category: { type: String, required: [true, 'Choose a category.'], trim: true },
    lab: { type: String, required: [true, 'Laboratory is required.'], trim: true },
    location: { type: String, trim: true, default: '' },
    totalQty: { type: Number, required: true, min: [0, 'Total quantity cannot be negative.'] },
    availableQty: { type: Number, required: true, min: [0, 'Available quantity cannot be negative.'] },
    damagedQty: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['Available', 'Unavailable', 'Damaged', 'Under Maintenance'],
      default: 'Available',
    },
    description: { type: String, trim: true, default: '' },
    image: { type: String, default: '' },
    manual: { type: String, default: '' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Shown on cards: becomes "Out of Stock" when nothing is left to borrow
equipmentSchema.virtual('displayStatus').get(function () {
  return this.status === 'Available' && this.availableQty === 0 ? 'Out of Stock' : this.status;
});

equipmentSchema.pre('validate', function (next) {
  if (this.availableQty > this.totalQty) {
    this.invalidate('availableQty', 'Available quantity cannot be more than total quantity.');
  }
  next();
});

module.exports = mongoose.model('Equipment', equipmentSchema, 'equipment');
