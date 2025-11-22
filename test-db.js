const pool = require('./src/db');

(async () => {
  try {
    const res = await pool.query("SELECT NOW()");
    console.log("DB connected:", res.rows);
  } catch (err) {
    console.error("DB ERROR:", err);
  }
})();
