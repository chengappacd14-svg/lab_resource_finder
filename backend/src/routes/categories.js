const router = require('express').Router();
const Category = require('../models/Category');
const Equipment = require('../models/Equipment');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

router.use(protect);

router.get('/', wrap(async (req, res) => res.json(await Category.find().sort('name'))));

router.post('/', requireRole('admin'), wrap(async (req, res) => res.status(201).json(await Category.create({ name: req.body.name }))));

router.put(
  '/:id',
  requireRole('admin'),
  wrap(async (req, res) => {
    const cat = await Category.findById(req.params.id);
    if (!cat) throw httpError(404, 'Category not found.');
    const oldName = cat.name;
    cat.name = req.body.name;
    await cat.save();
    await Equipment.updateMany({ category: oldName }, { category: cat.name });
    res.json(cat);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  wrap(async (req, res) => {
    const cat = await Category.findById(req.params.id);
    if (!cat) throw httpError(404, 'Category not found.');
    const inUse = await Equipment.countDocuments({ category: cat.name });
    if (inUse) throw httpError(400, `${inUse} equipment item(s) use this category. Move them to another category first.`);
    await cat.deleteOne();
    res.json({ message: 'Category deleted.' });
  })
);

module.exports = router;
