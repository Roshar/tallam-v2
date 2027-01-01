import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";
import MySQLStoreFactory from "express-mysql-session";
import mysql from "mysql2/promise";
import { config } from "./config.js";
import { sessionCookieOptions } from "./lib/session-cookie.js";
import accountantRoutes from "./routes/accountant.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import schoolRoutes from "./routes/school.routes.js";
import methodistRoutes from "./routes/methodist.routes.js";
import { syncSchoolCabinetAccess } from "./services/school-access.service.js";
import { ensureAllSchoolsHaveLessonAnalysisProject } from "./services/project.service.js";
import { ensureAuditLogSchema } from "./services/audit-log.service.js";
import { ensureAiAssistantSchema } from "./services/ai-assistant.service.js";
import { ensureEvaluationEmailSchema } from "./services/card-view.service.js";
import { ensureEvaluationCommentSchema } from "./services/evaluation-comment.service.js";
import { ensureSchoolFeedbackSchema } from "./services/school-feedback.service.js";
import { ensureContractSettlementSchema } from "./services/contract-settlement.service.js";
import { ensureVacancySchema } from "./services/vacancy.service.js";
import { ensureSelectionSchema } from "./services/selection.service.js";
import { ensureSchoolVisitSchema } from "./services/school-visits.service.js";
import { ensureRecoverySchema } from "./services/password-recovery.service.js";
import { ensureMethodistEvaluationSchema } from "./services/methodist-evaluation.service.js";
import { requireAuth } from "./middleware/auth.js";
import {
  isSafeOutboxName,
  OUTBOX_DIR,
} from "./services/local-outbox.service.js";

const MySQLStore = MySQLStoreFactory(session);

const app = express();
app.disable("x-powered-by");

const sessionConnection = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 5,
});

const sessionStore = new MySQLStore(
  {
    clearExpired: true,
    checkExpirationInterval: 900_000,
    expiration: config.session.lifetime,
    createDatabaseTable: true,
    schema: {
      tableName: "sessions",
      columnNames: {
        session_id: "session_id",
        expires: "expires",
        data: "data",
      },
    },
  },
  sessionConnection as never,
);

app.set("trust proxy", 1);
app.set("etag", false);

app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));

// Do not accept compressed JSON request bodies: body-parser < 2.4.0 can crash
// the process on a compressed body with trailing bytes. The frontend sends
// plain JSON; compressed bodies are not needed by the API.
app.use(express.json({ inflate: false }));
app.use(cookieParser());
app.use(session({
  name: config.session.name,
  secret: config.session.secret,
  resave: false,
  rolling: true,
  saveUninitialized: false,
  store: sessionStore,
  cookie: {
    maxAge: config.session.lifetime,
    ...sessionCookieOptions(),
  },
}));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "tallam-v2" });
});

app.use("/api/auth", authRoutes);
app.use("/api/status", accountantRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/school", schoolRoutes);
app.use("/api/methodist", methodistRoutes);

if (config.isDev) {
  app.get("/api/dev/outbox/:file", requireAuth, (req, res) => {
    const file = String(req.params.file ?? "");
    if (!isSafeOutboxName(file)) {
      return res.status(400).json({ error: "Некорректный файл" });
    }
    return res.sendFile(path.join(OUTBOX_DIR, file), (error) => {
      if (error && !res.headersSent) {
        res.status(404).json({ error: "Письмо не найдено" });
      }
    });
  });
}

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(config.port, () => {
  console.log(`Tallam API listening on http://localhost:${config.port}`);
  void ensureAuditLogSchema().catch((error) => {
    console.error("Failed to initialize audit log schema:", error);
  });
  void ensureAiAssistantSchema().catch((error) => {
    console.error("Failed to initialize AI assistant schema:", error);
  });
  void ensureEvaluationCommentSchema().catch((error) => {
    console.error("Failed to initialize evaluation comments schema:", error);
  });
  void ensureEvaluationEmailSchema().catch((error) => {
    console.error("Failed to initialize evaluation email log:", error);
  });
  void ensureSchoolFeedbackSchema().catch((error) => {
    console.error("Failed to initialize school feedback schema:", error);
  });
  void ensureVacancySchema().catch((error) => {
    console.error("Failed to initialize vacancies schema:", error);
  });
  void ensureSelectionSchema().catch((error) => {
    console.error("Failed to initialize saved selections schema:", error);
  });
  void ensureContractSettlementSchema().catch((error) => {
    console.error("Failed to initialize contract settlements schema:", error);
  });
  void ensureSchoolVisitSchema().catch((error) => {
    console.error("Failed to initialize school visit schema:", error);
  });
  void ensureRecoverySchema().catch((error) => {
    console.error("Failed to initialize recovery requests schema:", error);
  });
  void ensureMethodistEvaluationSchema().catch((error) => {
    console.error("Failed to initialize Methodist evaluation schema:", error);
  });
  void ensureAllSchoolsHaveLessonAnalysisProject()
    .then((count) => {
      if (count) {
        console.log(
          `Connected ${count} schools to the lesson analysis project`,
        );
      }
    })
    .catch((error) => {
      console.error(
        "Failed to connect schools to the lesson analysis project:",
        error,
      );
    });
  void syncSchoolCabinetAccess()
    .then((count) => {
      if (count) {
        console.log(`Blocked ${count} school cabinets with expired subscriptions`);
      }
    })
    .catch((error) => {
      console.error("Failed to sync expired school cabinets:", error);
    });
});

setInterval(() => {
  void syncSchoolCabinetAccess().catch((error) => {
    console.error("Failed to sync expired school cabinets:", error);
  });
}, 15 * 60 * 1000);
