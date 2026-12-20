const mongoose = require('mongoose');
const { todayUTC } = require('../utils/dates');

const requestSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    borrowDate: { type: Date, required: true },
    returnDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Issued', 'Returned', 'Cancelled'],
      default: 'Pending',
    },
    rejectReason: { type: String, default: '' },
    issuedOn: Date,
    returnedOn: Date,
    condition: { type: String, enum: ['Good', 'Damaged'] },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Issued and past its return date = overdue
requestSchema.virtual('overdue').get(function () {
  return this.status === 'Issued' && this.returnDate < todayUTC();
});

module.exports = mongoose.model('Request', requestSchema);
