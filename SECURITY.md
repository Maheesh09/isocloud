# Security policy

IsoCloud is a static website. There is no backend, no login, no database, no analytics and no
cookies. The only things it stores are your theme choice and whether you've seen the swipe
hint, in your own browser's `localStorage`. Fonts load from Google Fonts. That keeps the attack
surface small, but problems can still happen, and we want to hear about them.

## Supported versions

Only the live site, [isocloud.vercel.app](https://isocloud.vercel.app), and the `main` branch
get security fixes. There are no versioned releases.

## Reporting a vulnerability

**Please don't open a public issue for a security problem.**

Report it privately through GitHub instead:
[**Report a vulnerability**](https://github.com/Maheesh09/isocloud/security/advisories/new)
(Security tab > Advisories > Report a vulnerability).

Please include:

- what the problem is and where (a URL, file or workflow)
- steps to reproduce it, or a proof of concept
- what an attacker could do with it

### What to expect

This is a small, volunteer-run project, so there is no formal response deadline. We aim to
reply within a week, keep you updated while we work on a fix, and credit you in the advisory
when it's published, unless you'd rather stay anonymous.

## Scope

**In scope**

- Cross-site scripting or HTML injection on the site
- Problems with the response headers in `vercel.json` or `public/_headers`
- The GitHub Actions workflows in `.github/workflows/`, for example a way to run code with the
  repository's token or to leak a secret
- A vulnerable dependency that actually affects the site or the build
- A secret or credential committed to the repository

**Out of scope**

- Wrong or outdated AWS facts in a lesson. Those matter a lot, but they aren't security issues:
  please [open a normal issue](https://github.com/Maheesh09/isocloud/issues) instead.
- Vulnerabilities in AWS itself. Report those to AWS through the
  [AWS vulnerability reporting page](https://aws.amazon.com/security/vulnerability-reporting/).
- Reports from automated scanners with no demonstrated impact, missing headers that don't
  matter on a static site, or problems that need a compromised browser or device.
- Denial of service against the hosting provider.

## How the project protects itself

Every push and pull request runs a secret scan (Gitleaks), `npm audit`, dependency review and
CodeQL analysis. GitHub secret scanning with push protection is on. GitHub Actions are pinned to
commit SHAs, and Dependabot keeps them and the npm packages up to date. See the "Checks" section
of the [README](README.md) for details.
