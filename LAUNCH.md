# Launch guide

This folder is prepared as a Node.js Express web service for Render. `render.yaml` defines the service commands and health endpoint. Render can build from a Git repository and provides a temporary `onrender.com` address; a custom domain can be attached later.

Before publishing:

1. Put this folder in a Git repository connected to Render. Keep the repository private if it contains business assets.
2. Configure the environment variables from `.env.example` in Render. For project uploads, finish the Supabase setup in `README.md`, create an Auth user, and add that email to `ADMIN_EMAILS`.
3. To show live Google reviews, complete Google Business Profile API approval and OAuth setup, then add the `GOOGLE_*`, `GBP_ACCOUNT_ID`, and `GBP_LOCATION_ID` values. Without those values, the page still links to the Google reviews listing, but the dynamic review list is unavailable.
4. Deploy the Render Blueprint or create a Node web service with build command `npm install`, start command `npm start`, and health check `/health`.
5. Add a custom domain in Render only after deciding which domain to use; set its DNS records at the domain registrar.

Never commit `.env` or share the Supabase service-role key publicly. Set secrets in the host's environment settings.
