import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const server = createServer(app);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

let appReady = false;

app.get("/__health", (_req, res) => {
  res.status(200).send("ok");
});

app.use((req, res, next) => {
  if (!appReady && !req.path.startsWith("/api")) {
    const htmlPath = path.resolve(__dirname, "public", "index.html");
    try {
      res.status(200).sendFile(htmlPath);
    } catch {
      res.status(200).send("<!DOCTYPE html><html><head><meta http-equiv='refresh' content='3'></head><body><p>Loading...</p></body></html>");
    }
    return;
  }
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const reqPath = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (reqPath.startsWith("/api")) {
      let logLine = `${req.method} ${reqPath} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse).slice(0, 100)}`;
      }
      console.log(`[express] ${logLine}`);
    }
  });

  next();
});

// Azure App Service (and Render) tell the app which port to use through PORT; 5000 stays the local default.
const port = Number(process.env.PORT) || 5000;
server.listen({ port, host: "0.0.0.0", reusePort: process.platform === "linux" }, () => {
  console.log(`[express] serving on port ${port}`);

  (async () => {
    try {
      const { seedAdminAccount } = await import("./seed-admin");
      await seedAdminAccount();

      const { registerRoutes } = await import("./routes");
      await registerRoutes(app, server);

      app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
        const status = err.status || err.statusCode || 500;
        const message = err.message || "Internal Server Error";
        res.status(status).json({ message });
      });

      const distPublic = path.resolve(__dirname, "public");
      app.use(express.static(distPublic));
      app.use("*", (_req, res) => {
        res.sendFile(path.resolve(distPublic, "index.html"));
      });

      appReady = true;
      console.log("[express] Application fully initialized");
    } catch (err) {
      console.error("[express] Failed to initialize:", err);
    }
  })();
});
