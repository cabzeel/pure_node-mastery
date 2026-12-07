const { createServer } = require("http");
const { clearExpiredTokens, loadDatabases } = require("./utils/db");
const router = require("./router/index");
const { fileServingFunctionality } = require("./utils/parser");
const {connectDB, closeDB} = require('./config/database');
const UserModel = require("./models/user");
const createApp = require("./utils/app");

async function startServer() {
  const db = await connectDB();
  const database = await createApp(db)


  const server = createServer(async (req, res) => {
    const { url } = req;
    const parsedURL = new URL(url, "http://localhost:3000");
    
    if (parsedURL.pathname.startsWith("/api/")) {
    return router.handle(req, res, database);
    }

    //file serving functionality
    await fileServingFunctionality(req, res);
  });

  server.listen(process.env.PORT, () => {
    console.log(`server is live on http://localhost:3000`);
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