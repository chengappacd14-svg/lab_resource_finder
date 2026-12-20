const mongoose = require('mongoose');

module.exports = mongoose.model(
  'Feedback',
  new mongoose.Schema(
    {
      student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment' },
      message: { type: String, required: [true, 'Write a message first.'], trim: true, maxlength: 1000 },
    },
    { timestamps: true }
  )
);
