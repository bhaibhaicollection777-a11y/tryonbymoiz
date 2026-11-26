# Student project context

This is an educational handoff of Try On Studio, a Next.js virtual clothing try-on application. The application uses Supabase for identity and data, and Decart for live garment transformation.

Read README.md and the companion student guides before extending the project. Read the installed Next.js documentation before changing version-sensitive APIs.

## Current implementation

The project contains a live fitting room, local garment uploads, saved brand catalogs, product-specific hosted links, a Shopify Liquid product button, an owner dashboard, tester access limits, retailer applications, and approval or rejection controls. Seven SQL migrations build the complete schema.

Photo try-on, a self-hosted model, recurring payments, purchased credits, a native Shopify app, and a custom live video model are planned extensions. Their implementation is described as future work in the companion guides.

## Configuration for a new student

Supply your own Supabase project URL and publishable key, Decart server API key, confirmed owner email, exact app origin, and public Shopify-link origin. Replace owner@example.com in the owner-dashboard migration with the same owner email before applying it.

## Development rules

- Keep permanent secrets on the server and out of source control.
- Verify authenticated users and enforce row ownership in database policies.
- Keep the reservation ledger distinct from measured provider billing.
- Preserve cleanup on stop, unmount, pagehide, and backgrounding.
- Use the pinned package versions and the existing lockfile for reproduction.
- Run npm test, npm run build, and npm run typecheck after relevant changes.
- Report external account, email, mobile camera, and AI quality checks only after exercising them on the student's deployment.
