const express = require("express");
const router = express.Router();
const { neon } = require("@neondatabase/serverless");
require("dotenv").config();

const sql = neon(process.env.DATABASE_URL);

// Dashboard page
router.get("/", async (_req, res) => {
  const links = await sql`SELECT * FROM links ORDER BY created_at DESC`;
  res.render("dashboard", { links });
});

// Stats page
router.get("/code/:code", async (req, res) => {
  const rows = await sql`SELECT * FROM links WHERE code = ${req.params.code}`;
  if (rows.length === 0) return res.status(404).send("Not found");

  res.render("stats", { link: rows[0] });
});

module.exports = router;
