# Empower Hope Platform

Empower Hope's impact intelligence platform supports program delivery, learning,
and community outcomes. It is built with React, TypeScript, Vite, Tailwind CSS,
and Supabase.

## Features

- Beneficiary, program, education, scholarship, and mentorship management
- Learning reflections, timelines, competency tracking, and portfolios
- Projects, evidence, innovation, and career-readiness tools
- Donations, donors, volunteers, partners, reporting, and analytics
- Supabase authentication, database, edge functions, and real-time updates

## Getting started

1. Install [Node.js](https://nodejs.org/) 18 or newer.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and set your own Supabase URL and anon key.
4. Apply the SQL migrations in `supabase/migrations/` in filename order.
5. Run `npm run dev`.

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for build and deployment
instructions.

## Configuration and security

Do not commit `.env` files, service-role keys, or other credentials. Frontend
Supabase values are exposed in browser builds; configure database permissions
and row-level security in your own Supabase project before deployment.

Create test users manually in an isolated Supabase project using unique
credentials. This repository does not include demo logins or a demo-user
seeding function.
