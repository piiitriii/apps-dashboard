# My Apps Dashboard

One private page for the stats of all my apps: Rumah Hantu Tycoon, Sorak and piiitriii.com so far.

## Put it online
In Cloudflare: Workers & Pages > Create > Import a repository > apps-dashboard. Each push to `main` then deploys it.
The rumah-hantu-tycoon Worker must already have its `Stats` entrypoint, or the first deploy fails.

## Secrets (Worker > Settings > Variables and Secrets)
- DASH_KEY: the dashboard password, 16 characters or more
- SORAK_SERVICE_ACCOUNT: the whole JSON key file of a Google service account in Sorak's Firebase project,
  with only the roles "Cloud Datastore Viewer" and "Firebase Authentication Viewer"

Never put either value in the code.

## Plans and costs
The Plans tab keeps development plans and the Costs tab keeps spending, both in this Worker's own database.
Cost totals are worked out from the amount, how often it is paid and the first payment date, so they assume the price has not changed.

## Adding an app
Write one file in worker/apps/ and list it in worker/apps/index.js.
