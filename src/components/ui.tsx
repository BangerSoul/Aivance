import { useEffect, type ReactNode } from 'react';
import type { Profile, ResumeVersion } from '../types';

export function Modal({
  open, onClose, title, children, footer,
}: { open: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        {title ? (
          <div className="row between" style={{ marginBottom: 14 }}>
            <h3>{title}</h3>
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              <span className="ms">close</span>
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
    <div className="ring" style={{ ['--size' as string]: `${size}px`, ['--pct' as string]: pct }}>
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

export function openPrintWindow(title: string, htmlBody: string) {
  const win = window.open('', '_blank', 'width=820,height=1000');
  if (!win) return false;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
  <style>
    body{font-family:Georgia,'Times New Roman',serif;color:#111;margin:40px auto;max-width:720px;line-height:1.6;font-size:12.5pt;white-space:pre-wrap}
    h1{font-family:Arial,Helvetica,sans-serif;font-size:20pt;margin:0 0 4px}
    .meta{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#444;margin-bottom:22px}
    @media print{body{margin:16mm}}
  </style></head><body>${htmlBody}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
  return true;
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
