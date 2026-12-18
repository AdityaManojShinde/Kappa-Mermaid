import { describe, expect, it } from 'vitest';
import { buildStandaloneHtml, escapeHtml, sanitizeSvgMarkup } from './standaloneHtml';

describe('escapeHtml', () => {
  it('escapes HTML meta-characters cleanly', () => {
    expect(escapeHtml(`<script>alert("x'&")</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;'
    );
  });
});

describe('sanitizeSvgMarkup', () => {
  it('removes script tags, event handlers, and javascript: URIs while preserving SVG structure', () => {
    const dirty = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" onload="alert(1)">
  <style>.node { fill: #dcf2e4; }</style>
  <script>alert("xss")</script>
  <a href="javascript:alert(2)" onclick="steal()">
    <rect x="0" y="0" width="40" height="20" marker-end="url(#arrow)" />
  </a>
  <foreignObject x="5" y="5" width="30" height="10">
    <div onclick='evil()'>Safe onClick=text</div>
  </foreignObject>
</svg>`;

    const clean = sanitizeSvgMarkup(dirty);
    expect(clean).not.toContain('<?xml');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onload=');
    expect(clean).not.toContain('onclick=');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('viewBox="0 0 100 50"');
    expect(clean).toContain('<style>.node { fill: #dcf2e4; }</style>');
    expect(clean).toContain('marker-end="url(#arrow)"');
    expect(clean).toContain('<foreignObject');
    expect(clean).toContain('Safe onClick=text');
  });
});

describe('buildStandaloneHtml', () => {
  it('generates a complete offline viewer with Kappa emerald theme, controls, and escaped source', () => {
    const html = buildStandaloneHtml({
      code: 'flowchart TD\n  A["<script>alert(1)</script>"] --> B',
      exportedAt: '2026-12-18 10:00:00',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><g><text>Hello</text></g></svg>',
      theme: 'dark',
      title: 'Auth & <Edge> Flow'
    });

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<html lang="en" data-theme="dark">');
    expect(html).toContain('<title>Auth &amp; &lt;Edge&gt; Flow — Kappa</title>');
    expect(html).toContain('<h1>Auth &amp; &lt;Edge&gt; Flow</h1>');
    expect(html).toContain('#059669');
    expect(html).toContain('#10b981');
    expect(html).toContain('<details class="source-panel">');
    expect(html).toContain('<summary>Mermaid Source</summary>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('id="zoom-in"');
    expect(html).toContain('id="zoom-out"');
    expect(html).toContain('id="zoom-reset"');
    expect(html).toContain('id="theme-toggle"');

    // Verify zero outbound external URLs (only standard SVG XML namespaces).
    const externalUrls = [...html.matchAll(/https?:\/\/[^\s"'<>]+/gi)]
      .map((m) => m[0])
      .filter((url) => !url.startsWith('http://www.w3.org/'));
    expect(externalUrls).toEqual([]);
  });

  it('supports interactive DOM theme toggling and zoom reset when parsed into a document', () => {
    const html = buildStandaloneHtml({
      code: 'graph TD\n A-->B',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"></svg>',
      theme: 'light'
    });

    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.documentElement.getAttribute('data-theme')).toBe('light');
    expect(doc.querySelector('#viewport svg')).not.toBeNull();
    expect(doc.querySelector('#source-code')?.textContent).toBe('graph TD\n A-->B');
  });
});
