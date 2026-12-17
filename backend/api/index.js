// Stable Vercel function entry point for every /api/* request.
// vercel.json rewrites API paths here and preserves the original path in __path.
const apiHandler = require('./[...path]');

module.exports = function handler(req, res) {
  const rewrittenUrl = new URL(req.url, 'https://api.local');
  const originalPath = rewrittenUrl.searchParams.get('__path');

  if (!originalPath || !originalPath.startsWith('/api/')) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({
      success: false,
      message: 'Invalid API route'
    }));
  }

  rewrittenUrl.searchParams.delete('__path');
  req.url = originalPath + rewrittenUrl.search;

  return apiHandler(req, res);
};

module.exports.config = {
  api: {
    bodyParser: false
  }
};
