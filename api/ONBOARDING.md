# Onboarding v1

A new installation uses one random UUID to select A or B with equal probability.
Both variants include the example card. Only B shows the paywall.
Sandbox installs use a separate random assignment and send no conversion events.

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
