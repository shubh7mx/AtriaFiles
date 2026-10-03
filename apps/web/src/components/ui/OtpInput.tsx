import React, { useRef, useState, useEffect } from 'react';
import { cn } from './Glass';

export interface OtpInputProps {
  length?: number;
  value?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
}

/**
 * 6-box OTP input with auto-advance, backspace navigation, and clipboard paste support.
 */
export const OtpInput: React.FC<OtpInputProps> = ({
  length = 6,
  value = '',
  onChange,
  onComplete,
  disabled = false,
  error = false,
  autoFocus = true,
}) => {
  const [internalOtp, setInternalOtp] = useState<string[]>(
    Array.from({ length }, (_, i) => value[i] || ''),
  );
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const arr = Array.from({ length }, (_, i) => value[i] || '');
    setInternalOtp(arr);
  }, [value, length]);

  const focusInput = (index: number) => {
    const input = inputsRef.current[index];
    if (input) {
      input.focus();
      input.select();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const char = e.target.value.replace(/[^0-9a-zA-Z]/g, '').slice(-1);
    const newOtp = [...internalOtp];
    newOtp[index] = char;
    setInternalOtp(newOtp);

    const combined = newOtp.join('');
    onChange?.(combined);

    if (char && index < length - 1) {
      focusInput(index + 1);
    }

    if (newOtp.every((c) => c.length > 0)) {
      onComplete?.(combined);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      if (!internalOtp[index] && index > 0) {
        focusInput(index - 1);
      } else {
        const newOtp = [...internalOtp];
        newOtp[index] = '';
        setInternalOtp(newOtp);
        onChange?.(newOtp.join(''));
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusInput(index - 1);
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      focusInput(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasteData = e.clipboardData
      .getData('text/plain')
      .replace(/[^0-9a-zA-Z]/g, '')
      .slice(0, length);

    if (!pasteData) return;

    const newOtp = Array.from({ length }, (_, i) => pasteData[i] || '');
    setInternalOtp(newOtp);
    const combined = newOtp.join('');
    onChange?.(combined);

    if (pasteData.length === length) {
      focusInput(length - 1);
      onComplete?.(combined);
    } else {
      focusInput(Math.min(pasteData.length, length - 1));
    }
  };

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
      {Array.from({ length }).map((_, i) => {
        const char = internalOtp[i] || '';
        const isFilled = Boolean(char);

        return (
          <input
            key={i}
            ref={(el) => {
              inputsRef.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={1}
            value={char}
            disabled={disabled}
            autoFocus={autoFocus && i === 0}
            onChange={(e) => handleChange(e, i)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            className={cn(
              'w-11 h-13 sm:w-13 sm:h-16 text-center text-xl sm:text-2xl font-bold font-display rounded-xl',
              'bg-white/[0.04] text-[#ECECF1] border border-white/10 transition-all duration-150',
              'focus:outline-none focus:border-[#E5202F] focus:ring-2 focus:ring-[#E5202F]/35 focus:bg-white/[0.08]',
              isFilled && 'border-[#E5202F]/50 bg-white/[0.06] shadow-[0_0_12px_rgba(229, 32, 47,0.15)]',
              error && 'border-[#E5202F] text-[#E5202F] focus:border-[#E5202F] focus:ring-[#E5202F]/30',
              disabled && 'opacity-40 cursor-not-allowed',
            )}
          />
        );
      })}
    </div>
  );
};