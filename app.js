require("dotenv").config();

const express = require("express");
const path = require("path");
const expressLayouts = require("express-ejs-layouts");
const { neon } = require("@neondatabase/serverless");

const app = express();
const sql = neon(process.env.DATABASE_URL);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Public assets
app.use(express.static("public"));

// EJS + Layouts
app.use(expressLayouts);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.set("layout", "layout");   // layout.ejs will wrap all pages

// Routes
app.use("/", require("./routes/web"));
app.use("/api/links", require("./routes/api"));

// Healthcheck (required for assignment autograder)
app.get("/healthz", (req, res) => {
  res.status(200).json({ ok: true, version: "1.0" });
});

// Redirect handler
app.get("/:code", async (req, res) => {
  const { code } = req.params;

  // Avoid conflicts with reserved routes
  if (["healthz", "api", "code"].includes(code)) {
    return res.status(404).send("Not found");
  }

  try {
    const rows = await sql`SELECT * FROM links WHERE code = ${code}`;
    if (rows.length === 0) {
      return res.status(404).send("Short link not found");
    }

    const link = rows[0];

    // Update statistics
    await sql`
      UPDATE links 
      SET click_count = click_count + 1,
          last_clicked = NOW()
      WHERE code = ${code}
    `;

    return res.redirect(302, link.target_url);
  } catch (error) {
    console.error(error);
    return res.status(500).send("Server error");
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Server running on port", PORT);
});
