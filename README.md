# TROVIO Academy — starter

Custom course-selling platform starter for `learn.trovioecom.com`.

## Current status

- A dedicated Supabase project named **TROVIO Academy** has been created in the Trovio E com organization.
- The initial database schema and row-level security policies have been deployed and checked.
- This repository starter contains the first responsive public-facing homepage UI.
- Login, student dashboard, instructor dashboard, course player, payment checkout, video delivery and certificates are planned implementation phases; they are not yet connected in this starter.

## Stack

- Next.js App Router + TypeScript
- Supabase Auth, PostgreSQL and Row Level Security
- Cloudflare Stream or Mux for protected video delivery (provider selection pending)
- Razorpay for INR and Stripe for AED/international payments (merchant account and country eligibility to be confirmed)

## Run locally

1. Install Node.js LTS.
2. Extract this project.
3. Run `npm install`.
4. Copy `.env.example` to `.env.local`.
5. Add the Supabase publishable key from the TROVIO Academy project settings.
6. Run `npm run dev` and open `http://localhost:3000`.

## Supabase project

- Project ref: `uiojpqlveoetsbclmwxi`
- Project URL: `https://uiojpqlveoetsbclmwxi.supabase.co`
- Region: `ap-south-1` (Mumbai)

Never put a Supabase secret/service-role key in browser code or any `NEXT_PUBLIC_` variable.

## Next implementation milestones

1. Authentication, profiles and role provisioning.
2. Course catalogue connected to the database.
3. Admin and instructor course authoring.
4. Student dashboard and lesson player.
5. Payment order creation, verified webhooks and enrolment automation.
6. Protected video playback, quizzes and certificates.
7. Email/WhatsApp notifications, analytics and production deployment.

## Domain

After the application is deployed to a hosting provider, configure `learn.trovioecom.com` as a custom domain there and add the DNS records supplied by that provider. The domain is not connected yet.
