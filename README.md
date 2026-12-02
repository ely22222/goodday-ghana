# Goodday surplus food pilot

A mobile-friendly app for Ghanaian food shops to post end-of-day bundles and
for customers to reserve them for pickup. Prices are displayed in Ghanaian
cedis (GHS), and shops can tag deals with any of Ghana's 16 regions.
Local-only sample deals include banku, fufu, tuo zaafi (TZ), jollof rice, and
fried rice, with locations in Greater Accra, Ashanti, Northern, and Central
regions.

## Run the connected app locally

Serve this folder at `http://127.0.0.1:8780` to use the configured shared
backend locally. No build step or package install is required. The shared
database is currently empty; sample deals are not uploaded to it.

## Shared nationwide listings

Goodday is connected to its own Supabase project; its schema, row-level
security policies, email/password authentication, and four payment Edge
Functions are deployed. Paystack is configured in test mode, but checkout has
not yet been verified end to end. The project is separate from the
personal-details site in the parent folder. Its database starts empty: real
shops must create accounts and post their own listings.

The app is hosted over HTTPS at
`https://ely22222.github.io/goodday-ghana/` from the public
`ely22222/goodday-ghana` GitHub repository. Supabase Authentication's Site URL
and allowed Redirect URLs include the production site and the local test URL.
Email/password shop sign-in is enabled and email confirmation is required.
Configure a production email provider (SMTP) before onboarding shops. The
project URL and browser-safe publishable key are stored in
`supabase-config.js`; never put a `service_role` or secret key in that file.

The schema enables row-level security: shop accounts can manage their own
listings and reservations. Payment holds lock stock during checkout, and only
server-verified Paystack transactions create paid reservations and pickup
codes. Existing local-demo data is not automatically uploaded.

## Try the main flows

- Browse and filter real shop listings by any Ghana region.
- Test paying for a bundle by card or Mobile Money and receive a pickup code
  after server-side payment verification; first add a shop listing and verify
  the test credentials.
- In the shop dashboard, create an account, post deals, and mark pickups.
- Prices are displayed in Ghanaian cedis (GHS).

Local demo reservations remain pay-at-pickup; online checkout is available only
when the Supabase payment functions and Paystack merchant credentials have been
configured.

## Configure Paystack checkout

The browser never receives a Paystack secret. Checkout initialization,
transaction verification, webhook signature checks, inventory holds, and
reservation creation run in Supabase Edge Functions.
The functions are public endpoints by design (customer checkout has no shop
login); webhook requests are authenticated with Paystack's HMAC signature and
the database RPCs remain service-role-only. Add rate limiting or a CAPTCHA
before broad public promotion.

1. In the Supabase SQL Editor for the Goodday project, run the complete
   `supabase-schema.sql` file. This adds payment-intent tracking and removes
   the old public reservation RPC so it cannot bypass checkout.
2. Create and verify a Paystack business account. Start with Paystack test
   credentials; do not put a secret key in `supabase-config.js`, the website,
   or a public repository.
3. Install and authenticate the Supabase CLI, then link it to the Goodday
   project and deploy all four functions from this folder:

   ```powershell
   supabase login
   supabase link --project-ref ohhkkpldpkfagoczwtgg
   supabase functions deploy create-paystack-checkout
   supabase functions deploy verify-paystack-payment
   supabase functions deploy paystack-webhook
   supabase functions deploy expire-payment-holds
   ```

4. In Supabase Dashboard → Edge Functions → Secrets, set:
   - `PAYSTACK_SECRET_KEY` to the Paystack test secret key (later replace it
     with the live secret only after test transactions pass).
   - `GOODDAY_SITE_URL` to `https://ely22222.github.io/goodday-ghana/`.
   Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge
   Functions by default; do not copy the service-role key into the website.
   Set these only in Supabase's secret manager. Never share them in chat or
   commit them to the repository.
5. In Paystack Dashboard, set the webhook URL to
   `https://ohhkkpldpkfagoczwtgg.supabase.co/functions/v1/paystack-webhook`.
   Paystack signs webhook events; the function verifies that signature before
   recording a payment.
6. Publish the updated static files after the SQL and functions are deployed.
   Test with Paystack test mode: card and Ghana Mobile Money, successful and
   failed payments, duplicate webhook delivery, and checkout expiry. The app
   holds inventory for 15 minutes; expired holds are cleared on feed refresh
   and before another checkout is started.

The user must have a Paystack merchant account before live checkout can be
tested. This code cannot accept live payments until that account is approved,
the live secret is configured in Supabase, and the updated frontend is
published. Check the Paystack dashboard for the result of any refund requests.
Configure production email delivery and agree on shop/customer terms before
onboarding shops.

## Revenue hypothesis

This implementation charges customers per reservation. Shop subscriptions are
not enabled; validate the customer checkout and shop economics before adding a
subscription plan.
