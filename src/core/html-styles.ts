// Scoped styles for the HTML release card (renderHtml). Every rule is under `.shipmd`,
// so it can be dropped into any page. Override the --shipmd-* variables to theme it.
export const RELEASE_CSS = `.shipmd {
  --shipmd-text: #141414;
  --shipmd-muted: #8a8c91;
  --shipmd-border: #e6e7ea;
  --shipmd-soft: #f3f4f5;
  --shipmd-accent: #1f7ab8;
  color: var(--shipmd-text);
  font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.55;
}
.shipmd.shipmd-dark {
  --shipmd-text: #f2f3f4;
  --shipmd-muted: #8e9398;
  --shipmd-border: #272a2e;
  --shipmd-soft: #1b1e21;
  --shipmd-accent: #5cb4e4;
}
@media (prefers-color-scheme: dark) {
  .shipmd.shipmd-auto {
    --shipmd-text: #f2f3f4;
    --shipmd-muted: #8e9398;
    --shipmd-border: #272a2e;
    --shipmd-soft: #1b1e21;
    --shipmd-accent: #5cb4e4;
  }
}
.shipmd .rn-hero {
  position: relative;
  margin: 0 0 18px;
  border-radius: 14px;
  padding: 22px 20px 18px;
  color: #fff;
  background:
    radial-gradient(circle at 85% 20%, rgba(255, 255, 255, 0.28), transparent 45%),
    linear-gradient(135deg, #2f8fd0, #5bb4e4 60%, #86cdf0);
  overflow: hidden;
}
.shipmd .rn-hero::after {
  content: '';
  position: absolute;
  right: -30px;
  bottom: -50px;
  width: 160px;
  height: 160px;
  border-radius: 40px;
  border: 14px solid rgba(255, 255, 255, 0.14);
  transform: rotate(18deg);
}
.shipmd .rn-hero-top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.shipmd .rn-tag {
  padding: 3px 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 999px;
}
.shipmd .rn-date {
  font-size: 12.5px;
  opacity: 0.9;
}
.shipmd .rn-total {
  margin-top: 10px;
  font-size: 26px;
  font-weight: 650;
  letter-spacing: -0.03em;
}
.shipmd .rn-stats {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.shipmd .rn-stat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  font-size: 11.5px;
  background: rgba(255, 255, 255, 0.92);
  color: #141414;
  border-radius: 999px;
}
.shipmd .rn-stat i,
.shipmd .rn-badge::before {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--dot);
}
.shipmd .sec-breaking { --dot: #e5484d; }
.shipmd .sec-features { --dot: #1f7ab8; }
.shipmd .sec-fixes { --dot: #30a46c; }
.shipmd .sec-perf { --dot: #8e4ec6; }
.shipmd .sec-improvements { --dot: #f5a524; }
.shipmd .sec-chores,
.shipmd .sec-other { --dot: #8a8c91; }
.shipmd .rn-sec + .rn-sec {
  margin-top: 18px;
}
.shipmd .rn-sec h3 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 6px;
}
.shipmd .rn-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 10px 3px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--shipmd-text);
  background: color-mix(in srgb, var(--dot) 12%, transparent);
  border-radius: 8px;
}
.shipmd .rn-badge::before {
  content: '';
}
.shipmd .rn-n {
  font-size: 12px;
  color: var(--shipmd-muted);
  font-variant-numeric: tabular-nums;
}
.shipmd .rn-sec ul {
  margin: 0;
  padding: 0;
  list-style: none;
  border-left: 2px solid color-mix(in srgb, var(--dot) 35%, transparent);
  margin-left: 11px;
}
.shipmd .rn-sec li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  padding: 7px 0 7px 14px;
  border-radius: 0 8px 8px 0;
}
.shipmd .rn-sec li:hover {
  background: var(--shipmd-soft);
}
.shipmd .rn-scope {
  padding: 1px 7px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  color: var(--shipmd-muted);
  background: var(--shipmd-soft);
  border: 1px solid var(--shipmd-border);
  border-radius: 6px;
}
.shipmd .rn-text {
  flex: 1 1 auto;
  min-width: 0;
}
.shipmd .rn-refs {
  display: inline-flex;
  gap: 4px;
}
.shipmd .rn-ref {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--shipmd-accent);
  text-decoration: none;
}
.shipmd a.rn-ref:hover,
.shipmd .rn-full:hover {
  text-decoration: underline;
}
.shipmd .rn-foot {
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px dashed var(--shipmd-border);
}
.shipmd .rn-full {
  font-size: 13px;
  font-weight: 500;
  color: var(--shipmd-accent);
  text-decoration: none;
}
.shipmd .rn-empty {
  color: var(--shipmd-muted);
  font-size: 13px;
}
`
