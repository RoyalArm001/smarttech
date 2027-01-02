# MySQL rollout on cPanel

Open https://smarttechllc.am/sysadmin on the existing HTTPS Passenger application. Keep new-start.js and forward the original Host header. Route /sysadmin and all its descendants to Node and exclude them from CDN caching. No extra hostname is required. Set STAFF_ORIGIN=https://smarttechllc.am (without a path or trailing slash) and keep SESSION_SECRET private. Restart Passenger after changing settings. An existing STAFF_ORIGIN=https://sysadmin.smarttechllc.am keeps the previous subdomain-only mode until explicitly changed. The two modes do not share sessions. Missing or invalid configuration returns 503.

Staff pages now share the public origin. Review public scripts, including third-party scripts, before enabling this mode. The staff cookie is restricted to /sysadmin, but same-origin scripts can still make authenticated requests. Run `npm run check:admin` from the SmartTech root with DB settings to check the new login page and compare published content against MySQL without writing. Test sign-in separately.

For an existing installation, back up the private .env outside the web root and run `npm run env:prepare` in the application root. This removes old POSTGRES_* and SUPABASE_JWT_SECRET entries, preserves populated MySQL settings, generates a missing SESSION_SECRET and defaults new installations to repository mode. Set DB_USER and DB_PASSWORD in the private file. Quote passwords containing #. Both npm run db and admin/server.js load the root .env. Environment variables supplied by Passenger take precedence. Switch PUBLIC_CONTENT_SOURCE to mysql only after import and verification.

This guide supersedes the public-only configuration in CPANEL.md for MySQL mode.
Keep the existing release and its environment intact. Back up MySQL, PostgreSQL, Auth IDs and storage inventory privately. Verify restoration into a separate staging database. Never upload private exports to the document root.

1. Build with Node 22 using npm ci, npm run build and npm run package:cpanel. Upload deploy/cpanel to a fresh application root outside public_html. Use Node 22 in Setup Node.js App. Run npm ci --omit=dev in the activated application environment. Set variables from .env.example in cPanel and export them separately in the migration shell. Keep mail, Telegram, Supabase and other integration settings. Never copy .env into the web root.
2. Set DB_HOST=localhost, DB_PORT=3306 and DB_NAME to a disposable staging database first. Use a temporary migration user with CREATE, SELECT and INSERT. Check existing tables before proceeding. Abort if any unrelated st_* table exists. Run npm run db -- migrate. The migration runner records checksums. DDL may autocommit. Inspect partial migrations before retrying.
3. With server-side Supabase credentials run npm run db -- export-public /home/ACCOUNT/private/review.json once. The destination directory must already exist outside the release. This uses the existing public projection. Compare all counts, IDs, profile links, translations, image URLs and fields against a consistent PostgreSQL export, including any rows beyond the Supabase API page limit. Remove private fields. Include only allowed public collections. Add a top-level profiles array with id, username and is_active from the private profiles export. This enables additional local blocking of imported accounts. Supabase still owns the login and profile. Append contact_messages as a separate top-level array of records with id and created_at from the private export. Include any file-based request history with unique IDs. The contacts collection is public company information. Never place inquiries there.
4. Run npm run db -- import /home/ACCOUNT/private/review.json then npm run db -- verify. Omitted collections default to the repository snapshot. For isolated fixture testing only, npm run db -- import without a file seeds the snapshot. Imports use plain INSERT in one transaction and fail on duplicates. Compare every document, count and relationship before cutover. Freeze source writes during the final copy or reconcile the delta privately.
5. Supply ST_OWNER_EMAIL and ST_OWNER_PASSWORD (random, 20+ characters) temporarily via shell environment, run npm run db -- owner and unset both. Staff identities are separate from public Supabase users. Set STAFF_ORIGIN=https://smarttechllc.am and SESSION_SECRET to a random 32+ byte secret in the existing runtime. Keep the application root outside the web root. Never serve admin files statically. The single runtime account needs SELECT and UPDATE on st_documents and st_members, SELECT, INSERT and UPDATE on st_inbox and st_staff, SELECT and INSERT on st_media and INSERT on st_audit. Use a separate migration account for DDL.
6. Public startup remains new-start.js. Set PUBLIC_CONTENT_SOURCE=mysql. Restart Passenger. Check /api/content, /api/album, /sitemap.xml, /sitemap-projects.xml, /blog and localized page source. Public /admin and /api/admin must return 404. Test staff login, denial, publish, conflict, logout, profile/avatar access and both forms with sandbox recipients. Bypass CDN cache for HTML, APIs and sitemaps. Only after successful staging repeat on mdvovqwqjkwglcdq_SmartTech with verified backups. Never re-import over existing documents.
7. Roll back by disabling staff access, capturing new inbox rows and audit history, switching Passenger to the previous application root and environment, restarting and purging HTML caches. For content-only fallback set PUBLIC_CONTENT_SOURCE=repository and restart. This also switches lead storage back to the previous integration. Keep all MySQL tables for reconciliation. Restore a previous document by reviewing st_audit.previous_body and publishing it through the editor with the latest revision.

Public accounts, profile edits, avatars, existing storage URLs and password authentication still require Supabase. The staff console edits JSON collections, including new articles with unique lowercase slugs, existing publication slugs and localized SEO title and description. Media accepts hosted links or JPEG, PNG and WebP uploads converted to WebP. Paste the returned path into the desired document. Existing Storage files and public account passwords remain in Supabase.

## Full 100% MySQL cutover (`v1.6`)

To migrate everything into MySQL (`st_documents`, `st_media`, `st_members` profiles + auth + resumes, `st_inbox` contact messages, and `st_staff`) and remove any runtime dependency on Supabase:

```bash
npm run migrate:all
npm run db -- stats
```

`npm run migrate:all` runs all SQL migrations (`001`–`003`), syncs Supabase content/profiles/inbox/storage (when `SUPABASE_*` is configured in `.env`), converts and stores all local and remote images as WebP in `st_media`, and prints actual MySQL table row counts and MB size.

Public accounts (`/login`, `/profile`, `/profile/:username`) and admin member management (`/sysadmin`) run directly against MySQL `st_members` and `st_media` whenever `PUBLIC_CONTENT_SOURCE=mysql` is active. Use `npm run db -- backup /abs/path/backup.json.enc` with `BACKUP_KEY_FILE` outside the repository to create an AES-256-GCM encrypted snapshot.

## Comparing homepage designs

With `PUBLIC_CONTENT_SOURCE=mysql`, open `/new1` (projects) or `/new2` (interactive services) in the public web app. Each request reads the current published MySQL content. Reload after saving an edit in the staff console. Try `?lang=hy`, `?lang=ru` or `?lang=en`. The footer switches designs without changing the language. The designs use their own headings and layout. Project details, contact and request links continue to use the current site.

The pages are public to anyone with the URL, marked noindex, omitted from the sitemap and separate from `/`. No selection is saved. This change requires no additional environment variables, dependencies, SQL migrations or data import.

For a comparison on a workstation with the project dependencies installed, run `npm run preview:designs`. Open `http://127.0.0.1:4173/new1` or `http://127.0.0.1:4173/new2`. The local listener reads the public SmartTech content API and media. It needs internet access and no database credentials. Do not run it under Passenger.

## Versioned cPanel updates

The public /login uses existing Supabase accounts. The staff entry /sysadmin uses st_staff. Sign in with a full email or its unique part before @ and the staff password. Use the full email if the short login is ambiguous. Existing installations with staff accounts do not need to run the owner command again. Use npm run db -- check for a read-only connection check, then npm run db -- verify to check required content. Only enable PUBLIC_CONTENT_SOURCE=mysql after verifying the reviewed import. Restart Passenger after changing .env. The staff editor can upload an image, publish it in the album and optionally attach it to a three-language post. Uploads are public by URL immediately. Changes to content need no Git command.

Use a clean Git checkout on main as the Passenger application root. An uploaded ZIP or the generated deploy/cpanel directory alone has no Git history and cannot self-update. Install the first tested release containing scripts/cpanel-update.sh manually. Configure non-interactive read access to origin, Git, flock and the Node.js environment. Keep the private .env outside version control. Do not run a second updater for the same checkout.

For /sysadmin set STAFF_ORIGIN=https://smarttechllc.am once and restart Passenger. The updater leaves the hosting configuration unchanged. Use the actual application directory in both commands below if it differs from repositories/smarttech.

1. In Terminal, preview with `/bin/bash "$HOME/repositories/smarttech/scripts/cpanel-update.sh" --check`. This fetches release metadata without changing the application files or restarting Passenger.
2. In cPanel Cron Jobs set Minute to `*/15` and Hour, Day, Month and Weekday each to `*`. Set Command to the following line and enable cron email for failures.

```bash
/bin/bash "$HOME/repositories/smarttech/scripts/cpanel-update.sh" --apply
```

### Automatic tag policy

On every scheduled run, fetch origin/main and install the newest compatible tagged commit on its first-parent history without a confirmation prompt. Any remote tag name qualifies, including v1.1.1, v1.2.0-beta and hotfix/layout. A package version bump is optional. Tag the merge commit on main after testing. Restrict tag publishing to trusted maintainers because even a preview tag on main authorizes a production update. Never move a published tag.

When multiple tags arrive between runs the job installs the most recent commit in main history once. It ignores local-only tags, untagged commits, tags on side branches and tags on the installed or older code. Overlapping jobs skip the run. With no update cron stays silent. A fast-forward requests a Passenger restart via tmp/restart.txt. If interrupted after the merge, the next scheduled run retries the restart request. Compare the commit in the cron output with `git rev-parse --short=12 HEAD` and check /sysadmin. The version at /api/status reflects package.json, which may be unchanged.

Local tracked edits, divergent history, dependency changes and MySQL migrations require manual review. The script never installs packages, imports data or runs migrations. Disable the cron job before rollback and restore the previous release and configuration.
