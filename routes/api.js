const express = require("express");
const router = express.Router();
const { neon } = require("@neondatabase/serverless");
require("dotenv").config();

const sql = neon(process.env.DATABASE_URL);

// Create Link
router.post("/", async (req, res) => {
  try {
    const { target_url, code } = req.body;

    try {
      new URL(target_url);
    } catch {
      return res.status(400).json({ error: "Invalid URL" });
    }

    const exists = await sql`SELECT * FROM links WHERE code = ${code}`;
    if (exists.length > 0) return res.status(409).json({ error: "Code exists" });

    const inserted = await sql`
      INSERT INTO links (code, target_url) 
      VALUES (${code}, ${target_url}) 
      RETURNING *
    `;

    res.status(201).json(inserted[0]);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// List all links
router.get("/", async (req, res) => {
  const links = await sql`SELECT * FROM links ORDER BY created_at DESC`;
  res.json(links);
});

// Get one
router.get("/:code", async (req, res) => {
  const rows = await sql`SELECT * FROM links WHERE code = ${req.params.code}`;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });

  res.json(rows[0]);
});

// Delete link
router.delete("/:code", async (req, res) => {
  await sql`DELETE FROM links WHERE code = ${req.params.code}`;
  res.json({ success: true });
});

module.exports = router;
