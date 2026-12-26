// Runs once a day (crons in vercel.json): takes abnormal scores off the score curves. It needs no
// password, since it only applies the fixed rule in abnormal-scores.js and answers with counts.
import { sweep } from '../abnormal-scores.js';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  try {
    res.statusCode = req.method === 'GET' ? 200 : 405;
    res.end(JSON.stringify(req.method === 'GET' ? await sweep() : { error: 'Method unavailable' }));
  } catch {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: 'Sweep failed.' }));
  }
}
