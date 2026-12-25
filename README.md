# NPC Affidavit / Adult Attestation Form

This repository hosts the customer-facing Adult Attestation form portal. The source bundle is stored in `source/portal-bundle.b64` and unpacked by GitHub Actions into a Pages deployment artifact. Customer records are not stored in this repository.

## Deployment
Every push to `main` runs `.github/workflows/deploy-pages.yml` and publishes the extracted portal to GitHub Pages.

## Backend setup
The Supabase browser configuration in `config.js` is a placeholder until a Supabase project is configured. Do not add a service-role key or applicant information to this repository. Configure the Supabase project, database policies, admin account and Edge Function before accepting real submissions.

## Customer portal
The published page is the Adult Attestation customer form. Drafts are saved in the visitor's browser for up to 30 days. The admin dashboard requires Supabase authentication.