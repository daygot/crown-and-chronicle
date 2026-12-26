# Crown & Chronicle · Gilded Court on Cloudflare

This package runs the complete game on one HTTPS hostname. The root page and game files are public. Guest Endless saves stay in the browser. **Sign in** opens the authenticated game at `/api/play` and offers a choice if the browser has a guest save. It is based on [codex/gilded-court at f434e84](https://github.com/daygot/crown-and-chronicle/tree/f434e846a78b75fbd571eb4b298e044e9593d40f). Unzip it into a fresh folder and run commands from the directory containing `wrangler.json`. No GitHub connection is required.

**Review boundary.** Section 1 uses local storage and test identities. Sections 2–4 describe future account changes, resource creation, migrations and release. Obtain approval before those steps. There is no automatic deployment workflow. Use a new Worker name, hostname, bucket and database to keep the preview and its data intact.

## 1. Verify locally

Use Node.js 24 with npm. The lockfile pins the Worker dependencies and tools. Run each command in order.

```sh
npm ci
npm test
npm run build
npm run validate
npm run cf:migrate:local
npm run cf:check
```

- The first build and validation exercise the original preview. For a playable local demo, run `npm run dev` and open [localhost:5173](http://127.0.0.1:5173). It uses one simulated account and temporary data. Keep it on loopback.
- The migration command applies the two SQL files to local D1. A second run should report no pending migrations.
- The Cloudflare check runs Wrangler in dry-run mode and exercises its output in Miniflare with disposable D1, R2, generated signing keys and a local substitute for the team's public-key endpoint. It verifies authentication, static files, origin checks, cross-device saves, conflicts, room access and expiry. It does not create a Cloudflare application.
- `npm run cf:dev` starts Wrangler on loopback. The template deliberately returns HTTP 503 until configured. The production Worker has no local login bypass. Use the tests for authenticated development.
- The checked-in file is a template. Do not release it directly. The production copy is ignored by Git. Keep credentials out of configuration, browser code, shell history and commits.

## 2. Set up access after approval

Use a Cloudflare account with Workers, D1, R2 and Zero Trust enabled, plus an active DNS zone. Choose a dedicated unused hostname such as `play.yourdomain.com`. Check for conflicting DNS records, Workers, Access policies and build automations. Review usage limits and billing. Each game file and room poll invokes the Worker.

1. In Zero Trust, configure an identity provider, preferably one with MFA. [One-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) lets players verify their email address. Check the available user seats before inviting players.
2. In **Access controls → Applications**, create a **Self-hosted** application for that exact public hostname. Set the path to **api** so Access protects `/api/play`, `/api/dynasty` and `/api/room`. Use an **Allow** policy restricted to an approved login method or a list of invited email addresses. Avoid Everyone, Bypass, service-token policies and narrower path exceptions. Use a finite session duration. Keep the Access application in place throughout release and rollback.
3. Record the team URL in the form `https://your-team.cloudflareaccess.com` and the application's 64-character audience tag from its settings. The issuer and audience identify the application. Wrangler authenticates separately using your local Cloudflare login.
4. Keep R2 private, disable public bucket URLs and avoid cache rules that override private responses. Leave Workers.dev and preview URLs disabled. Serve the hostname over HTTPS and redirect HTTP to HTTPS at the edge. Avoid script rewriting or injected analytics unless tested with the page's content security policy.

[Application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) · [Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) · [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## 3. Create isolated storage and prepare the production file after approval

Authenticate with Wrangler. Verify the selected account before creating anything. If you use multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` for the intended account in your shell. The resource names below match the template. Change names first if they are in use. Decline automatic edits to the template.

```sh
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create crown-gilded-saves --no-update-config
npx wrangler d1 create crown-gilded-rooms --no-update-config
node -e "require('node:fs').copyFileSync('wrangler.json','wrangler.production.json',1)"
```

The copy command refuses to overwrite an existing production file. Edit only `wrangler.production.json` for the following values.

| Field | Value |
|---|---|
| `name` | New Worker name, default `crown-gilded-court` |
| `routes[0].pattern` | Exact Access hostname without scheme, wildcard or path |
| `vars.GAME_ORIGIN` | Same hostname with `https://` and no trailing slash |
| `vars.ACCESS_ISSUER` | Team URL from section 2 without a trailing slash |
| `vars.ACCESS_AUD` | Application audience tag, distinct from the Cloudflare account ID |
| `r2_buckets[0].bucket_name` | New private bucket name |
| `d1_databases[0].database_name` | New D1 database name |
| `d1_databases[0].database_id` | UUID returned by D1 creation |

Keep `worker/cloudflare.js` as the entry point, `run_worker_first` enabled and the bindings `ASSETS`, `BUCKET` and `DB` unchanged. Run the local release check.

```sh
npm run cf:preflight
```

This validates values and performs a Wrangler dry run. Check the output for the intended resources. It cannot verify account ownership, actual Access policy, DNS or live login.

## 4. Migrate and deploy only with release approval

Review the approved account, new hostname, bindings and pending SQL before executing writes. Migration 0000 creates the rooms table with revision, expiry and state. Migration 0001 adds the expiry index. Wrangler tracks the filenames in D1. Use these migrations on a fresh database. If a database already has tables or data, stop and reconcile its schema and migration history before applying anything.

```sh
npx wrangler d1 migrations list DB --remote --config wrangler.production.json
npx wrangler d1 migrations apply DB --remote --config wrangler.production.json
npx wrangler d1 migrations list DB --remote --config wrangler.production.json
npx wrangler deploy --config wrangler.production.json
```

Confirm the second list shows no pending migrations before deploying. The final command publishes the Worker and assets and attaches the custom domain. Decline any unexpected overwrite or DNS replacement. Use the configured HTTPS address after certificate issuance. No Git push is needed.

### Verify the live release

1. In a signed-out private window, open the root, a direct asset and both API URLs. The game and assets should load directly. Check that both APIs and `/api/play` require authentication. Confirm that guest play can start without a cloud request.
2. Choose **Sign in** and authenticate. Verify the title, audio, portraits, **Cloud synced** and **Rival Kingdoms**. If sign-in loops, check the Access application path and policy, issuer, audience and cookie settings. HTTP 503 can indicate missing configuration or unavailable storage. HTTP 403 can indicate an origin or account mismatch.
3. Start an Endless run on one device. Recruit a figure, use **Save & Quit** and wait for **Cloud synced**. Resume on a second device under the same account. Verify a different user sees only their own save.
4. With two separate accounts, create a room, join with the six-character code, start a match, play a round and rejoin. Confirm the player returns to the same seat.

### Install and play

- **iPhone or iPad** — Open the HTTPS address in Safari, sign in, choose **Share → Add to Home Screen**, enable **Open as Web App** if offered and tap **Add**. Launch the icon and sign in again if prompted.
- **Android** — Open the address in Chrome. Use **Install app** or **Add to Home screen** from the browser menu.
- **Desktop** — Open the same URL in a browser. Use the install option in Chrome or Edge when available, or bookmark it. The game works directly in the browser.

The manifest and icons are public. The home-screen icon opens guest play. Choose **Sign in** to return to the account save. Installation options vary by browser. An internet connection is required to launch, sync or join matches. The app has no offline service worker. During a temporary outage, keep the game open on the original device. Reconnect or renew the session in the same browser using the same account and confirm sync before changing devices. If two versions diverge, compare the summaries before choosing a copy. Classic leaves the Endless slot alone.

Use **Rival Kingdoms → Create a room** and share the code privately with up to three other signed-in users. Each account gets one seat. AI fills vacancies. Room changes use D1 revisions and per-seat sequences. Polls advance expired phases. Rooms become inaccessible after six hours without updates. Expired rows are removed when another room is created.

To sign out, open `/cdn-cgi/access/logout` on the game hostname in the same browser session. [Access logout](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/) can affect other apps in the organization. Close game tabs after use. Local saves remain in browser storage. Use separate browser profiles on shared devices and clear site data only after confirming sync.

## Identity, data and rollback

- The Worker verifies the Access application token against the configured team's rotating public keys using RS256, issuer, application audience, expiry and user claims. It derives a stable opaque ID from the issuer and subject. It ignores the preview identity header. The client owner header only detects an account switch. API writes also require the exact browser origin.
- Each user has a versioned `dynasty/v1/<opaque-id>` object in R2. An ETag conflict returns 409. Retirement writes a versioned empty record to prevent an older device from reviving the save. R2 needs no SQL migration. R2 writes are limited to 5 MiB of JSON and room commands to 1 KiB.
- **A new bucket and database start empty.** To upgrade an existing private installation, keep the Access application, identity provider and storage bindings. Deploy the guest-capable Worker before narrowing the Access path. Before rolling back to a private-only build, restore full-host Access. Other origins' browser storage, preview accounts, existing cloud saves and rooms are separate. Moving historical saves would require verified account mapping and an approved export/import. Never infer ownership from a client header or email alone. Changing Access teams or deleting and re-adding a user can change their [subject ID](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/application-token/).
- Before updates, record the deployed version and back up relevant data. Keep migrations additive and compatible with the previous release. For a faulty update, use the Worker deployment history to restore the last compatible release and verify bindings. A code rollback does not restore R2 or D1. For a failed first launch, deny access at the edge, preserve the data and remove only the newly created domain mapping if needed. Never point the standalone deployment at the preview Worker.

[Workers static asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) · [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) · [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
