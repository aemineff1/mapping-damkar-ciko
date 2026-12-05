'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

interface MultiSelectDropdownProps {
  placeholder: string;
  options: SelectOption[];
  selected: string[];
  className?: string;
  onChange: (next: string[]) => void;
}

export default function MultiSelectDropdown({
  placeholder,
  options,
  selected,
  className = '',
  onChange,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const toggle = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((x) => x !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const summary =
    selected.length === 0
      ? placeholder
      : selected.length === 1
      ? options.find((o) => o.value === selected[0])?.label || selected[0]
      : `${selected.length} dipilih`;

  return (
    <div ref={ref} className={`ms-container ${className}`}>
      <button
        type="button"
        className="ms-trigger"
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
      >
        <span className="ms-trigger-text">{summary}</span>
        <span className="ms-trigger-right">
          {selected.length > 0 && <span className="ms-badge">{selected.length}</span>}
          <span>▾</span>
        </span>
      </button>

      {open && (
        <div className="ms-menu" role="listbox" aria-multiselectable="true">
          {selected.length > 0 && (
            <div className="ms-menu-header">
              <span>{selected.length} dipilih</span>
              <button
                type="button"
                className="ms-clear-btn"
                onClick={() => onChange([])}
              >
                Hapus pilihan
              </button>
            </div>
          )}

          {options.length === 0 ? (
            <div className="ms-empty">Tidak ada opsi</div>
          ) : (
            options.map((opt) => (
              <label key={opt.value} className="ms-option">
                <input
                  type="checkbox"
                  checked={selected.includes(opt.value)}
                  onChange={() => toggle(opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  );
}