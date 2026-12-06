import express from 'express';
import multer from 'multer';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const required = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'GBP_ACCOUNT_ID', 'GBP_LOCATION_ID'];
let cached = null;
let cacheUntil = 0;
let pending = null;

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

async function getAccessToken() {
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    grant_type: 'refresh_token'
  });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || 'Google OAuth token refresh failed');
  return data.access_token;
}

async function fetchAllReviews() {
  const token = await getAccessToken();
  const parent = `accounts/${encodeURIComponent(process.env.GBP_ACCOUNT_ID)}/locations/${encodeURIComponent(process.env.GBP_LOCATION_ID)}`;
  const all = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({ pageSize: '50', orderBy: 'updateTime desc' });
    if (pageToken) query.set('pageToken', pageToken);
    const response = await fetch(`https://mybusiness.googleapis.com/v4/${parent}/reviews?${query}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Google Business Profile reviews request failed');
    all.push(...(data.reviews || []));
    pageToken = data.nextPageToken || '';
    if (all.length > 10000) throw new Error('Review list exceeded safety limit');
  } while (pageToken);
  return all;
}

app.get('/api/reviews', async (_req, res) => {
  const missing = required.filter(key => !process.env[key]);
  if (missing.length) return res.status(503).json({ error: 'Google Business Profile connection is not configured yet.' });
  if (cached && Date.now() < cacheUntil) return res.json(cached);
  try {
    pending ||= fetchAllReviews();
    const reviews = await pending;
    cached = { reviews, count: reviews.length, updatedAt: new Date().toISOString() };
    cacheUntil = Date.now() + 5 * 60 * 1000;
    res.json(cached);
  } catch (error) {
    res.status(502).json({ error: 'Could not load Google reviews right now.' });
  } finally { pending = null; }
});

const projectConfig = () => ({
  url: process.env.SUPABASE_URL?.replace(/\/$/, ''),
  anon: process.env.SUPABASE_ANON_KEY,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  bucket: process.env.SUPABASE_PROJECTS_BUCKET || 'dwc-projects',
  admins: (process.env.ADMIN_EMAILS || '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean)
});
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 }, fileFilter: (_req, file, done) => {
  if (['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.mimetype)) done(null, true);
  else done(new Error('Upload a JPG, PNG, WebP or AVIF image.'));
} });

async function requireProjectAdmin(req, res, next) {
  const cfg = projectConfig();
  if (!cfg.url || !cfg.anon || !cfg.service || !cfg.admins.length) return res.status(503).json({ error: 'Project uploads need Supabase setup.' });
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sign in with an authorized admin account.' });
  try {
    const check = await fetch(`${cfg.url}/auth/v1/user`, { headers: { apikey: cfg.anon, Authorization: `Bearer ${token}` } });
    const user = check.ok ? await check.json() : null;
    if (!user?.email || !cfg.admins.includes(user.email.toLowerCase())) return res.status(403).json({ error: 'This account is not authorized to manage projects.' });
    req.projectAdmin = user;
    next();
  } catch { res.status(502).json({ error: 'Could not verify the admin session.' }); }
}

app.get('/api/admin/config', (_req, res) => {
  const cfg = projectConfig();
  res.json({ configured: Boolean(cfg.url && cfg.anon && cfg.service && cfg.admins.length), url: cfg.url || '', anonKey: cfg.anon || '' });
});

app.get('/api/projects', async (_req, res) => {
  const cfg = projectConfig();
  if (!cfg.url || !cfg.service) return res.json({ projects: [] });
  try {
    const response = await fetch(`${cfg.url}/rest/v1/projects?select=id,title,category,description,image_url,created_at&is_published=eq.true&order=created_at.desc`, { headers: { apikey: cfg.service, Authorization: `Bearer ${cfg.service}` }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Project catalogue unavailable');
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ projects: await response.json() });
  } catch { res.status(502).json({ error: 'Could not load new projects.' }); }
});

app.post('/api/admin/projects', requireProjectAdmin, upload.single('image'), async (req, res) => {
  const cfg = projectConfig();
  const title = String(req.body.title || '').trim();
  const category = String(req.body.category || '').trim();
  const description = String(req.body.description || '').trim();
  if (!title || title.length > 120 || !category || category.length > 80 || !description || description.length > 2000 || !req.file) return res.status(400).json({ error: 'Add a title, category, description, and project image.' });
  const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' })[req.file.mimetype];
  const objectPath = `${randomUUID()}.${ext}`;
  const storageUrl = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${objectPath}`;
  try {
    const imageResponse = await fetch(storageUrl, { method: 'POST', headers: { apikey: cfg.service, Authorization: `Bearer ${cfg.service}`, 'Content-Type': req.file.mimetype, 'Cache-Control': 'max-age=31536000' }, body: req.file.buffer });
    if (!imageResponse.ok) throw new Error('Image upload failed. Check the storage bucket setup.');
    const imageUrl = `${cfg.url}/storage/v1/object/public/${encodeURIComponent(cfg.bucket)}/${objectPath}`;
    const response = await fetch(`${cfg.url}/rest/v1/projects`, { method: 'POST', headers: { apikey: cfg.service, Authorization: `Bearer ${cfg.service}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ title, category, description, image_url: imageUrl, is_published: true }) });
    const rows = await response.json();
    if (!response.ok) throw new Error(rows.message || 'Could not save the project details.');
    res.status(201).json({ project: rows[0] });
  } catch (error) { res.status(502).json({ error: error.message || 'Could not save the project.' }); }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 12 MB or smaller.' : 'Image upload was rejected.' });
  if (error) return res.status(400).json({ error: error.message || 'Request could not be processed.' });
  res.status(500).json({ error: 'Unexpected server error.' });
});

app.use(express.static(root, { extensions: ['html'] }));
app.listen(port, () => console.log(`Dream World Constructions site listening on http://localhost:${port}`));
