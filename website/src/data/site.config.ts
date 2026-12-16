/**
 * ViewGrid Official Website Configuration.
 * Centralized data store for URLs, metadata, navigation, features, and FAQs.
 */

export interface StoreLinks {
  chrome: string;
  firefox: string;
}

export interface ScreenshotItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  file?: string;
  badge: string;
}

export interface FeatureItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  icon: string;
  highlight?: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const siteConfig = {
  product: {
    name: 'ViewGrid',
    tagline: 'Test every breakpoint at once.',
    subheading: 'View phone, tablet, and desktop layouts side-by-side in one browser tab, with synchronized scrolling and interaction. Stop resizing your browser.',
    description: 'ViewGrid is an open-source browser extension for Chrome and Firefox that provides a multi-viewport responsive testing workspace and on-page overlay. Compare 32 built-in devices side-by-side, synchronize scrolling and clicks, inspect layouts with split slider, curtain, pixel-diff and annotations, record and trim clips, run local analysis, and scope X-Frame-Options/CSP rules to workspace and overlay previews.',
    version: '1.1.0',
    canonicalUrl: 'https://viewgrid.sinansarikaya.dev',
    repositoryUrl: 'https://github.com/sinansarikaya/viewgrid',
    issuesUrl: 'https://github.com/sinansarikaya/viewgrid/issues',
    releasesUrl: 'https://github.com/sinansarikaya/viewgrid/releases',
    videoUrl: 'https://www.youtube.com/watch?v=_FT-YnLnB_w',
    sponsorUrl: 'https://github.com/sponsors/sinansarikaya',
    license: 'MIT',
    author: 'Sinan Sarıkaya',
    copyrightYear: 2026,
  },

  /**
   * Official Extension Store links.
   * When empty (""), the UI displays an elegant "Coming Soon" badge.
   * Update these values once public store URLs are assigned by Google and Mozilla.
   */
  storeLinks: {
    chrome: 'https://chromewebstore.google.com/detail/viewgrid-%E2%80%94-responsive-vie/hmlhooeamfmhdeichnghcklahfgimgef',
    firefox: 'https://addons.mozilla.org/en-US/firefox/addon/viewgrid-responsive-viewer/',
  } as StoreLinks,

  navigation: [
    { label: 'Features', href: '/#features' },
    { label: 'How It Works', href: '/#how-it-works' },
    { label: 'Compare Engine', href: '/#compare' },
    { label: 'Screenshots', href: '/#screenshots' },
    { label: 'FAQ', href: '/#faq' },
    { label: 'Changelog', href: '/changelog/' },
    { label: 'Video', href: '/#walkthrough' },
    { label: 'Docs', href: '/docs/' },
    { label: 'Support', href: '/support/' },
  ],

  features: [
    {
      id: 'local-analysis',
      title: 'On-demand Local Analysis',
      tagline: 'Performance observations, SEO, accessibility & GEO',
      description: 'The packaged engine scans the selected mobile or desktop preview locally, without an API key or extra installation. Review browser navigation and FCP observations plus limited DOM checks; copy or download a scoped Markdown report. Results survive dialog closure during the session and are marked stale after page or viewport changes. No Lighthouse scores, CrUX field data, full accessibility certification or AI visibility guarantees.',
      icon: '🔎',
      highlight: 'No external analysis service',
    },
    {
      id: 'multi-viewport',
      title: 'Simultaneous Viewports',
      tagline: '32 built-in devices, 5 presets & redesigned canvas',
      description: 'Render and interact with phones, tablets, laptops, desktops, watches, and wide screens side-by-side in one browser tab. Pan and zoom the canvas, use focus mode, inspect with the Inspector panel, navigate with the board map, and customize canvas colour.',
      icon: '▦',
      highlight: '32 devices & 5 presets',
    },
    {
      id: 'page-overlay',
      title: 'On-Page Responsive Overlay',
      tagline: 'Inspect breakpoints directly over the active tab',
      description: 'Open responsive device frames on top of the current page with Alt+Shift+D, the popup panel, or the context menu. Uses tab-scoped framing rules so normal browsing tabs keep their protections.',
      icon: '🧩',
      highlight: 'Alt+Shift+D',
    },
    {
      id: 'framing-engine',
      title: 'Scoped Header Handling',
      tagline: 'Test sites blocked by X-Frame-Options & CSP',
      description: 'Framing exceptions apply only within verified workspace tabs and active page overlay sessions, including page navigation and reload. Chromium includes nested frames and removes CSP headers; Firefox handles direct previews and removes XFO plus CSP frame-ancestors. Normal browsing tabs retain their protections.',
      icon: '🛡️',
      highlight: 'Chromium DNR & Firefox webRequest',
    },
    {
      id: 'sync-hub',
      title: 'Zero-Echo Interaction Sync',
      tagline: 'Scroll, click, navigate, and type once',
      description: 'Epoch-fenced synchronization mirrors user interactions across all visible viewports without echo loops. Scroll in one phone; watch tablet and desktop follow in real time.',
      icon: '⚡',
      highlight: 'Loop-proof protocol',
    },
    {
      id: 'compare-modes',
      title: 'Visual Comparison, Pixel-Diff & Annotations',
      tagline: 'Split slider, curtain overlay, pixel-diff & notes',
      description: 'Compare any two viewports or an exported PNG/SVG design mockup. Drag the split divider, toggle curtain opacity, highlight visual differences with pixel-diff, and mark findings with the built-in annotation editor. No Figma API required.',
      icon: '⚖',
      highlight: 'Pixel-Diff & Annotations',
    },
    {
      id: 'device-shells',
      title: 'Framed Mockups & Hardware Bezels',
      tagline: 'Device bezels, orientation & presentation frames',
      description: 'Toggle realistic device shells with bezels and camera cutouts, rotate between portrait and landscape, and export clean framed mockups for design reviews.',
      icon: '📱',
      highlight: 'Portrait, Landscape & Mockups',
    },
    {
      id: 'ua-spoofing',
      title: 'Mobile JS Signals',
      tagline: 'JavaScript mobile navigator & touch signals per frame',
      description: 'Applies JavaScript mobile signals (such as navigator.userAgent and touch properties) inside mobile preview frames. HTTP request headers and CSS media queries (such as pointer and hover) are not modified.',
      icon: '🎭',
      highlight: 'JS-only mobile signals',
    },
    {
      id: 'recording-editor',
      title: 'Recording & Clip Editor',
      tagline: 'Record interactions, trim clips & export WebM or MP4',
      description: 'Capture viewport sessions locally, trim start and end points, adjust playback speed (1x, 1.5x, 2x), and export as WebM or as MP4 when the browser supports encoding it.',
      icon: '🎬',
      highlight: 'Trim, 1x/1.5x/2x, WebM/MP4',
    },
    {
      id: 'touch-simulation',
      title: 'Native Touch Cursor',
      tagline: 'Finger press & drag-to-scroll simulation',
      description: 'Replaces desktop mouse cursor with a touch indicator for drag scrolling and gesture testing in mobile previews.',
      icon: '👆',
      highlight: 'Touch mechanics',
    },
    {
      id: 'screenshot-capture',
      title: 'Full-Page & Canvas Capture',
      tagline: 'Viewport, full-page, framed mockup & full-canvas PNGs',
      description: 'Export PNG screenshots of a single viewport, a stitched full-page capture, a framed device mockup, or the entire workspace canvas with automatic device naming.',
      icon: '📷',
      highlight: 'Single, Full-Page & Canvas',
    },
    {
      id: 'audit-scanner',
      title: 'Automated Responsive Audit',
      tagline: 'Detect horizontal overflows and small touch targets',
      description: 'Inspect horizontal overflow, horizontal and vertical text clipping, offscreen controls and small touch targets. Review grouped component measurements, distinguish potential target-spacing concerns from optional ergonomic advice, and export JSON or a printable HTML report. Results are suggestions, not a complete accessibility audit.',
      icon: '🔍',
      highlight: 'Zero-config diagnostics',
    },
    {
      id: 'local-privacy',
      title: '100% Local & Zero Telemetry',
      tagline: 'No analytics, no cloud, no tracking',
      description: 'ViewGrid executes entirely within your browser. The analysis engine sends no data to external analysis APIs or telemetry services. Preferences are stored locally and reports remain in the workspace session. Previewed websites make their own network requests; review report contents before sharing.',
      icon: '🔒',
      highlight: 'Completely private',
    },
  ] as FeatureItem[],

  screenshots: [
    {
        "id": "workspace",
        "title": "Workspace",
        "tagline": "CastPost on four device sizes in one workspace.",
        "description": "ViewGrid 1.1.0 - castpost.app/en",
        "badge": "WORKSPACE",
        "file": "/screenshots/workspace.png"
    },
    {
        "id": "page-overlay",
        "title": "Page Overlay",
        "tagline": "Inspect a draggable phone viewport right over the page.",
        "description": "ViewGrid 1.1.0 - castpost.app/en",
        "badge": "PAGE OVERLAY",
        "file": "/screenshots/page-overlay.png"
    },
    {
        "id": "compare",
        "title": "Compare",
        "tagline": "Compare the same page at mobile and desktop widths.",
        "description": "ViewGrid 1.1.0 - castpost.app/en",
        "badge": "COMPARE",
        "file": "/screenshots/compare.png"
    },
    {
        "id": "local-analysis",
        "title": "Local Performance",
        "tagline": "Local loading observations for mobile and desktop.",
        "description": "ViewGrid 1.1.0 - castpost.app/en",
        "badge": "LOCAL PERFORMANCE",
        "file": "/screenshots/local-analysis.png"
    },
    {
        "id": "seo-accessibility",
        "title": "SEO & Accessibility",
        "tagline": "SEO and accessibility checks with clear result states.",
        "description": "ViewGrid 1.1.0 - castpost.app/en",
        "badge": "SEO & ACCESSIBILITY",
        "file": "/screenshots/seo-accessibility.png"
    },
    {
        "id": "reports",
        "title": "Reports",
        "tagline": "Local history and section-specific Markdown reports.",
        "description": "ViewGrid 1.1.0 - castpost.app/en",
        "badge": "REPORTS",
        "file": "/screenshots/reports.png"
    }
] as ScreenshotItem[],

  faqs: [
    {
      question: 'What is ViewGrid?',
      answer: 'ViewGrid is an open-source browser extension for Chromium (Chrome, Edge, Brave) and Mozilla Firefox that provides a multi-viewport testing workspace and on-page overlay. Instead of resizing DevTools repeatedly, ViewGrid renders your site across 32 built-in device profiles with synchronized scrolling, clicks, visual comparison, recording, and local analysis.',
    },
    {
      question: 'Which browsers does ViewGrid support?',
      answer: 'ViewGrid supports Chromium (Manifest V3 Service Worker + DeclarativeNetRequest) and Mozilla Firefox (Manifest V2 Background Page + webRequest). Each browser receives a dedicated build package tailored to its extension runtime.',
    },
    {
      question: 'Can ViewGrid test websites with X-Frame-Options or strict CSP?',
      answer: 'Yes. ViewGrid applies temporary framing rules scoped strictly to verified ViewGrid workspace tabs and active page overlay sessions. Firefox removes XFO and CSP frame-ancestors on direct previews; Chromium removes XFO and full CSP headers on subframes. Normal browser tabs retain their protections.',
    },
    {
      question: 'Does ViewGrid spoof HTTP User-Agent headers?',
      answer: 'No. ViewGrid applies JavaScript mobile signals (such as navigator.userAgent and touch properties) inside mobile preview frames. It does not alter HTTP request headers or CSS media queries such as pointer or hover.',
    },
    {
      question: 'Can I test local development servers (e.g. localhost:3000)?',
      answer: 'Yes. ViewGrid works with localhost, internal staging IP addresses, and live production URLs. All extension code runs locally in your browser without external proxies.',
    },
    {
      question: 'Does ViewGrid collect any personal data or send telemetry?',
      answer: 'No. ViewGrid sends no telemetry or analysis data to external services. Preferences are stored locally, and reports remain in the workspace session. Previewed sites still make their own ordinary network requests.',
    },
    {
      question: 'How does interaction synchronization work without getting stuck in loops?',
      answer: 'ViewGrid uses an epoch-fenced, sequence-numbered synchronization hub. When an interaction originates in one viewport, it receives a monotonic timestamp and epoch ID. Other viewports apply the change within a suppression window, preventing echo feedback loops.',
    },
    {
      question: 'How do I install ViewGrid right now?',
      answer: 'ViewGrid is available on the Chrome Web Store and Firefox Add-ons (AMO), or as verified offline zip packages on GitHub Releases.',
    },
  ] as FaqItem[],
};
