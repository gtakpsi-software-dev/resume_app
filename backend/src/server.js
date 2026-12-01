const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./config/database');
const { startCleanupJob } = require('./jobs/cleanup');
const routes = require('./routes');

// Initialize express app
const app = express();
const PORT = process.env.PORT || 5000;
const { corsOrigin } = require('./utils/origins');

app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
morgan.token('path', (req) => req.originalUrl.split('?')[0]);
app.use(morgan(':method :path :status :response-time ms'));

// Routes
app.use('/api', routes);

// Health check route
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Server is running' });
});

app.use((err, req, res, next) => {
  const code = Number(err.statusCode || err.status);
  const status = code >= 400 && code < 600 ? code : 500;
  console.error(err.stack);
  if (res.headersSent) return next(err);
  res.status(status).json({
    error: true,
    message: status >= 500 ? 'Internal Server Error' : err.message || 'Bad request',
  });
});

// Start server
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    console.log('MongoDB connected');

    if (!process.env.JOB_SECRET) startCleanupJob();

    // Start server
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Unable to start server:', error);
    process.exit(1);
  }
};

startServer();
