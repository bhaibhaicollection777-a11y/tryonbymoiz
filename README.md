# Try On Studio student source

This folder contains the complete anonymized application source and all 21 sample garment image assets. The companion Markdown guides explain the scope, architecture, complete code, and a build from an empty directory.

## Quick setup

1. Install Node.js 24 and npm. Run npm ci from this folder.
2. Copy .env.example to .env.local. Supply your own settings.
3. Create a confirmed owner account in your own Supabase project's Authentication section.
4. Replace owner@example.com in supabase/migrations/202611240002_owner_dashboard.sql with that owner's exact email. Use the same email for OWNER_EMAIL.
5. Apply all seven SQL migrations in filename order to a new Supabase project. The owner account must exist before the fourth migration runs.
6. Set Auth Site URL and permitted redirect URLs for your local and deployed origins. Public email signup requires a working SMTP configuration.
7. Add your own Decart API key to the server environment. Set APP_ORIGIN to the exact current origin.
8. Set NEXT_PUBLIC_APP_URL to your deployed origin before sharing Shopify snippets.
9. Run npm run dev and open the displayed local URL. Sign in at /login and inspect /setup and /owner.
10. Run npm test, npm run build, and npm run typecheck. Exercise live camera and account flows with your own service accounts.

## What the source implements

Live camera preview and Decart try-on, front and rear camera selection, garment uploads, brand catalogs, an owner dashboard, limited tester accounts, retailer applications with approval and rejection, a Shopify product-link pilot, and store display mode.

The current application uses the lucy-vton-3.6 model. The estimated USD-per-second setting changes the displayed estimate. Provider billing is managed by your own provider account.

## Student-specific changes

The original owner identity is replaced by owner@example.com in the owner migration. Project context is neutral. The Shopify snippet reads NEXT_PUBLIC_APP_URL with a visible placeholder fallback. The supplied configuration contains blank credential fields.

## Reproducibility

The full package.json, package-lock.json, source, SQL migrations, CSS, tests, configuration, and image assets are included. Install dependencies through npm ci. Next.js regenerates .next and its route types when running development or production builds.

Third-party sample garment attribution is preserved in notices/. The Pakistani and fashion sample images are demonstration references. Supply your own garment photos for a retail deployment.

## Companion files

- 01_Project_Overview_and_Scope.md
- 02_Languages_Tools_and_Architecture.md
- 03_Complete_Source_Code.md
- 04_Build_From_Scratch_Step_by_Step.md
- 05_Configuration_Deployment_QA_and_Future_Work.md

The full student-kit archive includes these files alongside this source folder.
