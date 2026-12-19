# Onboarding v1

A new installation uses one random UUID to select A or B with equal probability.
A includes the example card. B skips it and shows the simulated trial offer.
This comparison measures the effect of the entire walkthrough. It cannot isolate
the effect of the trial offer. The test chooser sends no events.

An authorized admin can request `GET /api/me/admin/onboarding` with a Clerk
session token. The report returns one row per version. It excludes personal IDs.

- `starts` counts installations that reported the welcome screen, including people who left.
- `signups` counts unique accounts that Clerk created at or after the server recorded the start.
- `returning_users` counts linked accounts that predate the start.
- `signup_percent` divides signups by starts and multiplies by 100. It is null before the first start.

Results are cumulative. A recent start can convert later. Account deletion removes
the linked row. A reinstall can add another start. Offline starts can go unreported.
If the first successful start report arrives after account creation, the server
classifies the account as returning. The public start endpoint accepts unauthenticated
events. The server verifies each account with Clerk.

Use a new experiment version if you change the walkthroughs after rollout.
