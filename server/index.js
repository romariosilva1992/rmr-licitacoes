require("dotenv").config();
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const mysql = require("mysql2/promise");
const rateLimit = require("express-rate-limit");

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name =
      Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ext;
    cb(null, name);
  },
});

function fileFilter(req, file, cb) {
  const allowedExt = [".pdf", ".epub"];
  const ext = path.extname(file.originalname).toLowerCase();
  const mimetype = (file.mimetype || "").toLowerCase();
  if (
    allowedExt.includes(ext) ||
    mimetype.includes("pdf") ||
    mimetype.includes("epub")
  ) {
    cb(null, true);
  } else {
    cb(new Error("Tipo de arquivo não suportado. Use PDF ou EPUB."));
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 },
});

const app = express();

// Simple JSON body parsing for other endpoints
app.use(express.json());

// Serve uploaded files
app.use("/uploads", express.static(UPLOAD_DIR));

// Basic auth middleware: if AUTH_TOKEN is set, require it in Authorization: Bearer <token> or x-api-key header
function requireAuth(req, res, next) {
  const token = process.env.AUTH_TOKEN;
  if (!token) return next();
  const header = req.headers["authorization"] || req.headers["x-api-key"];
  if (!header) return res.status(401).json({ error: "Unauthorized" });
  let provided = header;
  if (provided.startsWith("Bearer ")) provided = provided.slice(7);
  if (provided !== token)
    return res.status(401).json({ error: "Unauthorized" });
  next();
}

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many uploads, try again later." },
});

app.post(
  "/api/upload",
  uploadLimiter,
  requireAuth,
  upload.single("file"),
  async (req, res) => {
    try {
      const { title, author, year, genre } = req.body;
      if (!req.file)
        return res.status(400).json({ error: "Arquivo obrigatório" });
      if (!title || !author)
        return res
          .status(400)
          .json({ error: "title e author são obrigatórios" });

      // simple length checks
      if (title.length > 512 || (author && author.length > 256)) {
        return res.status(400).json({ error: "Campos muito longos" });
      }

      const conn = await mysql.createConnection({
        host: process.env.DB_HOST || "localhost",
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "portal_leitura",
      });

      const [result] = await conn.execute(
        "INSERT INTO books (title, author, year, genre, filename, created_at) VALUES (?, ?, ?, ?, ?, NOW())",
        [title, author, year || null, genre || null, req.file.filename],
      );

      await conn.end();

      res.json({
        success: true,
        id: result.insertId,
        filename: req.file.filename,
      });
    } catch (err) {
      console.error(err);
      // multer fileFilter errors come here
      if (err.message && err.message.includes("Tipo de arquivo"))
        return res.status(400).json({ error: err.message });
      res.status(500).json({ error: "Erro interno" });
    }
  },
);

// --- Auth utilities and endpoints ---
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const twilio = require("twilio");

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = process.env.SMTP_PORT;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const TWILIO_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_FROM;

const transporter =
  SMTP_HOST && SMTP_USER
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 587,
        secure: false,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      })
    : null;
const twilioClient =
  TWILIO_SID && TWILIO_TOKEN ? twilio(TWILIO_SID, TWILIO_TOKEN) : null;

// Passport OAuth setup (Google, Facebook)
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const FacebookStrategy = require("passport-facebook").Strategy;

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:
          process.env.GOOGLE_CALLBACK_URL || "/api/auth/oauth/google/callback",
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          // prefer email
          const email =
            profile.emails && profile.emails[0] && profile.emails[0].value;
          const name =
            profile.displayName ||
            (profile.name &&
              `${profile.name.givenName} ${profile.name.familyName}`) ||
            null;
          const conn = await getConn();
          let user = null;
          if (email) {
            const [rows] = await conn.execute(
              "SELECT id, email, name, is_admin FROM users WHERE email = ? LIMIT 1",
              [email],
            );
            if (rows.length) user = rows[0];
          }
          if (!user) {
            const [ins] = await conn.execute(
              "INSERT INTO users (email, name) VALUES (?, ?)",
              [email || null, name],
            );
            user = { id: ins.insertId, email: email || null, name };
          }
          await conn.end();
          done(null, user);
        } catch (err) {
          done(err);
        }
      },
    ),
  );
}

if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
  passport.use(
    new FacebookStrategy(
      {
        clientID: process.env.FACEBOOK_APP_ID,
        clientSecret: process.env.FACEBOOK_APP_SECRET,
        callbackURL:
          process.env.FACEBOOK_CALLBACK_URL ||
          "/api/auth/oauth/facebook/callback",
        profileFields: ["id", "emails", "name", "displayName"],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email =
            profile.emails && profile.emails[0] && profile.emails[0].value;
          const name =
            profile.displayName ||
            (profile.name &&
              `${profile.name.givenName} ${profile.name.familyName}`) ||
            null;
          const conn = await getConn();
          let user = null;
          if (email) {
            const [rows] = await conn.execute(
              "SELECT id, email, name, is_admin FROM users WHERE email = ? LIMIT 1",
              [email],
            );
            if (rows.length) user = rows[0];
          }
          if (!user) {
            const [ins] = await conn.execute(
              "INSERT INTO users (email, name) VALUES (?, ?)",
              [email || null, name],
            );
            user = { id: ins.insertId, email: email || null, name };
          }
          await conn.end();
          done(null, user);
        } catch (err) {
          done(err);
        }
      },
    ),
  );
}

app.use(passport.initialize());
// Determine which OAuth providers are configured
const oauthConfig = {
  google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  facebook: !!(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
};

// Register OAuth routes only if provider is configured
if (oauthConfig.google) {
  app.get(
    "/api/auth/oauth/google",
    passport.authenticate("google", { scope: ["profile", "email"] }),
  );
  app.get(
    "/api/auth/oauth/google/callback",
    passport.authenticate("google", {
      session: false,
      failureRedirect: "/login",
    }),
    (req, res) => {
      const user = req.user;
      const token = jwt.sign(
        { id: user.id, is_admin: !!user.is_admin },
        JWT_SECRET,
        { expiresIn: "7d" },
      );
      res.redirect(`/?token=${token}`);
    },
  );
}

if (oauthConfig.facebook) {
  app.get(
    "/api/auth/oauth/facebook",
    passport.authenticate("facebook", { scope: ["email"] }),
  );
  app.get(
    "/api/auth/oauth/facebook/callback",
    passport.authenticate("facebook", {
      session: false,
      failureRedirect: "/login",
    }),
    (req, res) => {
      const user = req.user;
      const token = jwt.sign(
        { id: user.id, is_admin: !!user.is_admin },
        JWT_SECRET,
        { expiresIn: "7d" },
      );
      res.redirect(`/?token=${token}`);
    },
  );
}

// Expose auth config so frontend can hide/disable social buttons
app.get("/api/auth/config", (req, res) => {
  res.json(oauthConfig);
});

// --- Admin protected API ---
function authenticateJwt(req, res, next) {
  const header = req.headers["authorization"];
  if (!header || !header.startsWith("Bearer "))
    return res.status(401).json({ error: "Missing token" });
  const token = header.slice(7);
  try {
    const data = jwt.verify(token, JWT_SECRET);
    req.user = data;
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || !req.user.is_admin)
    return res.status(403).json({ error: "Admin required" });
  next();
}

// List books
app.get("/api/admin/books", authenticateJwt, requireAdmin, async (req, res) => {
  try {
    const conn = await getConn();
    const [rows] = await conn.execute(
      "SELECT id, title, author, year, genre, filename, created_at FROM books ORDER BY created_at DESC",
    );
    await conn.end();
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// Public list of books (used by frontend)
app.get("/api/books", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const q = req.query.q ? String(req.query.q).trim() : null;
    const genre = req.query.genre ? String(req.query.genre).trim() : null;
    const offset = (page - 1) * limit;

    let conn = null;
    try {
      conn = await getConn();
    } catch (dbErr) {
      console.error(
        "DB connection failed for /api/books:",
        dbErr && dbErr.stack ? dbErr.stack : dbErr,
      );
      // Fallback to static JSON when DB unavailable
      try {
        const fallback = JSON.parse(
          fs.readFileSync(
            path.join(__dirname, "..", "src", "content", "livros.json"),
            "utf8",
          ),
        );
        const items = fallback || [];
        const total = items.length;
        const page = 1;
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
        const paged = items.slice(0, limit);
        return res.json({ total, page, limit, items: paged });
      } catch (readErr) {
        console.error(
          "Failed to read fallback livros.json:",
          readErr && readErr.stack ? readErr.stack : readErr,
        );
        return res.status(500).json({ error: "Erro interno" });
      }
    }
    const where = [];
    const params = [];
    if (q) {
      where.push("(title LIKE ? OR author LIKE ?)");
      const like = `%${q.replace(/%/g, "\\%")}%`;
      params.push(like, like);
    }
    if (genre) {
      where.push("genre = ?");
      params.push(genre);
    }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";

    const [countRows] = await conn.execute(
      `SELECT COUNT(*) as total FROM books ${whereSql}`,
      params,
    );
    const total =
      countRows && countRows[0] && countRows[0].total
        ? Number(countRows[0].total)
        : 0;

    const [rows] = await conn.execute(
      `SELECT id, title, author, year, genre, filename, created_at FROM books ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      params.concat([limit, offset]),
    );

    await conn.end();
    res.json({ total, page, limit, items: rows });
  } catch (err) {
    // Log detailed error for debugging
    console.error("Error in /api/books:", err && err.stack ? err.stack : err);
    // Fallback: return static livros.json for development if DB not available
    try {
      const fallbackPath = path.join(
        __dirname,
        "..",
        "src",
        "content",
        "livros.json",
      );
      if (fs.existsSync(fallbackPath)) {
        const raw = fs.readFileSync(fallbackPath, "utf8");
        const items = JSON.parse(raw);
        return res.json({
          total: items.length,
          page: 1,
          limit: items.length,
          items,
        });
      }
    } catch (fallbackErr) {
      console.error(
        "Fallback read failed:",
        fallbackErr && fallbackErr.stack ? fallbackErr.stack : fallbackErr,
      );
    }

    res.status(500).json({ error: "Erro interno" });
  }
});

// Delete book
app.delete(
  "/api/admin/books/:id",
  authenticateJwt,
  requireAdmin,
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const conn = await getConn();
      const [rows] = await conn.execute(
        "SELECT id, title, filename FROM books WHERE id = ? LIMIT 1",
        [id],
      );
      if (!rows.length) {
        await conn.end();
        return res.status(404).json({ error: "Not found" });
      }
      const row = rows[0];
      const filename = row.filename;

      // delete book
      await conn.execute("DELETE FROM books WHERE id = ?", [id]);

      // insert audit log
      const details = JSON.stringify({ title: row.title || null, filename });
      await conn.execute(
        "INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)",
        [req.user.id || null, "delete", "book", String(id), details],
      );

      await conn.end();

      // remove file (async)
      const p = path.join(UPLOAD_DIR, filename);
      fs.unlink(p, (err) => {
        if (err) console.warn("unlink", err.message);
      });
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro interno" });
    }
  },
);

// List users
app.get("/api/admin/users", authenticateJwt, requireAdmin, async (req, res) => {
  try {
    const conn = await getConn();
    const [rows] = await conn.execute(
      "SELECT id, email, phone, name, is_admin, created_at FROM users ORDER BY created_at DESC",
    );
    await conn.end();
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// Delete user
app.delete(
  "/api/admin/users/:id",
  authenticateJwt,
  requireAdmin,
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const conn = await getConn();
      const [rows] = await conn.execute(
        "SELECT id, email, phone, name FROM users WHERE id = ? LIMIT 1",
        [id],
      );
      if (!rows.length) {
        await conn.end();
        return res.status(404).json({ error: "Not found" });
      }
      const userRow = rows[0];
      await conn.execute("DELETE FROM users WHERE id = ?", [id]);
      const details = JSON.stringify({
        email: userRow.email || null,
        phone: userRow.phone || null,
        name: userRow.name || null,
      });
      await conn.execute(
        "INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)",
        [req.user.id || null, "delete", "user", String(id), details],
      );
      await conn.end();
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro interno" });
    }
  },
);

// List audit logs
app.get("/api/admin/audit", authenticateJwt, requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(200, Number(req.query.limit) || 100);
    const conn = await getConn();
    const [rows] = await conn.execute(
      "SELECT a.id, a.actor_user_id, u.email as actor_email, a.action, a.target_type, a.target_id, a.details, a.created_at FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ORDER BY a.created_at DESC LIMIT ?",
      [limit],
    );
    await conn.end();
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

async function getConn() {
  return mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "portal_leitura",
  });
}

function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendEmail(to, subject, text, html) {
  if (transporter) {
    await transporter.sendMail({ from: SMTP_USER, to, subject, text, html });
  } else {
    console.log("[mock email] to=", to, "subject=", subject, "text=", text);
  }
}

async function sendSms(to, body) {
  if (twilioClient && TWILIO_FROM) {
    await twilioClient.messages.create({ body, from: TWILIO_FROM, to });
  } else {
    console.log("[mock sms] to=", to, "body=", body);
  }
}

// Register
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "email e password obrigatórios" });
    let conn;
    try {
      conn = await getConn();
    } catch (dbErr) {
      console.error(
        "DB unavailable (register):",
        dbErr && dbErr.stack ? dbErr.stack : dbErr,
      );
      return res
        .status(503)
        .json({ error: "Serviço temporariamente indisponível" });
    }
    const [exists] = await conn.execute(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    if (exists.length) {
      await conn.end();
      return res.status(400).json({ error: "Usuário já existe" });
    }
    const hash = await bcrypt.hash(password, 10);
    const [result] = await conn.execute(
      "INSERT INTO users (email, phone, password_hash, name) VALUES (?, ?, ?, ?)",
      [email, phone || null, hash, name || null],
    );
    await conn.end();
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// Login (email + password)
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "email e password obrigatórios" });
    let conn;
    try {
      conn = await getConn();
    } catch (dbErr) {
      console.error(
        "DB unavailable (login):",
        dbErr && dbErr.stack ? dbErr.stack : dbErr,
      );
      return res
        .status(503)
        .json({ error: "Serviço temporariamente indisponível" });
    }
    const [rows] = await conn.execute(
      "SELECT id, email, password_hash, name, is_admin FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    await conn.end();
    if (!rows.length)
      return res.status(400).json({ error: "Usuário não encontrado" });
    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash || "");
    if (!ok) return res.status(401).json({ error: "Credenciais inválidas" });
    const token = jwt.sign(
      { id: user.id, is_admin: !!user.is_admin },
      JWT_SECRET,
      { expiresIn: "7d" },
    );
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: !!user.is_admin,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// Send forgot / login code (email or phone)
app.post("/api/auth/send-code", async (req, res) => {
  try {
    const { target, method } = req.body; // method: 'email' or 'sms'
    if (!target || !method)
      return res
        .status(400)
        .json({ error: "target e method são obrigatórios" });
    let conn;
    try {
      conn = await getConn();
    } catch (dbErr) {
      console.error(
        "DB unavailable (send-code):",
        dbErr && dbErr.stack ? dbErr.stack : dbErr,
      );
      return res
        .status(503)
        .json({ error: "Serviço temporariamente indisponível" });
    }
    // find user by email or phone
    const by = method === "sms" ? "phone" : "email";
    const [rows] = await conn.execute(
      `SELECT id, email, phone, name FROM users WHERE ${by} = ? LIMIT 1`,
      [target],
    );
    let userId = null;
    if (rows.length) userId = rows[0].id;
    // generate code
    const code = generateCode();
    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 min
    await conn.execute(
      "INSERT INTO verification_codes (user_id, target, code, type, expires_at) VALUES (?, ?, ?, ?, ?)",
      [userId, target, code, "login", expires],
    );
    await conn.end();
    // send
    if (method === "sms")
      await sendSms(target, `Seu código de login é: ${code}`);
    else
      await sendEmail(
        target,
        "Código de login",
        `Seu código: ${code}`,
        `<p>Seu código: <strong>${code}</strong></p>`,
      );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// Verify code (login or reset)
app.post("/api/auth/verify-code", async (req, res) => {
  try {
    const { target, code } = req.body;
    if (!target || !code)
      return res.status(400).json({ error: "target e code obrigatórios" });
    let conn;
    try {
      conn = await getConn();
    } catch (dbErr) {
      console.error(
        "DB unavailable (verify-code):",
        dbErr && dbErr.stack ? dbErr.stack : dbErr,
      );
      return res
        .status(503)
        .json({ error: "Serviço temporariamente indisponível" });
    }
    const [rows] = await conn.execute(
      "SELECT id, user_id, code, expires_at, used FROM verification_codes WHERE target = ? AND code = ? AND used = 0 ORDER BY created_at DESC LIMIT 1",
      [target, code],
    );
    if (!rows.length) {
      await conn.end();
      return res.status(400).json({ error: "Código inválido" });
    }
    const vc = rows[0];
    if (new Date(vc.expires_at) < new Date()) {
      await conn.end();
      return res.status(400).json({ error: "Código expirado" });
    }
    // mark used
    await conn.execute("UPDATE verification_codes SET used = 1 WHERE id = ?", [
      vc.id,
    ]);
    // if associated user exists, login, else create user when target looks like phone? we'll try to fetch user
    let user = null;
    if (vc.user_id) {
      const [urows] = await conn.execute(
        "SELECT id, email, phone, name, is_admin FROM users WHERE id = ? LIMIT 1",
        [vc.user_id],
      );
      if (urows.length) user = urows[0];
    } else {
      // try by email or phone
      const [urows] = await conn.execute(
        "SELECT id, email, phone, name, is_admin FROM users WHERE email = ? OR phone = ? LIMIT 1",
        [target, target],
      );
      if (urows.length) user = urows[0];
    }
    // if no user, create a lightweight user for phone logins
    if (!user) {
      const [ins] = await conn.execute(
        "INSERT INTO users (email, phone, name) VALUES (?, ?, ?)",
        [null, target, null],
      );
      user = {
        id: ins.insertId,
        email: null,
        phone: target,
        name: null,
        is_admin: 0,
      };
    }
    await conn.end();
    const token = jwt.sign(
      { id: user.id, is_admin: !!user.is_admin },
      JWT_SECRET,
      { expiresIn: "7d" },
    );
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        is_admin: !!user.is_admin,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// Social login placeholder
app.get("/api/auth/social/:provider", (req, res) => {
  res.json({ error: "Social login não configurado. Integrar OAuth provider." });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`Server running on http://localhost:${PORT}`),
);
