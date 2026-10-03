import React from 'react';

export interface FormFieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
  helper?: string;
  error?: string;
  htmlFor?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  helper,
  error,
  htmlFor,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div className={`flex flex-col gap-2 min-w-0 ${className}`} {...rest}>
      {label && (
        <label htmlFor={htmlFor} className="field-label">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <span className="type-caption text-[#FF5A66] font-sans">{error}</span>
      ) : helper ? (
        <span className="type-caption text-[#8E8E9A] font-sans">{helper}</span>
      ) : null}
    </div>
  );
};
