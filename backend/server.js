require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const { errorHandler } = require('./src/middleware/error');

const placeholder = (v) => !v || v.startsWith('PASTE_');
if (placeholder(process.env.MONGO_URI) || placeholder(process.env.JWT_SECRET) || placeholder(process.env.REGISTRATION_KEY)) {
  console.error('\nMissing settings: open backend/.env and replace MONGO_URI, JWT_SECRET and REGISTRATION_KEY with your own values.\n');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // needed on Render so req.ip is the visitor's address
app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json());

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/equipment', require('./src/routes/equipment'));
app.use('/api/categories', require('./src/routes/categories'));
app.use('/api/requests', require('./src/routes/requests'));
app.use('/api/dashboard', require('./src/routes/dashboard'));
app.use('/api/feedback', require('./src/routes/feedback'));
app.use('/api/notifications', require('./src/routes/notifications'));
app.use('/api/users', require('./src/routes/users'));
app.use('/api/register', require('./src/routes/register'));
app.use('/api/maintenance', require('./src/routes/maintenance'));
app.use('/api/reports', require('./src/routes/reports'));
app.use('/api', (req, res) => res.status(404).json({ message: 'That API route does not exist.' }));

// Serve the frontend from the same server
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));
app.get('/', (req, res) => res.redirect('/login/login.html'));

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB(process.env.MONGO_URI).then(() => {
  app.listen(PORT, () => console.log(`Lab Resource Finder running at http://localhost:${PORT}`));
});
