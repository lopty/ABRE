import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown } from 'lucide-react';

interface Option {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputClass?: string;
  disabled?: boolean;
}

export default function SearchableSelect({
  options, value, onChange, placeholder = '— Select —', inputClass = '', disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find(o => o.value === value);
  const filtered = query
    ? options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  useEffect(() => {
    if (open && searchRef.current) searchRef.current.focus();
  }, [open]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); setQuery(''); }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', keyHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', keyHandler);
    };
  }, []);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => { if (!disabled) { setOpen(v => !v); setQuery(''); } }}
        className={inputClass}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          textAlign: 'left', width: '100%', cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
          {selected
            ? selected.label
            : <span style={{ opacity: 0.5 }}>{placeholder}</span>
          }
        </span>
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 ml-2 opacity-50"
          style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.15s' }}
        />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            zIndex: 9999,
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '4px',
            borderRadius: '12px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            backgroundColor: 'var(--theme-bg-tertiary, hsl(var(--surface-raised)))',
            border: '1px solid var(--theme-border-subtle, hsl(var(--border)))',
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '8px', borderBottom: '1px solid var(--theme-border-subtle, hsl(var(--border)))' }}>
            <div style={{ position: 'relative' }}>
              <Search
                className="w-3.5 h-3.5"
                style={{
                  position: 'absolute', left: '10px', top: '50%',
                  transform: 'translateY(-50%)', opacity: 0.5, pointerEvents: 'none',
                  color: 'var(--theme-text-muted, hsl(var(--text-secondary)))',
                }}
              />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Type to search…"
                onClick={e => e.stopPropagation()}
                style={{
                  width: '100%', paddingLeft: '30px', paddingRight: '10px',
                  paddingTop: '6px', paddingBottom: '6px',
                  fontSize: '13px', borderRadius: '8px', outline: 'none', border: 'none',
                  backgroundColor: 'var(--theme-bg-secondary, rgba(0,0,0,0.2))',
                  color: 'var(--theme-text-primary, hsl(var(--text-primary)))',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
            {value && (
              <button
                type="button"
                onClick={() => handleSelect('')}
                style={{
                  width: '100%', textAlign: 'left', padding: '8px 12px',
                  fontSize: '13px', border: 'none', background: 'transparent',
                  color: 'var(--theme-text-muted, hsl(var(--text-secondary)))',
                  cursor: 'pointer',
                }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)')}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                {placeholder}
              </button>
            )}
            {filtered.length === 0 ? (
              <div style={{ padding: '16px 12px', textAlign: 'center', fontSize: '13px', color: 'var(--theme-text-muted, hsl(var(--text-secondary)))' }}>
                No results
              </div>
            ) : filtered.map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelect(opt.value)}
                style={{
                  width: '100%', textAlign: 'left', padding: '8px 12px',
                  fontSize: '13px', border: 'none', cursor: 'pointer',
                  backgroundColor: opt.value === value
                    ? 'var(--theme-accent-bg, rgba(138,180,248,0.12))'
                    : 'transparent',
                  color: opt.value === value
                    ? 'var(--theme-accent, hsl(var(--accent)))'
                    : 'var(--theme-text-primary, hsl(var(--text-primary)))',
                  display: 'block',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}
                onMouseEnter={e => {
                  if (opt.value !== value) (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.06)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.backgroundColor = opt.value === value
                    ? 'var(--theme-accent-bg, rgba(138,180,248,0.12))' : 'transparent';
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
