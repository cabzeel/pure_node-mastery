// Vercel serverless entry point.
// Keep server.js as the local development entry point.
let appPromise;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const { connectDB } = require('../config/database');
      const createApp = require('../utils/app');
      const db = await connectDB();
      return createApp(db);
    })().catch((error) => {
      appPromise = null;
      throw error;
    });
  }

  return appPromise;
}

const allowedOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;

  const requestUrl = new URL(req.url, 'https://api.local');
  if (req.method === 'GET' && requestUrl.pathname === '/api/health') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({
      success: true,
      message: 'ZFA API is active'
    }));
  }

  if (origin && allowedOrigins.length && !allowedOrigins.includes(origin)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ success: false, message: 'Origin not allowed' }));
  }

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  try {
    const [app, router] = await Promise.all([
      getApp(),
      Promise.resolve(require('../router/index'))
    ]);

    return await router.handle(req, res, app);
  } catch (error) {
    console.error('Vercel API initialization error:', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
    }
    return res.end(JSON.stringify({ success: false, message: 'Internal server error' }));
  }
};

// Preserve the raw request stream for the custom JSON/multipart parsers.
module.exports.config = {
  api: {
    bodyParser: false
  }
};
