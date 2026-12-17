# Handoff: Leaders' Monthly Pledges and payment gateways

Branch `feat/leader-pledges-and-payments`, six commits, one per layer:

1. Schema and migration (`ehc-backend/prisma/migrations/20261214090000_leader_pledges_and_payment_providers`)
2. Payment gateways: Paystack, Flutterwave, OPay (`ehc-backend/src/payments`, `ehc-backend/src/giving`)
3. Pledges backend, payment crediting and reminders (`ehc-backend/src/leader-pledges`)
4. Leader dashboard (`everlasting-hills-church/components/dashboard/leader-pledges`)
5. Pastor and Admin page (`/dashboard/giving/pledges`)
6. Give page gateway choice (`components/give`, `app/(public)/give/callback`)

## Deploy in this order

1. **Run the migration first**, through the "Production database migration" workflow, with approval:
   `gh workflow run migrate.yml --ref feat/leader-pledges-and-payments -f confirmation=BASELINE_RECORDED_AND_BACKUP_VERIFIED`
   The new code reads `GivingRecord.provider`, `purpose` and `metadata`. Deploying the code before the migration breaks online giving and the giving analytics.
2. Then merge to develop, and develop to master.

## Settings (Cloud Run, backend)

| Setting | Needed for |
|---|---|
| `PAYSTACK_SECRET_KEY` | Paystack. Not set on the live API yet (`/giving/providers` returns `[]`). |
| `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH` | Flutterwave. The hash is the "secret hash" you type on the Flutterwave dashboard's webhook page. |
| `OPAY_MERCHANT_ID`, `OPAY_PUBLIC_KEY`, `OPAY_SECRET_KEY` | OPay Checkout |
| `OPAY_BASE_URL` | Optional. Defaults to live; use `https://testapi.opaycheckout.com` to test. |
| `PUBLIC_API_URL` | This API's public address, so OPay is told where to send its callback |
| `CRON_SECRET` | Already set; protects the reminder job |

A gateway appears on the Give page and in "Pay this month" only when its keys are set. With none set, online payment answers 503 and people are pointed to bank transfer.

### Webhook addresses to enter on each gateway's dashboard

- Paystack: `<API>/giving/webhook` (unchanged)
- Flutterwave: `<API>/giving/webhook/flutterwave`
- OPay: sent per payment from `PUBLIC_API_URL`; `<API>/giving/webhook/opay`

A webhook is only ever used to learn which reference to check. The result always comes from asking the gateway itself, and a payment is credited only if the amount and currency match what we asked for.

**Test Flutterwave and OPay with sandbox keys before going live.** The integration follows their public APIs but has only been tested against mocked responses here.

## Daily reminder job (Cloud Scheduler)

- Job: `POST <API>/jobs/leader-pledge-reminders`
- Header: `X-Cron-Secret: <CRON_SECRET>`
- Schedule: `0 8 * * *`, time zone `Africa/Lagos`

It emails two days before a leader's due date and once from three days late if unpaid. Each email is logged under a unique (pledge, month, kind), so rerunning the job never sends twice.

## How it works

- **Who pledges:** leaders holding one of the church's eligible roles, checked on the server on every request. The default is Pastor, Admin Head, Admin (legacy name) and Unit Lead; it can be changed on the admin page. Members and visitors get `{ eligible: false }` and 403 on every pledge action.
- **Admin page:** Pastor, Admin and Super Admin (ADMIN and above). Unit leads and HODs are refused, in the menu and by the API.
- **Nothing shows to leaders until a campaign is created and activated** on Giving > Leaders' pledges. Only one campaign can be active at a time.
- **Money** is stored as BIGINT kobo. Months are "YYYY-MM" in Africa/Lagos. A due day of 29 to 31 falls on the last day of a shorter month.
- **Revisions:** edits, pauses and cancellations write a revision effective from the next month with nothing paid. Coverage and "expected" use the terms in force for each month.
- **Totals** (pledged, received, outstanding, month by month) are computed in SQL.

## Where this differs from the spec, and why

- **church_id and RLS:** this app is one church (`tenantId`), and the API enforces access rather than per-user database policies. RLS is switched on with no policies on every new table, like the rest of the database.
- **The reminder endpoint** is `/jobs/leader-pledge-reminders`, the app's existing Cloud Scheduler entry point, not `/internal/jobs/pledge-reminders`.
- **Shared Zod schema:** the website and the API are separate packages. The website keeps a copy of the form rules, and a test checks it against the server's schema file.
- **ADMIN_HEAD** was added to the default eligible roles, because admins are granted ADMIN_HEAD today and plain ADMIN survives only on old grants.

## Replaced

The earlier building pledge, stored as form submissions of type `leader-pledge:building`, is replaced. Its old page redirects to the new one. Any old test records of that type can be deleted; they are no longer read.

## Tests

- **Backend:** `src/leader-pledges` and `src/giving`, 29 tests.
- **Frontend:** `components/dashboard/leader-pledges`, 12 tests.
- **Coverage:** eligibility, unit leads refused from the admin API, another church's pledge unreachable, idempotent pledge creation, gateway payments credited once, reminders never sent twice, due dates in short months, coverage across revisions, and webhook signatures.
