require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL });
c.connect()
  .then(() => c.query(
    "SELECT id, attendee_name, attendee_mobile FROM bookings WHERE status='confirmed' AND attendee_mobile IS NOT NULL AND attendee_mobile != '' LIMIT 5"
  ))
  .then(r => { console.log(JSON.stringify(r.rows)); c.end(); })
  .catch(e => { console.error(e.message); c.end(); });
