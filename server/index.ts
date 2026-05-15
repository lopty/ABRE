import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { seedAdminAccount } from "./seed-admin";
import { spawn, type ChildProcess } from "child_process";
import path from "path";
import { runMigrations } from "./db-migrations";

function startScraperService(): ChildProcess {
  const scraperDir = path.resolve("scraper");
  const proc = spawn("python3", ["-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8099", "--log-level", "warning"], {
    cwd: scraperDir,
    stdio: ["ignore", "pipe", "pipe"],
  });

  proc.stdout?.on("data", (d) => console.log(`[Scraper] ${d.toString().trim()}`));
  proc.stderr?.on("data", (d) => {
    const msg = d.toString().trim();
    if (msg) console.log(`[Scraper] ${msg}`);
  });
  proc.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.warn(`[Scraper] Exited (code ${code}), restarting in 5s...`);
      setTimeout(startScraperService, 5000);
    }
  });
  proc.on("error", (err) => {
    console.error(`[Scraper] Failed to start: ${err.message}`);
  });

  console.log("[Scraper] Python scraper service starting on port 8099...");
  return proc;
}

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

let appReady = false;

app.use((req, res, next) => {
  if (!appReady && !req.path.startsWith("/api")) {
    return res.status(200).send("<!DOCTYPE html><html><head><meta http-equiv='refresh' content='3'></head><body><p>Loading...</p></body></html>");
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
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

const server = createServer(app);
const port = 5000;

server.listen({
  port,
  host: "0.0.0.0",
  reusePort: true,
}, () => {
  log(`serving on port ${port}`);
});

(async () => {
  await runMigrations();
  await seedAdminAccount();
  await registerRoutes(app, server);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  appReady = true;
  log("Application fully initialized");

  startScraperService();

  const { startAutomationEngine } = await import("./automationEngine");
  startAutomationEngine();

  const { startScheduledNotifications } = await import("./scheduledNotifications");
  startScheduledNotifications();
})();
