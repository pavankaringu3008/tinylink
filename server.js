// server.js - main app
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const apiRoutes = require('./routes/api');
const db = require('./db');
const validator = require('validator');
const path = require('path');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Health endpoint
app.get('/healthz', (req, res) => {
  return res.json({ ok: true, version: '1.0', uptime_seconds: process.uptime() });
});

// API routes
app.use('/api', apiRoutes);

// Dashboard - GET /
app.get('/', async (req, res) => {
  try {
    const q = await db.query('SELECT code, target_url, clicks, last_clicked, created_at FROM links ORDER BY created_at DESC');
    res.render('index', { links: q.rows, baseUrl: process.env.BASE_URL || '' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Stats page - GET /code/:code
app.get('/code/:code', async (req, res) => {
  const code = req.params.code;
  try {
    const q = await db.query('SELECT code, target_url, clicks, last_clicked, created_at FROM links WHERE code=$1 LIMIT 1', [code]);
    if (q.rowCount === 0) return res.status(404).send('Not found');
    res.render('stats', { link: q.rows[0], baseUrl: process.env.BASE_URL || '' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Redirect - GET /:code  (must be after /code route)
app.get('/:code', async (req, res) => {
  const code = req.params.code;
  const CODE_REGEX = /^[A-Za-z0-9]{6,8}$/;
  if (!CODE_REGEX.test(code)) return res.status(404).send('Not found');

  try {
    // use transaction to increment and get url
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const q = await client.query('SELECT target_url FROM links WHERE code=$1 FOR UPDATE', [code]);
      if (q.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).send('Not found');
      }
      const target = q.rows[0].target_url;
      await client.query('UPDATE links SET clicks = clicks + 1, last_clicked = now() WHERE code=$1', [code]);
      await client.query('COMMIT');
      // 302 redirect
      return res.redirect(302, target);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`TinyLink listening on port ${PORT}`);
});
