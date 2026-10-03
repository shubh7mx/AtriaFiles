export type UserAffiliation = 'student' | 'faculty' | 'staff' | 'alumni' | 'pending';
export type VerificationLevel = 'college_email' | 'invite_code' | 'admin_approved';

export interface EmailClassificationResult {
  affiliation: UserAffiliation;
  verificationLevel: VerificationLevel;
  cohortYear: number | null;
  branchCode: string | null;
  needsReview: boolean;
  isValidDomain: boolean;
}

export interface ClassificationConfig {
  allowedEmailDomains: string[];
  collegeCode: string;
  usnRegex: RegExp;
  programYears: number;
  academicYearStart: { month: number; day: number };
  unmatchedEmailPolicy: 'review' | 'faculty';
  cohortTagMin: number;
}

export const DEFAULT_CLASSIFICATION_CONFIG: ClassificationConfig = {
  allowedEmailDomains: ['atria.edu', 'atria.edu.in', 'students.atria.edu'],
  collegeCode: '1at',
  usnRegex: /^1at(\d{2})([a-z]{2,3})(\d{3})$/i,
  programYears: 4,
  academicYearStart: { month: 8, day: 1 },
  unmatchedEmailPolicy: 'review',
  cohortTagMin: 25,
};

export function normalizeAndValidateDomain(
  rawEmail: string,
  allowedDomains: string[] = DEFAULT_CLASSIFICATION_CONFIG.allowedEmailDomains,
): { normalized: string; domain: string; localPart: string; isValid: boolean } {
  const trimmed = rawEmail.trim().toLowerCase();
  const parts = trimmed.split('@');

  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { normalized: trimmed, domain: '', localPart: '', isValid: false };
  }

  const [localPart, domain] = parts;
  const isExactDomain = allowedDomains.some((d) => domain === d.toLowerCase());

  return {
    normalized: `${localPart}@${domain}`,
    domain: domain!,
    localPart: localPart!,
    isValid: isExactDomain,
  };
}

export function classifyCollegeEmail(
  rawEmail: string,
  isFacultyEmailHashed: boolean = false,
  config: ClassificationConfig = DEFAULT_CLASSIFICATION_CONFIG,
): EmailClassificationResult {
  const { localPart, isValid } = normalizeAndValidateDomain(
    rawEmail,
    config.allowedEmailDomains,
  );

  if (!isValid) {
    return {
      affiliation: 'pending',
      verificationLevel: 'college_email',
      cohortYear: null,
      branchCode: null,
      needsReview: true,
      isValidDomain: false,
    };
  }

  const match = localPart.match(config.usnRegex);
  if (match) {
    const rawYear = Number.parseInt(match[1] || '0', 10);
    const rawBranch = (match[2] || '').toUpperCase();

    const currentYear = new Date().getFullYear();
    const fullCohortYear = 2000 + rawYear;

    if (fullCohortYear >= currentYear - 7 && fullCohortYear <= currentYear + 1) {
      return {
        affiliation: 'student',
        verificationLevel: 'college_email',
        cohortYear: fullCohortYear,
        branchCode: rawBranch,
        needsReview: false,
        isValidDomain: true,
      };
    }
  }

  if (isFacultyEmailHashed) {
    return {
      affiliation: 'faculty',
      verificationLevel: 'college_email',
      cohortYear: null,
      branchCode: null,
      needsReview: false,
      isValidDomain: true,
    };
  }

  if (config.unmatchedEmailPolicy === 'faculty') {
    return {
      affiliation: 'faculty',
      verificationLevel: 'college_email',
      cohortYear: null,
      branchCode: null,
      needsReview: false,
      isValidDomain: true,
    };
  }

  return {
    affiliation: 'pending',
    verificationLevel: 'college_email',
    cohortYear: null,
    branchCode: null,
    needsReview: true,
    isValidDomain: true,
  };
}

export interface CohortTagContext {
  showCohortTagPreference: boolean;
  roomAllowsCohortTags: boolean;
  cohortMemberCount: number;
  verificationLevel: VerificationLevel;
  isInviteBatchTrusted?: boolean;
  cohortYear: number | null;
  branchCode: string | null;
}

export function evaluateCohortTagDisplay(
  ctx: CohortTagContext,
  cohortTagMin: number = DEFAULT_CLASSIFICATION_CONFIG.cohortTagMin,
): { shouldDisplay: boolean; tagText: string | null; tooltip: string | null } {
  if (!ctx.showCohortTagPreference || !ctx.roomAllowsCohortTags) {
    return { shouldDisplay: false, tagText: null, tooltip: null };
  }

  const isVerified =
    ctx.verificationLevel === 'college_email' ||
    ctx.verificationLevel === 'admin_approved' ||
    ctx.isInviteBatchTrusted === true;

  if (!isVerified || !ctx.cohortYear || !ctx.branchCode) {
    return { shouldDisplay: false, tagText: null, tooltip: null };
  }

  const shortYear = `'${ctx.cohortYear.toString().slice(-2)}`;

  if (ctx.cohortMemberCount < cohortTagMin) {
    return {
      shouldDisplay: true,
      tagText: shortYear,
      tooltip: `Batch ${ctx.cohortYear} (Branch hidden for cohort anonymity)`,
    };
  }

  return {
    shouldDisplay: true,
    tagText: `${shortYear} · ${ctx.branchCode}`,
    tooltip: `Batch ${ctx.cohortYear}, ${ctx.branchCode}`,
  };
}
