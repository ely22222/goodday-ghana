# Goodday surplus food pilot

A static, mobile-friendly MVP for Ghanaian food shops to post end-of-day bundles
and for customers to reserve them for in-person pickup. Prices are displayed in
Ghanaian cedis (GHS), and shops can tag deals with any of Ghana's 16 regions.
Local-only sample deals include banku, fufu, tuo zaafi (TZ), jollof rice, and
fried rice, with locations in Greater Accra, Ashanti, Northern, and Central
regions.

## Run the connected app locally

Serve this folder at `http://127.0.0.1:8780` to use the configured shared
backend locally. No build step or package install is required. The shared
database is currently empty; sample deals are not uploaded to it.

## Shared nationwide listings

Goodday is connected to its own Supabase project; its schema, row-level
security policies, reservation function, and email/password authentication are
configured. The project is separate from the personal-details site in the
parent folder. Its database starts empty: real shops must create accounts and
post their own listings.

Email/password shop sign-in is enabled and email confirmation is required. The
current Supabase authentication redirect is configured for the local address
`http://127.0.0.1:8780`. Before deployment, host the whole `surplus-saver`
folder over HTTPS and add the production URL to Supabase Authentication's Site
URL and allowed Redirect URLs. Configure a production email provider (SMTP)
before onboarding shops. The project URL and browser-safe publishable key are
stored in `supabase-config.js`; never put a `service_role` or secret key in
that file.

The schema enables row-level security: shop accounts can manage their own
listings and reservations, while the public reservation function locks stock
to prevent overselling. Existing local-demo data is not automatically uploaded.

## Try the main flows

- Browse and filter real shop listings by any Ghana region.
- Reserve a bundle to get a pickup code and update availability.
- In the shop dashboard, create an account, post deals, and mark pickups.
- Prices are displayed in Ghanaian cedis (GHS).

The app does not process payments or send pickup notifications. Reservations
are paid in person. Before taking real orders, test the setup with a few shops,
configure email delivery and spam protections, and agree on shop/customer terms.

## Revenue hypothesis

Pilot with a few shops first. Once shops see repeat sales from the tool, test a
monthly shop subscription in cedis rather than charging customers at checkout.
Validate the price with local shops before building billing or investing in a
marketplace.
