require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { requireAuth } = require("./lib/security");

const app = express();

const allowedOrigins = [
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://desamotabang.netlify.app",
];

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`Origin tidak diizinkan oleh CORS: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  })
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
  next();
});

// Routes
const authRoute = require("./routes/auth");
const pendudukRoute = require("./routes/penduduk");
const pajakRoute = require("./routes/pajak");

app.use("/api/auth", authRoute);
// Hanya statistik ringkas yang boleh diakses publik (dipakai beranda)
const pendudukAuth = (req, res, next) =>
  req.method === "GET" && ["/stats", "/stats/publik"].includes(req.path) ? next() : requireAuth(req, res, next);

app.use("/api/penduduk", pendudukAuth, pendudukRoute);
app.use("/api/pajak", requireAuth, pajakRoute);
app.use("/api/aset", requireAuth, require("./routes/aset"));
app.use("/api/template", requireAuth, require("./routes/template"));
app.use("/api/publik/apbdes", require("./routes/apbdes").publik);
app.use("/api/apbdes", requireAuth, require("./routes/apbdes"));
app.use("/api/konten", require("./routes/konten"));

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    message: "Server Website Desa Aktif",
    status: "running",
    timestamp: new Date().toISOString(),
    services: ["auth", "penduduk", "pajak"],
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("❌ Express error:", err);

  if (err.message && err.message.startsWith("Origin tidak diizinkan oleh CORS")) {
    return res.status(403).json({
      status: "error",
      message: err.message,
    });
  }

  return res.status(500).json({
    status: "error",
    message: "Internal Server Error",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    message: "Endpoint tidak ditemukan",
    path: req.originalUrl,
  });
});

module.exports = app;