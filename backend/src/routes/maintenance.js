const router = require('express').Router();
const Maintenance = require('../models/Maintenance');
const Equipment = require('../models/Equipment');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

router.use(protect, requireRole('admin'));

// Keep equipment status in step with its maintenance work
async function syncEquipment(record) {
  if (record.status === 'In Progress') {
    await Equipment.findByIdAndUpdate(record.equipment, { status: 'Under Maintenance' });
  } else if (record.status === 'Completed') {
    await Equipment.updateOne({ _id: record.equipment, status: 'Under Maintenance' }, { status: 'Available' });
  }
}

router.get('/', wrap(async (req, res) => res.json(await Maintenance.find().populate('equipment', 'name lab').sort('-serviceDate'))));

router.post('/', wrap(async (req, res) => {
  const doc = await Maintenance.create(req.body);
  await syncEquipment(doc);
  res.status(201).json(doc);
}));

router.put('/:id', wrap(async (req, res) => {
  const doc = await Maintenance.findById(req.params.id);
  if (!doc) throw httpError(404, 'Maintenance record not found.');
  doc.set(req.body);
  await doc.save();
  await syncEquipment(doc);
  res.json(doc);
}));

router.delete('/:id', wrap(async (req, res) => {
  await Maintenance.findByIdAndDelete(req.params.id);
  res.json({ message: 'Maintenance record deleted.' });
}));

module.exports = router;
