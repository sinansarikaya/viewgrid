import React from 'react';
import { LocalAnalysisGuide } from '../components/LocalAnalysisGuide';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { siteConfig } from '../data/site.config';

export function Docs() {
  const { product, storeLinks } = siteConfig;

  return (
    <div className="site-root">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header currentPath="/docs/" />
      <main id="main-content" tabIndex={-1} className="docs-main">
        <div className="container docs-container">
          {/* Docs Sidebar */}
          <aside className="docs-sidebar" aria-label="Documentation Sidebar">
            <div className="sidebar-group">
              <span className="sidebar-title">Getting Started</span>
              <ul className="sidebar-links">
                <li><a href="#overview">Overview</a></li>
                <li><a href="#install">Installation Guide</a></li>
                <li><a href="#quickstart">Quickstart (10s)</a></li>
              </ul>
            </div>

            <div className="sidebar-group">
              <span className="sidebar-title">Core Concepts</span>
              <ul className="sidebar-links">
                <li><a href="#viewports">Viewports &amp; Devices</a></li>
                <li><a href="#overlay">On-Page Overlay</a></li>
                <li><a href="#sync">Interaction Synchronization</a></li>
                <li><a href="#compare">Visual Diff &amp; Compare</a></li>
                <li><a href="#recording">Recording &amp; Captures</a></li>
                <li><a href="#local-analysis">Local Analysis (EN / TR / NO)</a></li>
                <li><a href="#headers">XFO / CSP Header Handling</a></li>
                <li><a href="#ua">Mobile JS Signals</a></li>
              </ul>
            </div>

            <div className="sidebar-group">
              <span className="sidebar-title">Reference</span>
              <ul className="sidebar-links">
                <li><a href="#shortcuts">Keyboard Shortcuts</a></li>
                <li><a href="#presets">Built-In Presets</a></li>
                <li><a href="#faq-link">FAQ & Security</a></li>
              </ul>
            </div>
          </aside>

          {/* Docs Body Content */}
          <article className="docs-article">
            {/* 1. Overview */}
            <section id="overview" className="docs-section">
              <span className="badge badge-cyan">DOCUMENTATION</span>
              <h1>ViewGrid Documentation</h1>
              <p className="lead-text">
                ViewGrid is an open-source browser developer extension providing a multi-viewport workspace for responsive web design and testing.
              </p>
              <p>
                Unlike single-viewport DevTools or cloud-proxy emulators, ViewGrid renders real, live browser frames simultaneously in your browser with synchronized scrolling, clicks, and drag comparison.
              </p>
            </section>

            <LocalAnalysisGuide />

            {/* 2. Installation */}
            <section id="install" className="docs-section">
              <h2>Installation Guide</h2>
              <p>
                ViewGrid is officially available on both the Chrome Web Store and Firefox Add-ons (AMO). You can install with one click directly from the stores or load verified release packages manually:
              </p>

              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', margin: '16px 0 24px' }}>
                <a
                  href={storeLinks.chrome}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ textDecoration: 'none' }}
                >
                  Add to Chrome (Store)
                </a>
                <a
                  href={storeLinks.firefox}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ textDecoration: 'none' }}
                >
                  Add to Firefox (AMO)
                </a>
                <a
                  href={product.releasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                  style={{ textDecoration: 'none' }}
                >
                  GitHub Releases (v{product.version})
                </a>
              </div>

              <div className="install-tabs-box">
                <div className="install-block">
                  <h3>Google Chrome / Brave / Edge / Arc (Manual Sideload)</h3>
                  <ol>
                    <li>Download <code>viewgrid-{product.version}-chromium.zip</code> from <a href={product.releasesUrl} target="_blank" rel="noopener noreferrer">GitHub Releases</a>.</li>
                    <li>Unzip the archive to a local folder on your computer.</li>
                    <li>Navigate to <code>chrome://extensions</code> in your address bar.</li>
                    <li>Enable <strong>Developer mode</strong> in the top-right corner.</li>
                    <li>Click <strong>Load unpacked</strong> and select the unzipped directory.</li>
                  </ol>
                </div>

                <div className="install-block">
                  <h3>Mozilla Firefox / Zen Browser (Manual Sideload)</h3>
                  <ol>
                    <li>Download <code>viewgrid-{product.version}-firefox.zip</code> from <a href={product.releasesUrl} target="_blank" rel="noopener noreferrer">GitHub Releases</a>.</li>
                    <li>Navigate to <code>about:debugging#/runtime/this-firefox</code> in Firefox.</li>
                    <li>Click <strong>Load Temporary Add-on...</strong></li>
                    <li>Select the downloaded zip file (or manifest.json inside).</li>
                  </ol>
                </div>
              </div>
            </section>

            {/* 3. Quickstart */}
            <section id="quickstart" className="docs-section">
              <h2>Quickstart</h2>
              <ol className="step-list">
                <li>
                  <strong>Open the popup panel or launch directly:</strong> Click the ViewGrid toolbar icon to open the popup panel, where you can launch the full workspace or toggle the on-page overlay. You can also press <kbd>Alt+Shift+V</kbd> (<kbd>Cmd+Shift+V</kbd> on macOS) for the workspace, or <kbd>Alt+Shift+D</kbd> for the on-page overlay.
                </li>
                <li>
                  <strong>Enter your target URL:</strong> Type any local URL (e.g. <code>http://localhost:5173</code>) or live web address in the workspace address bar and press <kbd>Enter</kbd>.
                </li>
                <li>
                  <strong>Pick devices or presets:</strong> Choose from 5 built-in preset sets or 32 built-in devices (watches, phones, tablets, laptops, desktops, and wide screens), or add custom pixel dimensions.
                </li>
                <li>
                  <strong>Interact &amp; Sync:</strong> Scroll, click buttons, or test forms in any viewport. Active viewports mirror your actions without echo loops.
                </li>
              </ol>
            </section>

            {/* 4. Viewports */}
            <section id="viewports" className="docs-section">
              <h2>Viewports &amp; Redesigned Workspace</h2>
              <p>
                Each viewport in ViewGrid renders an independent responsive canvas inside a zoomable, pannable workspace:
              </p>
              <ul>
                <li><strong>32 Built-In Devices:</strong> Watches, phones, tablets, laptops, desktops, and wide screens, plus custom pixel width, height, and DPR.</li>
                <li><strong>Canvas Controls:</strong> Zoom and pan the workspace, switch to focus mode on a single device, navigate with the board map, inspect properties in the Inspector panel, and adjust canvas colour.</li>
                <li><strong>Orientation &amp; Bezels:</strong> Rotate between portrait and landscape, and toggle realistic device shells with <kbd>F</kbd>.</li>
              </ul>
            </section>

            {/* 4b. On-Page Overlay */}
            <section id="overlay" className="docs-section">
              <h2>On-Page Responsive Overlay</h2>
              <p>
                Need a quick responsive check without leaving the current tab? Toggle the on-page overlay with <kbd>Alt+Shift+D</kbd>, from the toolbar popup panel, or via the right-click context menu.
              </p>
              <p>
                The overlay mounts responsive preview frames directly over the active page using tab-scoped framing rules and a nonce-bound agent handshake. You can jump from the overlay into the full workspace at any time, and closing the overlay cleans up its temporary framing rules immediately.
              </p>
            </section>

            {/* 4c. Interaction Synchronization */}
            <section id="sync" className="docs-section">
              <h2>Interaction Synchronization</h2>
              <p>
                ViewGrid mirrors scrolling, clicks, same-origin navigation, and optional form input across active viewports through an epoch-fenced synchronization hub. Each event carries a monotonic sequence ID and suppression window so receiving frames apply updates without echoing them back.
              </p>
              <p>
                Sensitive inputs (such as password fields) are excluded from input mirroring, and synchronization only runs across verified same-origin preview frames.
              </p>
            </section>

            {/* 5. Compare Engine */}
            <section id="compare" className="docs-section">
              <h2>Visual Diff, Pixel-Diff &amp; Annotations</h2>
              <p>
                Click <strong>⚖ Compare</strong> in the workspace toolbar to inspect two viewports or compare a live viewport against an exported PNG or SVG design mockup (no Figma API connection required):
              </p>
              <div className="compare-mode-cards">
                <div className="mode-card">
                  <h3>⫴ Dual-Split Slider</h3>
                  <p>Displays both devices side-by-side with an interactive draggable divider handle to test flexible containers.</p>
                </div>
                <div className="mode-card">
                  <h3>▥ Overlay Curtain &amp; Pixel-Diff</h3>
                  <p>Overlays Device B or a PNG/SVG mockup on top of Device A with curtain, opacity, and pixel-diff highlighting to spot spacing and typography shifts.</p>
                </div>
                <div className="mode-card">
                  <h3>✎ Annotations &amp; Side-by-Side</h3>
                  <p>Inspect side-by-side and mark layout issues directly with the built-in annotation editor before exporting a snapshot.</p>
                </div>
              </div>
            </section>

            {/* 5b. Recording & Captures */}
            <section id="recording" className="docs-section">
              <h2>Recording Editor &amp; Captures</h2>
              <p>
                Capture visual proof directly from your local browser session without third-party tools:
              </p>
              <ul>
                <li><strong>Recording Editor:</strong> Record viewport interactions, trim start and end points, set playback speed (<code>1x</code>, <code>1.5x</code>, <code>2x</code>), and export as WebM. MP4 export is available when the browser supports encoding it.</li>
                <li><strong>Screenshots &amp; Mockups:</strong> Export single viewport PNGs, stitched full-page captures, framed device mockups, or the full workspace canvas.</li>
              </ul>
            </section>

            {/* 6. Keyboard Shortcuts */}
            <section id="shortcuts" className="docs-section">
              <h2>Keyboard Shortcuts</h2>
              <div className="shortcuts-table">
                <div className="s-row s-head">
                  <span>Shortcut</span>
                  <span>Action</span>
                </div>
                <div className="s-row">
                  <code>Alt + Shift + V</code>
                  <span>Open ViewGrid workspace from any tab (<kbd>Cmd+Shift+V</kbd> on macOS)</span>
                </div>
                <div className="s-row">
                  <code>Alt + Shift + D</code>
                  <span>Toggle the on-page responsive overlay on the active tab</span>
                </div>
                <div className="s-row">
                  <code>A</code>
                  <span>Open Add Device / Preset Picker dialog</span>
                </div>
                <div className="s-row">
                  <code>F</code>
                  <span>Toggle device hardware frames (borderless vs bezel mode)</span>
                </div>
                <div className="s-row">
                  <code>Shift + R</code>
                  <span>Reload all viewports simultaneously</span>
                </div>
                <div className="s-row">
                  <code>Esc</code>
                  <span>Close open modals (Compare, Device Picker, Issues Drawer)</span>
                </div>
              </div>
            </section>

            {/* 7. XFO & CSP Header Handling */}
            <section id="headers" className="docs-section">
              <h2>X-Frame-Options &amp; CSP Handling</h2>
              <p>
                Many websites specify security response headers to prevent clickjacking:
              </p>
              <pre className="code-block" tabIndex={0} role="region" aria-label="Example response headers">
<code>X-Frame-Options: DENY
Content-Security-Policy: frame-ancestors 'none'</code>
              </pre>
              <p>
                When you preview a site inside a verified ViewGrid workspace tab or an active page overlay session, the extension registers temporary tab-scoped rules via DeclarativeNetRequest (Chromium) or webRequest (Firefox) for sub_frame requests originating inside that tab.
              </p>
              <p>
                Chromium removes XFO and CSP response headers for workspace and overlay subframes (including nested frames); Firefox removes XFO and only the <code>frame-ancestors</code> directive for direct previews. Normal browsing tabs retain their framing headers. Preparing a preview can remove the selected site&apos;s service-worker registrations, including those used by normal tabs; a later visit can register them again.
              </p>
            </section>

            {/* 8. Mobile JS Signals */}
            <section id="ua" className="docs-section">
              <h2>Mobile JS Signals</h2>
              <p>
                Mobile device profiles inject JavaScript-level mobile signals (such as <code>navigator.userAgent</code> and touch properties like <code>maxTouchPoints</code>) inside preview frames so client-side mobile feature detection responds appropriately.
              </p>
              <p>
                ViewGrid does <strong>not</strong> modify HTTP request headers (so server-side user-agent redirects are unaffected) and does <strong>not</strong> alter CSS media queries such as <code>(pointer: coarse)</code> or <code>(hover: none)</code>.
              </p>
            </section>

            {/* 9. Built-In Presets */}
            <section id="presets" className="docs-section">
              <h2>Built-In Presets &amp; 32 Devices</h2>
              <p>
                ViewGrid ships with 32 built-in device profiles organized across watches, phones, tablets, laptops, desktops, and wide screens, plus 5 ready-to-use preset sets for common responsive workflows. You can also save custom device dimensions locally.
              </p>
            </section>

            {/* 10. FAQ & Security */}
            <section id="faq-link" className="docs-section">
              <h2>FAQ &amp; Security</h2>
              <p>
                Have questions about browser support, local development servers, or permission scope? Read the <a href="/#faq">Frequently Asked Questions</a> or inspect the full <a href="/privacy/">Privacy &amp; Permission Policy</a>.
              </p>
              <p>
                For vulnerability reports, email <a href="mailto:security@sinansarikaya.dev">security@sinansarikaya.dev</a> or review the public source code on <a href={product.repositoryUrl} target="_blank" rel="noopener noreferrer">GitHub</a>.
              </p>
            </section>
          </article>
        </div>
      </main>
      <Footer />

      <style>{`
        .docs-main {
          padding: 64px 0 96px;
        }
        .docs-container {
          display: grid;
          grid-template-columns: 240px minmax(0, 1fr);
          gap: 48px;
          align-items: start;
        }
        .docs-sidebar {
          position: sticky;
          top: 96px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        .sidebar-title {
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 700;
          color: var(--text-dim);
          text-transform: uppercase;
          letter-spacing: 0.08em;
          display: block;
          margin-bottom: 8px;
        }
        .sidebar-links {
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .sidebar-links a {
          font-size: 13.5px;
          color: var(--text-secondary);
          transition: color 0.15s;
        }
        .sidebar-links a:hover {
          color: var(--accent-cyan);
        }

        .docs-article {
          display: flex;
          flex-direction: column;
          gap: 56px;
          max-width: 820px;
          min-width: 0;
        }
        .docs-section h1 {
          font-size: clamp(32px, 4vw, 44px);
          font-weight: 800;
          color: #ffffff;
          margin: 12px 0 16px;
          letter-spacing: -0.02em;
        }
        .lead-text {
          font-size: 18px;
          color: var(--text-secondary);
          line-height: 1.6;
          margin-bottom: 16px;
        }
        .docs-section h2 {
          font-size: 24px;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--border-dim);
          letter-spacing: -0.01em;
        }
        .docs-section p {
          font-size: 15px;
          color: var(--text-secondary);
          line-height: 1.65;
          margin-bottom: 16px;
        }
        .docs-section ul, .docs-section ol {
          padding-left: 24px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: var(--text-secondary);
          font-size: 14.5px;
          margin-bottom: 16px;
        }
        .docs-section a {
          color: var(--accent-cyan);
          text-decoration: underline;
        }
        .step-list {
          gap: 16px;
        }
        .step-list li {
          line-height: 1.6;
        }
        kbd {
          font-family: var(--font-mono);
          font-size: 12px;
          background: #1e293b;
          border: 1px solid var(--border-bright);
          border-radius: 4px;
          padding: 2px 6px;
          color: var(--text-primary);
        }
        .code-block {
          background: #030712;
          border: 1px solid var(--border-dim);
          border-radius: var(--radius-sm);
          padding: 14px 18px;
          font-family: var(--font-mono);
          font-size: 13px;
          color: #38bdf8;
          margin-bottom: 16px;
          overflow-x: auto;
        }

        .install-tabs-box {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-top: 16px;
        }
        .install-block {
          background: #090e1a;
          border: 1px solid var(--border-dim);
          border-radius: var(--radius-sm);
          padding: 20px;
        }
        .install-block h3 {
          font-size: 15px;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 12px;
        }
        .install-block ol {
          padding-left: 20px;
          font-size: 13.5px;
          gap: 8px;
        }

        .compare-mode-cards {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
          margin-top: 16px;
        }
        .mode-card {
          background: #090e1a;
          border: 1px solid var(--border-dim);
          border-radius: var(--radius-sm);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .mode-card h3 {
          font-size: 14px;
          font-weight: 700;
          color: var(--accent-cyan);
        }
        .mode-card p {
          font-size: 12.5px;
          margin-bottom: 0;
        }

        .shortcuts-table {
          display: flex;
          flex-direction: column;
          border: 1px solid var(--border-dim);
          border-radius: var(--radius-sm);
          overflow: hidden;
          background: #090e1a;
        }
        .s-row {
          display: grid;
          grid-template-columns: 180px 1fr;
          gap: 16px;
          padding: 12px 18px;
          border-bottom: 1px solid var(--border-dim);
          font-size: 13.5px;
          align-items: center;
        }
        .s-row:last-child { border-bottom: none; }
        .s-head {
          background: #0f172a;
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
        }

        @media (max-width: 900px) {
          .docs-container { grid-template-columns: minmax(0, 1fr); }
          .docs-sidebar { display: none; }
          .install-tabs-box { grid-template-columns: minmax(0, 1fr); }
          .compare-mode-cards { grid-template-columns: minmax(0, 1fr); }
        }
      `}</style>
    </div>
  );
}
