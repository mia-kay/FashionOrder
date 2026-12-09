require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const { requireAuth } = require('./middleware/authMiddleware');
const { createCorsOptions, csrfProtection } = require('./middleware/csrfProtection');
const authRoutes = require('./routes/authRoutes');
const orderRoutes = require('./routes/orderRoutes');
const orderGroupRoutes = require('./routes/orderGroupRoutes');
const customerRoutes = require('./routes/customerRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

if (mongoose.connection.readyState === 0 && (process.env.NODE_ENV !== 'test' || process.env.MONGODB_URI)) {
  connectDB();
}

app.set('trust proxy', 1);
app.use(cors(createCorsOptions()));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(csrfProtection);

app.get('/api/health', (req, res) => res.json({ status: 'healthy', application: 'FashionOrder API' }));
app.use('/api/auth', authRoutes);
app.use('/api/orders', requireAuth, orderRoutes);
app.use('/api/order-groups', requireAuth, orderGroupRoutes);
app.use('/api/customers', requireAuth, customerRoutes);
app.get('/api', (req, res) =>
  res.json({
    message: 'FashionOrder API',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      customers: '/api/customers',
      orders: '/api/orders',
      orderGroups: '/api/order-groups',
    },
  })
);
app.use((req, res) => res.status(404).json({ success: false, message: `Endpoint ${req.originalUrl} not found` }));
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => console.log(`FashionOrder server running on port ${PORT}`));
}

module.exports = app;
