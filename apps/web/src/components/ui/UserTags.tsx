import React from 'react';
import {
  evaluateCohortTagDisplay,
  type UserAffiliation,
  type VerificationLevel,
} from '@atrifiles/shared';
import { Badge } from './Badge';

export interface UserTagsProps {
  affiliation?: UserAffiliation | string;
  role?: string;
  verificationLevel?: VerificationLevel | string;
  cohortYear?: number | null;
  branchCode?: string | null;
  showCohortTagPreference?: boolean;
  roomAllowsCohortTags?: boolean;
  cohortMemberCount?: number;
  isInviteBatchTrusted?: boolean;
  className?: string;
}

export const UserTags: React.FC<UserTagsProps> = ({
  affiliation = 'student',
  role = 'member',
  verificationLevel = 'college_email',
  cohortYear = null,
  branchCode = null,
  showCohortTagPreference = false,
  roomAllowsCohortTags = true,
  cohortMemberCount = 30,
  isInviteBatchTrusted = false,
  className = '',
}) => {
  // 1. Role Tags (Faculty, Staff, Mod, Admin)
  const isFaculty = affiliation === 'faculty';
  const isStaff = affiliation === 'staff';
  const isAlumni = affiliation === 'alumni';
  const isAdmin = role === 'admin';
  const isMod = role === 'mod';

  // 2. Cohort Tag Evaluation
  const cohortEvaluation = evaluateCohortTagDisplay({
    showCohortTagPreference,
    roomAllowsCohortTags,
    cohortMemberCount,
    verificationLevel: verificationLevel as VerificationLevel,
    isInviteBatchTrusted,
    cohortYear,
    branchCode,
  });

  return (
    <div className={`inline-flex items-center gap-1.5 flex-wrap ${className}`}>
      {/* Role / Affiliation Badge */}
      {isAdmin && (
        <Badge variant="accent" size="sm">
          ADMIN
        </Badge>
      )}
      {isMod && !isAdmin && (
        <Badge variant="warning" size="sm">
          MOD
        </Badge>
      )}
      {isFaculty && (
        <Badge variant="accent" size="sm" className="bg-[#5E5CE6]/20 text-[#5E5CE6] border-[#5E5CE6]/40">
          FACULTY
        </Badge>
      )}
      {isStaff && (
        <Badge variant="neutral" size="sm">
          STAFF
        </Badge>
      )}
      {isAlumni && (
        <Badge variant="neutral" size="sm" className="text-[#FFD60A] border-[#FFD60A]/30">
          ALUMNI
        </Badge>
      )}

      {/* Cohort Flair Tag */}
      {cohortEvaluation.shouldDisplay && cohortEvaluation.tagText && (
        <span
          title={cohortEvaluation.tooltip || undefined}
          className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-white/[0.04] border border-white/10 text-[#8E8E9A] hover:text-white transition-colors cursor-help select-none"
        >
          {cohortEvaluation.tagText}
        </span>
      )}
    </div>
  );
};
