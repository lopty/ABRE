export type SectionType = 'text' | 'image' | 'button' | 'divider' | 'spacer';

export interface Section {
  id: string;
  type: SectionType;
  bgColor: string;
  paddingV: number;
  paddingH: number;
  html: string;
  textColor: string;
  imageSrc: string;
  imageAlt: string;
  imageLink: string;
  imageWidth: string;
  imageAlign: 'left' | 'center' | 'right';
  btnText: string;
  btnUrl: string;
  btnBg: string;
  btnColor: string;
  btnRadius: number;
  btnAlign: 'left' | 'center' | 'right';
  btnPaddingV: number;
  btnPaddingH: number;
  dividerColor: string;
  dividerThickness: number;
  spacerHeight: number;
}

function sectionToHtml(s: Section): string {
  const pv = s.paddingV, ph = s.paddingH;
  switch (s.type) {
    case 'text':
      return `<tr><td style="background-color:${s.bgColor};padding:${pv}px ${ph}px;color:${s.textColor};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;">${s.html || '&nbsp;'}</td></tr>`;
    case 'image': {
      if (!s.imageSrc) return '';
      const margin = s.imageAlign === 'center' ? 'margin:0 auto;' : s.imageAlign === 'right' ? 'margin-left:auto;margin-right:0;' : '';
      const img = `<img src="${s.imageSrc}" alt="${s.imageAlt || ''}" style="max-width:${s.imageWidth};height:auto;display:block;${margin}" />`;
      const wrapped = s.imageLink ? `<a href="${s.imageLink}" target="_blank" style="display:block;text-decoration:none;">${img}</a>` : img;
      return `<tr><td style="background-color:${s.bgColor};padding:${pv}px ${ph}px;">${wrapped}</td></tr>`;
    }
    case 'button': {
      const btn = `<a href="${s.btnUrl || '#'}" target="_blank" style="display:inline-block;padding:${s.btnPaddingV}px ${s.btnPaddingH}px;background-color:${s.btnBg};color:${s.btnColor};text-decoration:none;border-radius:${s.btnRadius}px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:600;letter-spacing:0.3px;">${s.btnText || 'Click Here'}</a>`;
      return `<tr><td style="background-color:${s.bgColor};padding:${pv}px ${ph}px;text-align:${s.btnAlign};">${btn}</td></tr>`;
    }
    case 'divider':
      return `<tr><td style="background-color:${s.bgColor};padding:${pv}px ${ph}px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:${s.dividerThickness}px solid ${s.dividerColor};font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>`;
    case 'spacer':
      return `<tr><td style="${s.bgColor !== 'transparent' ? `background-color:${s.bgColor};` : ''}height:${s.spacerHeight}px;font-size:0;line-height:0;">&nbsp;</td></tr>`;
    default: return '';
  }
}

export function buildEmailHtml(sections: Section[], emailBg: string, companyName: string): string {
  const rows = sections.map(sectionToHtml).filter(Boolean).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
</head>
<body style="margin:0;padding:0;background-color:${emailBg};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="background-color:${emailBg};">
${rows}
<tr>
  <td style="padding:14px 32px;border-top:1px solid rgba(0,0,0,0.07);background-color:${emailBg};">
    <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;font-family:Arial,Helvetica,sans-serif;">This email was sent by <strong>${companyName}</strong> &bull; You are receiving this because you are a valued contact.</p>
  </td>
</tr>
</table>
</body>
</html>`;
}

export function makeSection(type: SectionType): Section {
  const base: Section = {
    id: crypto.randomUUID(), type, bgColor: '#ffffff', paddingV: 20, paddingH: 32,
    html: '', textColor: '#1a1a2e',
    imageSrc: '', imageAlt: '', imageLink: '', imageWidth: '100%', imageAlign: 'center',
    btnText: 'Click Here', btnUrl: 'https://', btnBg: '#2563eb', btnColor: '#ffffff',
    btnRadius: 6, btnAlign: 'center', btnPaddingV: 13, btnPaddingH: 28,
    dividerColor: '#e2e8f0', dividerThickness: 1,
    spacerHeight: 32,
  };
  if (type === 'text') base.html = '<p>Type your message here...</p>';
  if (type === 'divider') base.paddingV = 8;
  if (type === 'spacer') base.bgColor = 'transparent';
  if (type === 'button') base.paddingV = 24;
  return base;
}
