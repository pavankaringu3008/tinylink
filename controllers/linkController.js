const Link = require('../src/models/linkModel');
const { validateCode, validateUrl } = require('../utils/validators');

function randomCode(length = 6) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i=0;i<length;i++) s += chars[Math.floor(Math.random()*chars.length)];
  return s;
}

// POST /api/links
async function createLink(req, res) {
  try {
    let { target_url, code } = req.body;
    if (!target_url) return res.status(400).json({ error: 'target_url is required' });
    if (!validateUrl(target_url)) return res.status(400).json({ error: 'Invalid URL' });

    // if code provided validate uniqueness and regex
    if (code) {
      if (!validateCode(code)) return res.status(400).json({ error: 'Invalid code format. Must match [A-Za-z0-9]{6,8}' });
      const existing = await Link.getLink(code);
      if (existing) return res.status(409).json({ error: 'Code already exists' });
    } else {
      // generate code, check uniqueness (loop a few times)
      let tries = 0;
      do {
        code = randomCode(6); // default 6; random 6-char
        tries++;
        var existing = await Link.getLink(code);
      } while (existing && tries < 5);
      if (existing) return res.status(500).json({ error: 'Could not generate unique code, try again' });
    }

    const created = await Link.createLink({ code, target_url });
    const base = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
    res.status(201).json({
      code: created.code,
      target_url: created.target_url,
      short_url: `${base}/${created.code}`
    });
  } catch (err) {
    if (err.code === '23505') { // unique violation
      return res.status(409).json({ error: 'Code already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/links
async function listLinks(req, res) {
  try {
    const rows = await Link.getAllLinks();
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

// GET /api/links/:code
async function getLinkStats(req, res) {
  try {
    const code = req.params.code;
    const link = await Link.getLink(code);
    if (!link) return res.status(404).json({ error: 'Not found' });
    res.json(link);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

// DELETE /api/links/:code
async function deleteLink(req, res) {
  try {
    const code = req.params.code;
    const existed = await Link.deleteLink(code);
    if (!existed) return res.status(404).json({ error: 'Not found' });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = {
  createLink,
  listLinks,
  getLinkStats,
  deleteLink
};
