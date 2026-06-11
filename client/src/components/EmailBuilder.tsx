import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  GripVertical, Trash2, Plus, ChevronDown, ChevronUp,
  Type, Image as ImageIcon, Square, Minus, Space,
  Bold, Italic, Underline as UnderlineIcon,
  AlignLeft, AlignCenter, AlignRight,
  Link2, Upload, Palette
} from 'lucide-react';

type SectionType = 'text' | 'image' | 'button' | 'divider' | 'spacer';

interface Section {
  id: string;
  type: SectionType;
  bgColor: string;
  paddingV: number;
  paddingH: number;
  // text
  html: string;
  textColor: string;
  // image
  imageSrc: string;
  imageAlt: string;
  imageLink: string;
  imageWidth: string;
  imageAlign: 'left' | 'center' | 'right';
  // button
  btnText: string;
  btnUrl: string;
  btnBg: string;
  btnColor: string;
  btnRadius: number;
  btnAlign: 'left' | 'center' | 'right';
  btnPaddingV: number;
  btnPaddingH: number;
  // divider
  dividerColor: string;
  dividerThickness: number;
  // spacer
  spacerHeight: number;
}

function uid() { return crypto.randomUUID(); }

function makeSection(type: SectionType): Section {
  const base: Section = {
    id: uid(), type, bgColor: '#ffffff', paddingV: 20, paddingH: 32,
    html: '', textColor: '#1a1a2e',
    imageSrc: '', imageAlt: '', imageLink: '', imageWidth: '100%', imageAlign: 'center',
    btnText: 'Click Here', btnUrl: 'https://', btnBg: '#2563eb', btnColor: '#ffffff',
    btnRadius: 6, btnAlign: 'center', btnPaddingV: 13, btnPaddingH: 28,
    dividerColor: '#e2e8f0', dividerThickness: 1,
    spacerHeight: 32,
  };
  if (type === 'text') base.html = '<p>Type your message here...</p>';
  if (type === 'divider') { base.paddingV = 8; }
  if (type === 'spacer') { base.bgColor = 'transparent'; }
  if (type === 'button') { base.paddingV = 24; }
  return base;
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

interface TextEditorProps {
  html: string;
  textColor: string;
  onChange: (html: string) => void;
}
function TextEditor({ html, textColor, onChange }: TextEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== html) {
      ref.current.innerHTML = html;
    }
  }, []);
  const exec = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    ref.current?.focus();
    onChange(ref.current?.innerHTML || '');
  };
  return (
    <div className="rounded-lg overflow-hidden border border-white/10">
      <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-white/[0.04] border-b border-white/10">
        <button type="button" onMouseDown={e=>{e.preventDefault();exec('bold')}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
        <button type="button" onMouseDown={e=>{e.preventDefault();exec('italic')}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
        <button type="button" onMouseDown={e=>{e.preventDefault();exec('underline')}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]" title="Underline"><UnderlineIcon className="w-3.5 h-3.5" /></button>
        <div className="w-px h-4 bg-white/10 mx-1" />
        <button type="button" onMouseDown={e=>{e.preventDefault();exec('justifyLeft')}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]"><AlignLeft className="w-3.5 h-3.5" /></button>
        <button type="button" onMouseDown={e=>{e.preventDefault();exec('justifyCenter')}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]"><AlignCenter className="w-3.5 h-3.5" /></button>
        <button type="button" onMouseDown={e=>{e.preventDefault();exec('justifyRight')}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]"><AlignRight className="w-3.5 h-3.5" /></button>
        <div className="w-px h-4 bg-white/10 mx-1" />
        <button type="button" onMouseDown={e=>{e.preventDefault();const u=prompt('URL:');if(u)exec('createLink',u)}} className="p-1.5 rounded hover:bg-white/10 text-[var(--theme-text-muted)]" title="Link"><Link2 className="w-3.5 h-3.5" /></button>
        <select onMouseDown={e=>e.stopPropagation()} onChange={e=>{exec('fontSize',e.target.value);e.target.value='';}} className="ml-1 text-xs bg-transparent text-[var(--theme-text-muted)] border border-white/10 rounded px-1 py-0.5" defaultValue="">
          <option value="" disabled>Size</option>
          {[1,2,3,4,5,6,7].map(n=><option key={n} value={String(n)}>{['10','13','16','18','24','32','48'][n-1]}px</option>)}
        </select>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={() => onChange(ref.current?.innerHTML || '')}
        style={{ color: textColor, minHeight: 80, padding: '12px 14px', fontSize: 14, lineHeight: 1.7, outline: 'none', background: 'rgba(255,255,255,0.02)' }}
      />
    </div>
  );
}

interface EmailBuilderProps {
  onChange: (html: string) => void;
  companyName?: string;
}

export default function EmailBuilder({ onChange, companyName = 'Al Basel Group' }: EmailBuilderProps) {
  const [sections, setSections] = useState<Section[]>([makeSection('text')]);
  const [emailBg, setEmailBg] = useState('#f4f6f8');
  const [expanded, setExpanded] = useState<string | null>(sections[0]?.id || null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const emit = useCallback((secs: Section[], bg: string) => {
    onChange(buildEmailHtml(secs, bg, companyName));
  }, [onChange, companyName]);

  const update = (id: string, patch: Partial<Section>) => {
    setSections(prev => {
      const next = prev.map(s => s.id === id ? { ...s, ...patch } : s);
      emit(next, emailBg);
      return next;
    });
  };

  const add = (type: SectionType) => {
    const s = makeSection(type);
    setSections(prev => {
      const next = [...prev, s];
      emit(next, emailBg);
      return next;
    });
    setExpanded(s.id);
  };

  const remove = (id: string) => {
    setSections(prev => {
      const next = prev.filter(s => s.id !== id);
      emit(next, emailBg);
      return next;
    });
    if (expanded === id) setExpanded(null);
  };

  const changeEmailBg = (color: string) => {
    setEmailBg(color);
    emit(sections, color);
  };

  const handleDragStart = (e: React.DragEvent, i: number) => {
    e.dataTransfer.setData('text/plain', String(i));
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragOver = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(i);
  };
  const handleDrop = (e: React.DragEvent, toIdx: number) => {
    e.preventDefault();
    const fromIdx = Number(e.dataTransfer.getData('text/plain'));
    setDragOver(null);
    if (isNaN(fromIdx) || fromIdx === toIdx) return;
    const next = [...sections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setSections(next);
    emit(next, emailBg);
  };
  const handleDragEnd = () => setDragOver(null);

  const uploadImage = (id: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => update(id, { imageSrc: reader.result as string });
    reader.readAsDataURL(file);
  };

  const sectionLabel: Record<SectionType, string> = {
    text: 'Text', image: 'Image', button: 'Button', divider: 'Divider', spacer: 'Spacer'
  };
  const sectionIcon: Record<SectionType, React.ReactNode> = {
    text: <Type className="w-3.5 h-3.5" />,
    image: <ImageIcon className="w-3.5 h-3.5" />,
    button: <Square className="w-3.5 h-3.5" />,
    divider: <Minus className="w-3.5 h-3.5" />,
    spacer: <div className="w-3.5 h-3.5" />,
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07]">
        <span className="text-[10px] text-[var(--theme-text-dim)] font-semibold uppercase tracking-wide mr-1">Add</span>
        {(['text','image','button','divider','spacer'] as SectionType[]).map(t => (
          <button key={t} type="button" onClick={() => add(t)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors border border-white/[0.06]">
            {sectionIcon[t]} {sectionLabel[t]}
          </button>
        ))}
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[var(--theme-text-dim)] font-medium">Email BG</span>
          <div className="relative w-7 h-7 rounded-lg overflow-hidden border border-white/10 cursor-pointer" style={{ background: emailBg }}>
            <input type="color" value={emailBg} onChange={e => changeEmailBg(e.target.value)}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
          </div>
        </div>
      </div>

      {/* Section List */}
      <div className="flex flex-col gap-2">
        {sections.map((s, i) => {
          const isExp = expanded === s.id;
          const isDragTarget = dragOver === i;
          return (
            <div key={s.id}
              onDragOver={e => handleDragOver(e, i)}
              onDrop={e => handleDrop(e, i)}
              onDragEnd={handleDragEnd}
              className={`rounded-xl border transition-all ${isDragTarget ? 'border-blue-500/60 shadow-[0_0_0_2px_rgba(59,130,246,0.2)]' : 'border-white/[0.07]'} bg-[var(--theme-bg-secondary)]`}
            >
              {/* Section Header */}
              <div className="flex items-center gap-2 px-3 py-2.5">
                <div
                  draggable
                  onDragStart={e => handleDragStart(e, i)}
                  className="cursor-grab active:cursor-grabbing text-[var(--theme-text-dim)] hover:text-[var(--theme-text-muted)] flex-shrink-0"
                >
                  <GripVertical className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)]">
                  {sectionIcon[s.type]}
                  <span className="font-medium">{sectionLabel[s.type]}</span>
                </div>
                {/* Mini preview */}
                <div className="flex-1 overflow-hidden">
                  {s.type === 'text' && !isExp && (
                    <span className="text-[11px] text-[var(--theme-text-dim)] truncate block"
                      dangerouslySetInnerHTML={{ __html: s.html.replace(/<[^>]*>/g, ' ').slice(0, 60) }} />
                  )}
                  {s.type === 'image' && !isExp && s.imageSrc && (
                    <span className="text-[11px] text-[var(--theme-text-dim)]">Image attached</span>
                  )}
                  {s.type === 'button' && !isExp && (
                    <span className="text-[11px]" style={{ color: s.btnBg }}>[ {s.btnText} ]</span>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {/* Section BG color dot */}
                  <div className="relative w-5 h-5 rounded overflow-hidden border border-white/10" style={{ background: s.bgColor === 'transparent' ? 'repeating-conic-gradient(#555 0 25%, #333 0 50%) 0 0/8px 8px' : s.bgColor }}>
                    <input type="color" value={s.bgColor === 'transparent' ? '#ffffff' : s.bgColor}
                      onChange={e => update(s.id, { bgColor: e.target.value })}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" title="Section background color" />
                  </div>
                  <button type="button" onClick={() => setExpanded(isExp ? null : s.id)}
                    className="p-1 rounded hover:bg-white/[0.08] text-[var(--theme-text-dim)] hover:text-[var(--theme-text-primary)] transition-colors">
                    {isExp ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  <button type="button" onClick={() => remove(s.id)}
                    className="p-1 rounded hover:bg-red-500/10 text-[var(--theme-text-dim)] hover:text-red-400 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Section Settings Panel */}
              {isExp && (
                <div className="border-t border-white/[0.06] px-3 py-3 space-y-3">

                  {/* Shared: BG color + padding */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                      <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Section BG</span>
                      <div className="relative w-6 h-6 rounded border border-white/10 overflow-hidden" style={{ background: s.bgColor === 'transparent' ? 'repeating-conic-gradient(#555 0 25%, #333 0 50%) 0 0/8px 8px' : s.bgColor }}>
                        <input type="color" value={s.bgColor === 'transparent' ? '#ffffff' : s.bgColor}
                          onChange={e => update(s.id, { bgColor: e.target.value })}
                          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
                      </div>
                    </label>
                    <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                      <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Pad V</span>
                      <input type="number" value={s.paddingV} min={0} max={80}
                        onChange={e => update(s.id, { paddingV: Number(e.target.value) })}
                        className="w-14 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)] text-xs" />
                    </label>
                    <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                      <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Pad H</span>
                      <input type="number" value={s.paddingH} min={0} max={80}
                        onChange={e => update(s.id, { paddingH: Number(e.target.value) })}
                        className="w-14 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)] text-xs" />
                    </label>
                  </div>

                  {/* TEXT */}
                  {s.type === 'text' && (
                    <>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)] text-xs">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Text Color</span>
                          <div className="relative w-6 h-6 rounded border border-white/10 overflow-hidden" style={{ background: s.textColor }}>
                            <input type="color" value={s.textColor} onChange={e => update(s.id, { textColor: e.target.value })}
                              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
                          </div>
                        </label>
                      </div>
                      <TextEditor html={s.html} textColor={s.textColor}
                        onChange={html => update(s.id, { html })} />
                    </>
                  )}

                  {/* IMAGE */}
                  {s.type === 'image' && (
                    <div className="space-y-2.5">
                      {s.imageSrc ? (
                        <div className="relative group">
                          <img src={s.imageSrc} alt="preview" className="max-h-32 rounded-lg object-contain border border-white/10" />
                          <button type="button" onClick={() => update(s.id, { imageSrc: '' })}
                            className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => fileRefs.current[s.id]?.click()}
                          onDragOver={e => e.preventDefault()}
                          onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) uploadImage(s.id, f); }}
                          className="flex flex-col items-center justify-center gap-2 py-6 rounded-lg border-2 border-dashed border-white/10 hover:border-white/20 cursor-pointer transition-colors text-[var(--theme-text-dim)] hover:text-[var(--theme-text-muted)]">
                          <Upload className="w-5 h-5" />
                          <span className="text-xs">Click to upload or drag & drop</span>
                        </div>
                      )}
                      <input ref={el => { fileRefs.current[s.id] = el; }} type="file" accept="image/*" className="hidden"
                        onChange={e => { const f = e.target.files?.[0]; if (f) uploadImage(s.id, f); e.target.value = ''; }} />
                      <div className="flex flex-wrap gap-2 text-xs">
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Link URL</span>
                          <input type="url" value={s.imageLink} onChange={e => update(s.id, { imageLink: e.target.value })}
                            placeholder="https://..." className="w-48 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Width</span>
                          <input type="text" value={s.imageWidth} onChange={e => update(s.id, { imageWidth: e.target.value })}
                            placeholder="100%" className="w-20 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Align</span>
                          <select value={s.imageAlign} onChange={e => update(s.id, { imageAlign: e.target.value as any })}
                            className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]">
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* BUTTON */}
                  {s.type === 'button' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-2 text-xs">
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Text</span>
                          <input type="text" value={s.btnText} onChange={e => update(s.id, { btnText: e.target.value })}
                            className="w-36 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">URL</span>
                          <input type="url" value={s.btnUrl} onChange={e => update(s.id, { btnUrl: e.target.value })}
                            placeholder="https://..." className="w-48 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-3 items-center text-xs">
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Button BG</span>
                          <div className="relative w-6 h-6 rounded border border-white/10 overflow-hidden" style={{ background: s.btnBg }}>
                            <input type="color" value={s.btnBg} onChange={e => update(s.id, { btnBg: e.target.value })}
                              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
                          </div>
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Text Color</span>
                          <div className="relative w-6 h-6 rounded border border-white/10 overflow-hidden" style={{ background: s.btnColor }}>
                            <input type="color" value={s.btnColor} onChange={e => update(s.id, { btnColor: e.target.value })}
                              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
                          </div>
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Radius</span>
                          <input type="number" value={s.btnRadius} min={0} max={50} onChange={e => update(s.id, { btnRadius: Number(e.target.value) })}
                            className="w-14 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                        </label>
                        <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                          <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Align</span>
                          <select value={s.btnAlign} onChange={e => update(s.id, { btnAlign: e.target.value as any })}
                            className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]">
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </label>
                      </div>
                      {/* Live preview */}
                      <div className="rounded-lg p-3 text-center" style={{ background: s.bgColor }}>
                        <a style={{ display:'inline-block', padding:`${s.btnPaddingV}px ${s.btnPaddingH}px`, background: s.btnBg, color: s.btnColor, borderRadius: s.btnRadius, fontSize: 14, fontWeight: 600, textDecoration:'none' }}>
                          {s.btnText || 'Click Here'}
                        </a>
                      </div>
                    </div>
                  )}

                  {/* DIVIDER */}
                  {s.type === 'divider' && (
                    <div className="flex flex-wrap gap-3 items-center text-xs">
                      <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                        <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Color</span>
                        <div className="relative w-6 h-6 rounded border border-white/10 overflow-hidden" style={{ background: s.dividerColor }}>
                          <input type="color" value={s.dividerColor} onChange={e => update(s.id, { dividerColor: e.target.value })}
                            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" />
                        </div>
                      </label>
                      <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                        <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Thickness</span>
                        <input type="number" value={s.dividerThickness} min={1} max={10}
                          onChange={e => update(s.id, { dividerThickness: Number(e.target.value) })}
                          className="w-14 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                      </label>
                    </div>
                  )}

                  {/* SPACER */}
                  {s.type === 'spacer' && (
                    <label className="flex items-center gap-1.5 text-[var(--theme-text-muted)] text-xs">
                      <span className="text-[10px] uppercase tracking-wide font-semibold text-[var(--theme-text-dim)]">Height (px)</span>
                      <input type="number" value={s.spacerHeight} min={8} max={200}
                        onChange={e => update(s.id, { spacerHeight: Number(e.target.value) })}
                        className="w-16 px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[var(--theme-text-primary)]" />
                    </label>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {sections.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-[var(--theme-text-dim)] border border-dashed border-white/10 rounded-xl">
            <Plus className="w-6 h-6" />
            <span className="text-sm">Use the toolbar above to add your first section</span>
          </div>
        )}
      </div>
    </div>
  );
}
