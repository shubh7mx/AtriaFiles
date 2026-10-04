import React, { useState } from 'react';
import { AlertCircle, Info, X } from 'lucide-react';

export interface FormFieldProps {
  label: string;
  required?: boolean;
  optional?: boolean;
  helperText?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  required,
  optional,
  helperText,
  error,
  children,
  className = '',
}) => {
  return (
    <div className={`space-y-1.5 text-left font-sans ${className}`}>
      <label className="text-xs font-sans font-medium text-white flex items-center justify-between">
        <span>{label}</span>
        {required && <span className="text-[11px] text-[#8E8E9A] font-normal">(required)</span>}
        {optional && <span className="text-[11px] text-[#8E8E9A] font-normal">(optional)</span>}
      </label>

      {children}

      {error ? (
        <p className="text-[11px] text-[#FF5A66] flex items-center gap-1 mt-1 font-sans">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-[11px] text-[#8E8E9A] leading-relaxed font-sans mt-1">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};

export interface ChipInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
}

export const ChipInput: React.FC<ChipInputProps> = ({
  tags,
  onChange,
  placeholder = 'Type and press Enter...',
  maxTags = 6,
}) => {
  const [inputVal, setInputVal] = useState('');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const trimmed = inputVal.trim().replace(/^,|,$/g, '');
      if (trimmed && !tags.includes(trimmed) && tags.length < maxTags) {
        onChange([...tags, trimmed]);
        setInputVal('');
      }
    } else if (e.key === 'Backspace' && !inputVal && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  };

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter((t) => t !== tagToRemove));
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-white/[0.04] border border-white/10 focus-within:border-[#E5202F] transition-all min-h-[44px]">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/10 text-xs font-sans text-white border border-white/10"
        >
          <span>{tag}</span>
          <button
            type="button"
            onClick={() => removeTag(tag)}
            className="text-[#8E8E9A] hover:text-white"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}

      {tags.length < maxTags && (
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={tags.length === 0 ? placeholder : ''}
          className="flex-1 bg-transparent border-none outline-none text-xs text-white placeholder-[#8E8E9A] min-w-[120px] px-1 py-0.5 font-sans"
        />
      )}
    </div>
  );
};

export interface NoticeProps {
  variant?: 'neutral' | 'warning';
  title?: string;
  children: React.ReactNode;
}

export const Notice: React.FC<NoticeProps> = ({
  variant = 'neutral',
  title,
  children,
}) => {
  const isWarning = variant === 'warning';
  return (
    <div
      className={`p-3.5 rounded-2xl border text-xs text-left font-sans space-y-1 ${
        isWarning
          ? 'bg-[#FFD60A]/10 border-[#FFD60A]/30 text-[#ECECF1]'
          : 'bg-white/[0.03] border-white/10 text-[#8E8E9A]'
      }`}
    >
      <div className="flex items-center gap-1.5 font-semibold text-white">
        {isWarning ? (
          <AlertCircle className="w-4 h-4 text-[#FFD60A]" />
        ) : (
          <Info className="w-4 h-4 text-[#8E8E9A]" />
        )}
        {title && <span>{title}</span>}
      </div>
      <div className="leading-relaxed">{children}</div>
    </div>
  );
};
