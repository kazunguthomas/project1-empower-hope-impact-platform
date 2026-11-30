# Deployment & Setup Guide

## Requirements

- Node.js 18 or newer
- npm
- A Supabase project

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set your Supabase project URL and anon key.
   Never commit `.env` or service-role keys.

3. Apply the SQL files in `supabase/migrations/` to your Supabase project in
   filename order.

4. Start the development server:

   ```sh
   npm run dev
   ```

## Build and deploy

Create a production build with:

```sh
npm run build
```

Deploy the generated `dist/` directory to a static hosting provider. Configure
the host to serve `index.html` for client-side routes, and provide
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build-time environment
variables.

Deploy Supabase Edge Functions from `supabase/functions/` only after reviewing
their code and configuring the required server-side secrets in Supabase. Keep
service-role keys and other secrets out of frontend variables and source
control. Create any test accounts manually with unique credentials in an
isolated test project.
