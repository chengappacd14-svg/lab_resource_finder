const mongoose = require('mongoose');

module.exports = mongoose.model(
  'Maintenance',
  new mongoose.Schema(
    {
      equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: [true, 'Choose the equipment.'] },
      serviceDate: { type: Date, required: [true, 'Pick a service date.'] },
      description: { type: String, trim: true, default: '' },
      status: { type: String, enum: ['Scheduled', 'In Progress', 'Completed'], default: 'Scheduled' },
    },
    { timestamps: true }
  )
);
