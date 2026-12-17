const { createServer } = require("http");
const router = require("./router/index");
const { connectDB, closeDB } = require("./config/database");
const createApp = require("./utils/app");

function normalizeOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

const allowedOrigins = [
  ...(process.env.FRONTEND_URL || "").split(","),
  ...(process.env.FRONTEND_URLS || "").split(","),
  'http://localhost:5173'
]
  .map((value) => normalizeOrigin(value.trim()))
  .filter(Boolean);

async function startServer() {
  const db = await connectDB();
  const database = await createApp(db);

  const server = createServer(async (req, res) => {
    const requestOrigin = req.headers.origin;
    const normalizedOrigin = requestOrigin ? normalizeOrigin(requestOrigin) : null;
    const originAllowed = !normalizedOrigin || allowedOrigins.includes(normalizedOrigin);

    if (normalizedOrigin && originAllowed) {
      res.setHeader("Access-Control-Allow-Origin", normalizedOrigin);
      res.setHeader("Vary", "Origin");
    }

    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept");
    res.setHeader("Access-Control-Max-Age", "86400");

    if (!originAllowed) {
      res.statusCode = 403;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.end(JSON.stringify({
        success: false,
        message: "Origin not allowed"
      }));
    }

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      return res.end();
    }

    const parsedURL = new URL(req.url, process.env.BASE || "http://localhost");

    if (parsedURL.pathname === "/") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.end(JSON.stringify({
        success: true,
        message: "ZFA API is active"
      }));
    }

    if (parsedURL.pathname === "/api" || parsedURL.pathname.startsWith("/api/")) {
      return router.handle(req, res, database);
    }

    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(JSON.stringify({
      success: false,
      message: "Route not found"
    }));
  });

  server.listen(process.env.PORT || 3000, () => {
    console.log(`Server is live at: http://localhost:${process.env.PORT || 3000}`);
  });

  let isShuttingDown = false;
  ["SIGINT", "SIGTERM"].forEach((signal) => {
    process.on(signal, () => {
      if (isShuttingDown) return;
      isShuttingDown = true;

      server.close(async (error) => {
        if (error) console.error(error);
        await closeDB().catch((dbError) => console.error(dbError));
      });
    });
  });
}

startServer().catch((error) => {
  console.error("Failed to start ZFA API:", error);
  process.exitCode = 1;
});
