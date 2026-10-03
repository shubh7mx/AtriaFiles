import { describe, it, expect } from 'vitest';
import {
  classifyCollegeEmail,
  normalizeAndValidateDomain,
  evaluateCohortTagDisplay,
} from '@atrifiles/shared';

describe('Email Rules & Anonymity Invariants (Master Context)', () => {
  it('correctly classifies a standard student USN email (e.g. 1AT24CS048@ATRIA.EDU.IN) without storing or returning roll number', () => {
    const email = '1AT24CS048@ATRIA.EDU.IN';
    const result = classifyCollegeEmail(email);

    expect(result.isValidDomain).toBe(true);
    expect(result.affiliation).toBe('student');
    expect(result.verificationLevel).toBe('college_email');
    expect(result.cohortYear).toBe(2024);
    expect(result.branchCode).toBe('CS');
    expect(result.needsReview).toBe(false);

    // CRITICAL ANONYMITY ASSERTION: Verify roll number '048' is NOT present in any returned field
    const resultJson = JSON.stringify(result);
    expect(resultJson).not.toContain('048');
    expect((result as any).rollNumber).toBeUndefined();
    expect((result as any).usn).toBeUndefined();
  });

  it('rejects domain lookalike spoofing attacks (e.g. atria.edu.attacker.com)', () => {
    const spoofedEmail = '1at24cs048@atria.edu.attacker.com';
    const { isValid } = normalizeAndValidateDomain(spoofedEmail);
    expect(isValid).toBe(false);

    const classification = classifyCollegeEmail(spoofedEmail);
    expect(classification.isValidDomain).toBe(false);
    expect(classification.needsReview).toBe(true);
  });

  it('handles 3-letter branch codes (e.g. 1at23ise012@atria.edu) properly', () => {
    const email = '1at23ise012@atria.edu';
    const result = classifyCollegeEmail(email);

    expect(result.affiliation).toBe('student');
    expect(result.cohortYear).toBe(2023);
    expect(result.branchCode).toBe('ISE');
    expect(JSON.stringify(result)).not.toContain('012');
  });

  it('flags faculty email hash match as faculty affiliation', () => {
    const facultyEmail = 'hod.cse@atria.edu';
    const result = classifyCollegeEmail(facultyEmail, true);

    expect(result.affiliation).toBe('faculty');
    expect(result.cohortYear).toBeNull();
    expect(result.branchCode).toBeNull();
    expect(result.needsReview).toBe(false);
  });

  it('sends unmatched non-USN email to pending admin review queue by default', () => {
    const unknownStaffEmail = 'admin.office@atria.edu';
    const result = classifyCollegeEmail(unknownStaffEmail, false);

    expect(result.affiliation).toBe('pending');
    expect(result.needsReview).toBe(true);
    expect(result.cohortYear).toBeNull();
  });

  it('rejects ancient or future year USNs outside 7-year validity window', () => {
    const ancientEmail = '1at08cs999@atria.edu';
    const result = classifyCollegeEmail(ancientEmail);
    expect(result.affiliation).toBe('pending');
    expect(result.needsReview).toBe(true);
  });

  describe('Cohort Tag Visibility Matrix', () => {
    it('shows full cohort tag ("24 · CS") when user enabled it, room allows it, and cohort size >= 25', () => {
      const display = evaluateCohortTagDisplay({
        showCohortTagPreference: true,
        roomAllowsCohortTags: true,
        cohortMemberCount: 42,
        verificationLevel: 'college_email',
        cohortYear: 2024,
        branchCode: 'CS',
      });

      expect(display.shouldDisplay).toBe(true);
      expect(display.tagText).toBe("'24 · CS");
    });

    it('hides branch code when cohort size is below anonymity threshold (<25 members)', () => {
      const display = evaluateCohortTagDisplay({
        showCohortTagPreference: true,
        roomAllowsCohortTags: true,
        cohortMemberCount: 12,
        verificationLevel: 'college_email',
        cohortYear: 2024,
        branchCode: 'CS',
      });

      expect(display.shouldDisplay).toBe(true);
      expect(display.tagText).toBe("'24");
      expect(display.tooltip).toContain('Branch hidden for cohort anonymity');
    });

    it('hides cohort tag completely in rooms that forbid it (Confessions & Brutal)', () => {
      const display = evaluateCohortTagDisplay({
        showCohortTagPreference: true,
        roomAllowsCohortTags: false,
        cohortMemberCount: 50,
        verificationLevel: 'college_email',
        cohortYear: 2024,
        branchCode: 'CS',
      });

      expect(display.shouldDisplay).toBe(false);
      expect(display.tagText).toBeNull();
    });

    it('verifies @atria.edu.in domain is valid and parsed identically to @atria.edu', () => {
      const email1 = '1at24cs048@atria.edu.in';
      const email2 = '1at24cs048@atria.edu';

      const res1 = classifyCollegeEmail(email1);
      const res2 = classifyCollegeEmail(email2);

      expect(res1.isValidDomain).toBe(true);
      expect(res1.affiliation).toBe('student');
      expect(res1.cohortYear).toBe(2024);
      expect(res1.branchCode).toBe('CS');
      expect(res1.affiliation).toBe(res2.affiliation);
      expect(res1.cohortYear).toBe(res2.cohortYear);
      expect(res1.branchCode).toBe(res2.branchCode);
    });
  });
});
