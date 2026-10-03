import React from 'react';

export interface DisclaimerProps {
  variant?: 'full' | 'short';
  className?: string;
  id?: string;
  contactEmail?: string;
}

export const Disclaimer: React.FC<DisclaimerProps> = ({
  variant = 'short',
  className = '',
  id,
  contactEmail = (import.meta as any).env?.VITE_CONTACT_EMAIL || 'contact@atriafiles.team',
}) => {
  if (variant === 'short') {
    return (
      <p
        id={id}
        className={`text-xs font-sans text-[#8E8E9A] leading-relaxed select-none ${className}`}
      >
        Independent student project. Not affiliated with Atria Institute of Technology, Atria University or any other institution.
      </p>
    );
  }

  return (
    <div
      id={id}
      className={`p-5 sm:p-6 rounded-2xl bg-white/[0.02] border border-white/10 text-xs sm:text-sm font-sans text-[#8E8E9A] leading-relaxed ${className}`}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#E5202F]/80" />
          <span className="font-sans uppercase tracking-[0.06em] text-xs font-semibold text-white">
            NON-AFFILIATION &amp; LEGAL DISCLAIMER
          </span>
        </div>
        <p>
          AtriaFiles is an independent project run by students. It is not affiliated with, endorsed by, sponsored by or officially connected to Atria Institute of Technology, Atria University, or any other school, college, university, company or organization. Institution names and marks belong to their respective owners and are used only to describe who this community is for.
        </p>
        <p>
          Posts on AtriaFiles are written by individual users and do not represent any institution. AtriaFiles is not an official channel for complaints, grievances or emergencies; for urgent help, contact campus authorities or local emergency services.
        </p>
        <p className="font-sans text-xs text-[#ECECF1]/90 pt-1">
          To report content or contact the team:{' '}
          <a
            href={`mailto:${contactEmail}`}
            className="text-[#FF5A66] hover:underline underline-offset-4 font-semibold"
          >
            {contactEmail}
          </a>
        </p>
      </div>
    </div>
  );
};
