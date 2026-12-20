const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Equipment = require('../models/Equipment');
const { protect, requireRole } = require('../middleware/auth');
const wrap = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = file.fieldname === 'image' ? /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype) : file.mimetype === 'application/pdf';
    ok ? cb(null, true) : cb(httpError(400, file.fieldname === 'image' ? 'The photo must be a PNG, JPG, WEBP or GIF.' : 'The manual must be a PDF.'));
  },
});
const uploadFiles = upload.fields([{ name: 'image', maxCount: 1 }, { name: 'manual', maxCount: 1 }]);

const removeFile = (rel) => rel && fs.unlink(path.join(uploadDir, path.basename(rel)), () => {});
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildData(body, files) {
  const data = {};
  ['name', 'category', 'lab', 'location', 'status', 'description'].forEach((k) => {
    if (body[k] !== undefined) data[k] = body[k];
  });
  ['totalQty', 'availableQty'].forEach((k) => {
    if (body[k] !== undefined && body[k] !== '') data[k] = Number(body[k]);
  });
  if (files?.image?.[0]) data.image = '/uploads/' + files.image[0].filename;
  if (files?.manual?.[0]) data.manual = '/uploads/' + files.manual[0].filename;
  return data;
}

router.use(protect);

router.get(
  '/',
  wrap(async (req, res) => {
    const { search, category, lab, status } = req.query;
    const filter = {};
    if (search) filter.name = new RegExp(escapeRegex(search), 'i');
    if (category) filter.category = category;
    if (lab) filter.lab = lab;
    if (status) filter.status = status;
    res.json(await Equipment.find(filter).sort('name'));
  })
);

router.get('/labs', wrap(async (req, res) => res.json((await Equipment.distinct('lab')).sort())));

router.get(
  '/:id',
  wrap(async (req, res) => {
    const item = await Equipment.findById(req.params.id);
    if (!item) throw httpError(404, 'Equipment not found.');
    res.json(item);
  })
);

router.post(
  '/',
  requireRole('admin'),
  uploadFiles,
  wrap(async (req, res) => {
    const data = buildData(req.body, req.files);
    if (data.availableQty === undefined) data.availableQty = data.totalQty;
    res.status(201).json(await Equipment.create(data));
  })
);

router.put(
  '/:id',
  requireRole('admin'),
  uploadFiles,
  wrap(async (req, res) => {
    const item = await Equipment.findById(req.params.id);
    if (!item) throw httpError(404, 'Equipment not found.');
    const data = buildData(req.body, req.files);
    if (data.image && item.image) removeFile(item.image);
    if (data.manual && item.manual) removeFile(item.manual);
    item.set(data);
    await item.save();
    res.json(item);
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  wrap(async (req, res) => {
    const item = await Equipment.findByIdAndDelete(req.params.id);
    if (!item) throw httpError(404, 'Equipment not found.');
    removeFile(item.image);
    removeFile(item.manual);
    res.json({ message: 'Equipment deleted.' });
  })
);

module.exports = router;
