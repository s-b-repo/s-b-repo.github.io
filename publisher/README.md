# Cyber Sec Research Publisher

The publisher is an installable web app for Linux and Android. Draft text and attachments are saved in the browser on the current device. The Cloudflare Worker connects the editor to the site repository after a Cloudflare Access sign-in.

## Open the editor locally

Use Node.js 22 or later and Python 3.

```sh
cd publisher
npm ci
npm run build
npm run preview
```

Open [the local editor](http://127.0.0.1:8788). The local editor supports file import, preview and offline drafts. Publishing uses the HTTPS Worker address. Each address has its own browser draft storage.

## Publish from Linux or Android

1. Open `https://publisher.cybersec.org.za` in Chrome or Chromium and sign in. Use **Install** or the browser’s **Install app** menu. On Android, use Chrome and **Add to Home screen** or **Install app**.
2. Drop a Markdown, text or PDF file into the editor. On Android, choose a file in the editor or use **Share → Cyber Sec Publisher** from a file app after installing. You can attach one Markdown or text file and one PDF per report.
3. Review the title, author, date, URL and summary. The editor can infer a title and summary from Markdown. For a PDF-only report, provide a summary. The optional Afrikaans title and summary appear in the Afrikaans research index.
4. Use **Review publication**, then **Publish report**. The publisher commits the report, attachments, English and Afrikaans listings, Atom feed, sitemap and `llms.txt` together. **Last publication** links to the commit and shows progress on Cloudflare Pages and GitHub Pages.
5. Open an app-published report from **Published reports** to edit it. A new PDF replaces the existing attachment when you publish. The existing hand-authored papers are linked from the public research index and maintained as HTML.

The Markdown editor supports headings, lists, links, code blocks and tables. For figures or embedded media, include the PDF. **Site status** checks the two public hosts, the sitemap, the feed and the disclosure policy expiry. [Chrome’s Android sharing documentation](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target)

## First deployment

### GitHub Pages and Cloudflare Pages

1. In the site repository’s **Settings → Pages**, set the source to **GitHub Actions**. The `Publish Cyber Sec site` workflow stages the same public files for both hosts, including `/.well-known/security.txt`. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. Add the repository Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Use a token scoped to the account with **Cloudflare Pages Edit**. The workflow targets the existing `cybersec` project and `main` branch. Set the Actions variable `CLOUDFLARE_PAGES_PROJECT` for a different project. [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)
3. Put this repository version on `main`, then check the `Publish Cyber Sec site` run. Use its **Run workflow** option to redeploy the current branch. The weekly currency refresh also triggers this workflow after it commits updated rates.

### Cloudflare Worker and two-factor sign-in

1. In Cloudflare Zero Trust, create a self-hosted Access application for the whole `publisher.cybersec.org.za` hostname. Allow your publishing email and configure your sign-in method. Enable independent MFA under Access settings, then require **Authenticator application**, **Security key**, or your selected second factor for the publisher application. Enroll the authenticator in the Access App Launcher. [Cloudflare MFA policy](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/)
2. In `publisher/wrangler.toml`, set `ACCESS_TEAM` to your `*.cloudflareaccess.com` hostname, `ACCESS_AUD` to the application’s audience tag and `ADMIN_EMAILS` to the allowed email addresses, separated by commas. Keep `ADMIN_HOST` and the Worker custom domain identical. The Worker verifies the signed Access application token and checks its audience, expiry and email allowlist. [Cloudflare Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
3. Create a fine-grained GitHub token scoped to `s-b-repo/s-b-repo.github.io` with **Contents read/write** and **Actions read**. The token identity needs permission to update the configured branch. Save the token as the Worker secret `GITHUB_TOKEN` using Wrangler or the Cloudflare dashboard. [GitHub Git reference permissions](https://docs.github.com/en/rest/git/refs#update-a-reference)
4. From `publisher/`, authenticate Wrangler with your Cloudflare account and run the following commands. Wrangler prompts for the GitHub token when adding the secret.

   ```sh
   npm ci
   npm run deploy
   npx --yes wrangler@4.158.0 secret put GITHUB_TOKEN
   ```

5. Open the Worker address in a fresh browser session, confirm the Access sign-in and second-factor prompt, then check that the editor shows **Connected**.

For local checks, run `npm test` and `npm run build` from `publisher/` and `node tools/sync-site.mjs --check` from the repository root.
