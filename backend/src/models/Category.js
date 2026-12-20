const mongoose = require('mongoose');

module.exports = mongoose.model(
  'Category',
  new mongoose.Schema({ name: { type: String, required: [true, 'Category name is required.'], trim: true, unique: true } }, { timestamps: true })
);
