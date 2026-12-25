# NPC Affidavit / Adult Attestation Form

This repository hosts the Adult Attestation customer portal. The portal project is supplied as `adult-attestation-portal-github.zip` and published by GitHub Actions.

## Add the portal bundle

1. Download the project ZIP from the ChatGPT conversation.
2. In this repository, choose **Add file → Upload files**.
3. Upload the ZIP as `adult-attestation-portal-github.zip` in the repository root (do not extract it in GitHub).
4. Commit the upload to `main`. The deployment workflow will extract and publish the site.

## Enable GitHub Pages

Open **Settings → Pages**, choose **GitHub Actions** as the build and deployment source. After the workflow succeeds, the Pages environment shows the live URL.

## Backend setup before real submissions

The Supabase values in `config.js` are placeholders until a Supabase project is configured. Do not add a Supabase service-role key or applicant information to this repository. Configure Supabase, database policies, an admin account and the Edge Function before accepting real submissions.

The website uses browser-local draft saving for up to 30 days. Browser Local Storage is not encrypted and stays on that device/browser only. Do not use real applicant data until privacy, access, retention and backend security settings have been reviewed.
