import { useEffect, useRef, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import type { Profile, ResumeVersion } from '../types';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open, onClose, title, children, footer,
}: { open: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusables = () => Array.from(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Dialog'}
        onClick={(e) => e.stopPropagation()}
      >
        {title ? (
          <div className="row between" style={{ marginBottom: 14 }}>
            <h3>{title}</h3>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <span className="ms" aria-hidden="true">close</span>
            </button>
          </div>
        ) : null}
        {children}
        {footer ? <div className="row between wrap" style={{ marginTop: 18 }}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function Ring({ value, size = 96 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="ring" style={{ ['--size' as string]: `${size}px`, ['--pct' as string]: pct }} role="img" aria-label={`Score ${pct} out of 100`}>
      <div className="ring-val">
        <b>{pct}</b>
        <small>/100</small>
      </div>
    </div>
  );
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function openExternal(url: string) {
  if (!/^https?:\/\//i.test(url)) return;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildPrintDocument(title: string, htmlBody: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
  <style>
    body{font-family:Georgia,'Times New Roman',serif;color:#111;margin:40px auto;max-width:720px;line-height:1.6;font-size:12pt;white-space:pre-wrap}
    h1{font-family:Arial,Helvetica,sans-serif;font-size:20pt;margin:0 0 4px}
    h3{font-family:Arial,Helvetica,sans-serif;font-size:11pt;text-transform:uppercase;letter-spacing:.04em;margin:18px 0 6px}
    .meta{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#444;margin-bottom:18px}
    @media print{body{margin:16mm}}
  </style></head><body>${htmlBody}</body></html>`;
}

function showInlinePrintOverlay(title: string, htmlBody: string): boolean {
  const existing = document.getElementById('aivance-print-overlay');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'aivance-print-overlay';
  overlay.className = 'print-preview-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title);

  const bar = document.createElement('div');
  bar.className = 'print-preview-bar';

  const label = document.createElement('strong');
  label.textContent = title;

  const actions = document.createElement('div');
  actions.className = 'row';

  const printBtn = document.createElement('button');
  printBtn.type = 'button';
  printBtn.className = 'btn btn-primary btn-sm';
  printBtn.textContent = 'Print / Save PDF';
  printBtn.onclick = () => window.print();

  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'btn btn-outline btn-sm';
  dlBtn.textContent = 'Download HTML';
  dlBtn.onclick = () => {
    const blob = new Blob([buildPrintDocument(title, htmlBody)], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^\w.-]+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-ghost btn-sm';
  closeBtn.textContent = 'Close';
  closeBtn.onclick = () => overlay.remove();

  actions.append(printBtn, dlBtn, closeBtn);
  bar.append(label, actions);

  const sheet = document.createElement('article');
  sheet.className = 'print-preview-sheet';
  sheet.innerHTML = htmlBody;

  overlay.append(bar, sheet);
  document.body.appendChild(overlay);
  return true;
}

export function openPrintWindow(title: string, htmlBody: string) {
  // On Android Capacitor WebView, window.open popups are unreliable; use inline print overlay.
  if (Capacitor.isNativePlatform()) {
    return showInlinePrintOverlay(title, htmlBody);
  }
  const win = window.open('', '_blank', 'width=820,height=1000');
  if (!win) return showInlinePrintOverlay(title, htmlBody);
  win.document.write(buildPrintDocument(title, htmlBody));
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
  return true;
}

export function printResume(resume: ResumeVersion, profile: Profile): boolean {
  const html = `
    <h1>${escapeHtml(resume.role)}</h1>
    <div class="meta">${escapeHtml(profile.name)} • ${escapeHtml(profile.email)} • ${escapeHtml(profile.phone)} • ${escapeHtml(profile.portfolioUrl)}</div>
    <h3>Professional Summary</h3><p>${escapeHtml(resume.summary)}</p>
    <h3>Core Skills</h3><p>${escapeHtml(resume.skills.join(' • '))}</p>
    <h3>Experience</h3>
    ${resume.experience.map((e) => `<p><strong>${escapeHtml(e.role)} — ${escapeHtml(e.company)} (${escapeHtml(e.period)})</strong><br>${e.bullets.map((b) => `• ${escapeHtml(b)}`).join('<br>')}</p>`).join('')}
    <h3>Education</h3><p>${escapeHtml(resume.education)}</p>`;
  return openPrintWindow(`${resume.name}.pdf`, html);
}
