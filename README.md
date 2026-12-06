# Dream World Constructions website

## Run locally

1. Install Node.js 20 or later.
2. In this folder, run `npm install`.
3. Copy `.env.example` to `.env` and configure the values below.
4. Run `npm start` and open `http://localhost:3000`.

## Project admin and unlimited gallery entries

Open `http://localhost:3000/admin.html`. The page is intentionally not linked from public navigation. Supabase Auth must be configured and the signed-in email must appear in `ADMIN_EMAILS`. Uploads accept JPG, PNG, WebP, or AVIF up to 12 MB. There is no hard-coded project count limit. Published projects are added to the existing Projects card layout.

### Supabase setup

1. Create a Supabase project and create an Auth user for each administrator.
2. Create a **public** Storage bucket named `dwc-projects`, allow only `image/jpeg`, `image/png`, `image/webp`, `image/avif`, and set its file limit to 12 MB. Public access allows visitors to see published project images; only the server uses the secret key to upload.
3. Run `supabase-schema.sql` in the Supabase SQL editor. Row Level Security is enabled and browser roles have no table write policies; the Express server uses the service-role key after checking the Supabase Auth token and the email allowlist.
4. Copy `.env.example` to `.env`. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, the bucket name, and `ADMIN_EMAILS` (comma-separated exact admin email addresses). Keep `.env` and the service-role key private; never place the service-role key in browser code or commit it.

Project images/details are stored in Supabase. The page can accept any number of projects. Contact numbers are listed on the Contact page.

## Google reviews

The Projects page reads `/api/reviews`. The server uses the Google Business Profile Reviews API, requests every page, caches results for five minutes, and the page refreshes its review list every five minutes. This requires an approved Business Profile API project and OAuth values in `.env`. Review photos are opened on Google Maps; the review-list API does not provide customer-uploaded review photos.