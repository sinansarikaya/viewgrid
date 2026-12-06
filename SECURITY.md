# Security Policy

ViewGrid runs locally inside your browser with no remote ViewGrid servers, analytics, or extension telemetry. Previewed websites still make their ordinary browser network requests under their own privacy policies.

---

## Reporting a Vulnerability

If you discover a security vulnerability or permission-scoping issue in ViewGrid, please report it privately:

- **Private Security Advisory:** Submit via [GitHub Security Advisory](https://github.com/sinansarikaya/viewgrid/security/advisories/new) (preferred).
- **Direct Email:** Email [security@sinansarikaya.dev](mailto:security@sinansarikaya.dev) or [contact@sinansarikaya.dev](mailto:contact@sinansarikaya.dev).

Please **do not** report security vulnerabilities through public GitHub Issues or public pull requests before we have had a chance to address them.

### What to Include in Your Report

1. Description of the vulnerability and its potential impact.
2. Steps to reproduce (including sample URLs, manifests, or browser configuration).
3. Browser version (Chromium or Firefox) and ViewGrid version.
4. Any suggested remediation or patch.

### Response Time

- We acknowledge reports within **48 hours**.
- We aim to provide an initial assessment and resolution timeline within **7 business days**.
- Once a fix is verified, a patched release is published and credited in release notes unless you request anonymity.

---

## Detailed Security Architecture

For permission scopes, DeclarativeNetRequest and webRequest rules, page overlay binding, and framing isolation details, see [**docs/SECURITY.md**](docs/SECURITY.md) and [**docs/PRIVACY.md**](docs/PRIVACY.md).
