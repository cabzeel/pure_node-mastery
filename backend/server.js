const { createServer } = require("http");
const router = require("./router/index");
const {connectDB, closeDB} = require('./config/database');
const createApp = require("./utils/app");

async function startServer() {
  const db = await connectDB();
  const database = await createApp(db)

  const server = createServer(async (req, res) => {
    const { url } = req;
    const parsedURL = new URL(url, process.env.BASE);
    
    if (req.method === "GET" && parsedURL.pathname === "/") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({
        success: true,
        message: "ZFA API is active"
      }));
    }

    if (parsedURL.pathname === "/api" || parsedURL.pathname.startsWith("/api/")) {
      return router.handle(req, res, database);
    }

    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({
      success: false,
      message: "Route not found"
    }));
  });

  // server.listen(process.env.PORT, () => {
  //   console.log(`server is live on http://localhost:${process.env.PORT}`);
  // });
  server.listen(process.env.PORT, () => {
  console.log(`Server is live at: http://localhost:${process.env.PORT}`);
});
  let isShuttingDown = false;
  ['SIGINT', 'SIGTERM'].forEach(signal => {
    process.on(signal, () => {
      if (isShuttingDown) {
        console.log('already shutting down');
        return;
      }
      isShuttingDown = true;
      server.close( async(err) => {
        if(err) {
          console.log(err)
        };
        await closeDB().catch(error => {
          console.log(error);
        })
      })
    })
  })
}

startServer();