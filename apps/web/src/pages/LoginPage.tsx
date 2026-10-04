import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Mail,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import {
  Button,
  Input,
  OtpInput,
  PageTransition,
  Avatar,
  Icon,
  useToast,
  Disclaimer,
  GlowCard,
  AmbientBackground,
  Eyebrow,
  SheetModal,
} from '../components/ui';
import { useAuth, type UserSession } from '../lib/auth';

/**
 * Vault Entry Flow:
 * Step 1: VERIFY ACCESS (College email)
 * Step 2: 6-digit Code (Numeric)
 * Step 3: Vault sequence: "Verifying..." -> "ACCESS GRANTED" -> Character reveal of handle -> /home
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, isAuthenticated, requestOtp, verifyOtp, rerollHandle, acceptRules } = useAuth();

  const [step, setStep] = useState<'email' | 'otp' | 'granted' | 'onboard'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isFirstYearModalOpen, setIsFirstYearModalOpen] = useState(false);
  const [fyAdmissionNo, setFyAdmissionNo] = useState('');
  const [fyEmail, setFyEmail] = useState('');
  const [fyBranch, setFyBranch] = useState('');
  const [fySubmitting, setFySubmitting] = useState(false);

  const handleFirstYearSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fyAdmissionNo.trim() || !fyEmail.trim() || !fyBranch.trim()) {
      toast.danger('Missing Fields', 'Please fill out all verification fields.');
      return;
    }

    setFySubmitting(true);
    try {
      const res = await fetch('/api/auth/first-year-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admissionNumber: fyAdmissionNo.trim(),
          email: fyEmail.trim().toLowerCase(),
          branch: fyBranch.trim(),
        }),
      });
      const data = await res.json();
      setFySubmitting(false);

      if (data.ok) {
        toast.success('Verification Submitted', data.message || 'Request queued for review.');
        setIsFirstYearModalOpen(false);
        setFyAdmissionNo('');
        setFyEmail('');
        setFyBranch('');
      } else {
        toast.danger('Submission Failed', data.error || 'Could not submit verification.');
      }
    } catch (err: any) {
      setFySubmitting(false);
      toast.danger('Network Error', err?.message || 'Failed to submit verification.');
    }
  };
  const [resendCooldown, setResendCooldown] = useState(0);

  // Handle reveal state
  const [onboardingUser, setOnboardingUser] = useState<UserSession | null>(null);
  const [revealedHandleIndex, setRevealedHandleIndex] = useState(0);
  const [rulesChecked, setRulesChecked] = useState(false);
  const [hasRerolled, setHasRerolled] = useState(false);

  // If already authenticated and rules are accepted, redirect to /home
  useEffect(() => {
    if (isAuthenticated && user?.rulesAccepted && step === 'email') {
      const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/home';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location, step]);

  // Cooldown interval
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle step 1: Request OTP
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    const normalized = email.trim().toLowerCase();

    setIsLoading(true);
    const result = await requestOtp(normalized);
    setIsLoading(false);

    if (result.ok) {
      toast.success('Access Code Sent', 'Check your inbox for the 6-digit code.');
      setStep('otp');
      setResendCooldown(45);
    } else {
      setErrorMsg(result.error || 'Failed to dispatch verification code.');
    }
  };

  // Skip / proceed trigger for granted screen
  const proceedToApp = useCallback(() => {
    const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/home';
    navigate(from, { replace: true });
  }, [location, navigate]);

  // Step === 'granted' time-box and keyboard/click skip
  useEffect(() => {
    if (step !== 'granted') return;

    const isReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const timeoutDuration = isReducedMotion ? 500 : 1000;
    const timer = setTimeout(proceedToApp, timeoutDuration);

    const handleKeyDown = () => proceedToApp();
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [step, proceedToApp]);

  // Handle step 2: Verify OTP
  const handleOtpComplete = async (code: string) => {
    setOtp(code);
    setErrorMsg(null);
    setIsLoading(true);

    const result = await verifyOtp(email.trim().toLowerCase(), code);
    setIsLoading(false);

    if (result.ok && result.user) {
      setOnboardingUser(result.user);

      // Check if user already accepted rules previously
      if (result.user.rulesAccepted) {
        setStep('granted');
      } else {
        // First-time onboarding: Handle reveal + Community oath
        setStep('onboard');
      }
    } else {
      setErrorMsg(result.error || 'Invalid or expired code. Please try again.');
    }
  };

  // Character-by-character handle reveal animation
  useEffect(() => {
    if (step !== 'onboard' || !onboardingUser) return;
    const targetHandle = onboardingUser.handle;
    setRevealedHandleIndex(0);

    const interval = setInterval(() => {
      setRevealedHandleIndex((prev) => {
        if (prev < targetHandle.length) {
          return prev + 1;
        }
        clearInterval(interval);
        return prev;
      });
    }, 45);

    return () => clearInterval(interval);
  }, [step, onboardingUser]);

  // Reroll handle action
  const handleReroll = async () => {
    if (hasRerolled) return;
    setIsLoading(true);
    const result = await rerollHandle();
    setIsLoading(false);

    if (result.ok && result.handle) {
      setHasRerolled(true);
      if (onboardingUser) {
        setOnboardingUser({
          ...onboardingUser,
          handle: result.handle,
          avatarSeed: result.avatarSeed || onboardingUser.avatarSeed,
        });
      }
      toast.success('Handle Rerolled', `Your new identity is @${result.handle}`);
    } else {
      toast.danger('Reroll Failed', result.error || 'Could not reroll handle');
    }
  };

  // Finalize onboarding oath & navigate to app
  const handleFinalizeOnboarding = async () => {
    if (!rulesChecked) {
      toast.danger('Oath Required', 'You must accept the community safety rules.');
      return;
    }
    setIsLoading(true);
    const result = await acceptRules();
    setIsLoading(false);

    if (result.ok) {
      toast.success('Access Granted', 'Welcome to the network.');
      const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/home';
      navigate(from, { replace: true });
    } else {
      toast.danger('Error', result.error || 'Failed to finalize');
    }
  };

  const isTouchDevice =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: none)').matches;

  return (
    <PageTransition className="w-full min-h-[calc(100vh-140px)] grid place-items-center p-4 py-8 text-left relative">
      <AmbientBackground intensity="medium" />

      {/* -------------------------------------------------------------------
          VAULT ENTRY CARD (GlowCard Medium Intensity)
         ------------------------------------------------------------------- */}
      <div className="w-full max-w-md relative z-10 flex flex-col gap-4">
        <GlowCard intensity="medium" className="p-6 sm:p-8">
          {/* Step 1: Email Gate */}
          {step === 'email' && (
            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <Eyebrow>COLLEGE ENCLAVE</Eyebrow>
                <h1 className="type-h1 font-sans text-white font-bold">Access Verification</h1>
                <p className="type-caption text-[#8E8E9A]">
                  Enter your official student email to receive a secure, disposable single-use access code.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <Input
                  type="email"
                  placeholder="1at24cs048@atria.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  autoComplete="email"
                  autoFocus={!isTouchDevice}
                  className="font-mono"
                  rightIcon={<Icon icon={Mail} size={18} />}
                />

                {errorMsg && (
                  <span className="type-caption text-[#FF5A66] font-sans">
                    {errorMsg}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                disabled={!email || !email.includes('@')}
                rightIcon={<Icon icon={ArrowRight} size={18} />}
                labelShort="Send Code"
                className="w-full h-13 shadow-[0_0_20px_rgba(229,32,47,0.35)]"
              >
                Send Access Code
              </Button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setIsFirstYearModalOpen(true)}
                  className="text-xs text-[#8E8E9A] hover:text-[#FF5A66] transition-colors font-sans cursor-pointer"
                >
                  First-Year Student without @atria.edu email? <span className="underline font-semibold">Apply for Access →</span>
                </button>
              </div>
            </form>
          )}

          {/* Step 2: 6-Digit Verification Code */}
          {step === 'otp' && (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <Eyebrow>VERIFICATION</Eyebrow>
                <h1 className="type-h1 font-sans text-white font-bold">Enter 6-Digit Code</h1>
                <p className="type-caption text-[#8E8E9A]">
                  Sent to <strong className="text-white font-medium">{email}</strong>
                </p>
                <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-[11px] text-[#FFD60A] font-sans flex items-center gap-2">
                  <span>💡</span>
                  <span>Didn&apos;t receive it? Please <strong>check your Spam / Junk folder</strong>.</span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-4 py-2">
                <OtpInput
                  length={6}
                  value={otp}
                  onChange={setOtp}
                  onComplete={handleOtpComplete}
                  disabled={isLoading}
                  error={Boolean(errorMsg)}
                />

                {errorMsg && (
                  <span className="type-caption text-[#FF5A66] text-center font-sans">
                    {errorMsg}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10 type-caption">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setOtp('');
                    setErrorMsg(null);
                  }}
                  className="text-[#8E8E9A] hover:text-white transition-colors cursor-pointer"
                >
                  Change email
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || isLoading}
                  onClick={handleEmailSubmit}
                  className={`transition-colors cursor-pointer ${
                    resendCooldown > 0
                      ? 'text-[#8E8E9A]/50 cursor-not-allowed'
                      : 'text-[#E5202F] hover:underline'
                  }`}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                </button>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                disabled={otp.length !== 6}
                onClick={() => handleOtpComplete(otp)}
                className="w-full h-13 shadow-[0_0_20px_rgba(229,32,47,0.35)]"
              >
                Verify &amp; Enter
              </Button>
            </div>
          )}

          {/* Step 3: ACCESS GRANTED Sequence */}
          {step === 'granted' && (
            <div
              onClick={proceedToApp}
              role="button"
              tabIndex={0}
              className="flex flex-col items-center justify-center py-8 gap-4 text-center cursor-pointer select-none"
            >
              <div className="w-16 h-16 rounded-full bg-[#30D158]/10 border border-[#30D158]/40 flex items-center justify-center text-[#30D158] animate-bounce">
                <Icon icon={ShieldCheck} size={32} />
              </div>
              <div className="text-xl sm:text-2xl font-sans font-bold text-white tracking-wider">
                ACCESS GRANTED
              </div>
              <p className="type-caption text-[#8E8E9A] font-sans">
                Keys verified. Entering network... (Click or press any key to enter)
              </p>
            </div>
          )}

          {/* Step 4: First-Time Onboarding Oath & Identity Reveal */}
          {step === 'onboard' && onboardingUser && (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-1">
                <Eyebrow>ENCLAVE IDENTITY</Eyebrow>
                <h1 className="type-h1 font-sans text-white font-bold">Your anonymous handle</h1>
              </div>

              {/* Reveal Character Box */}
              <div className="w-full p-5 rounded-xl bg-black/40 border border-white/10 flex flex-col items-center gap-3 overflow-hidden">
                <Avatar
                  name={onboardingUser.handle}
                  size={64}
                  className="ring-2 ring-[#E5202F]/40 shadow-[0_0_16px_rgba(229,32,47,0.3)] shrink-0"
                />

                <div className="w-full px-2 text-center overflow-hidden">
                  <span className="text-xl sm:text-2xl font-sans font-bold text-white tracking-wide break-all inline-block max-w-full">
                    @{onboardingUser.handle.slice(0, revealedHandleIndex)}
                    {revealedHandleIndex < onboardingUser.handle.length && (
                      <span className="text-[#E5202F] animate-pulse">_</span>
                    )}
                  </span>
                </div>

                {!hasRerolled && (
                  <button
                    type="button"
                    onClick={handleReroll}
                    disabled={isLoading}
                    className="type-caption text-[#8E8E9A] hover:text-white flex items-center gap-1.5 pt-1 transition-colors cursor-pointer select-none"
                  >
                    <Icon icon={RotateCcw} size={16} />
                    <span>Reroll handle (one-time only)</span>
                  </button>
                )}
              </div>

              {/* Community Safety Oath */}
              <div className="flex flex-col gap-3">
                <label className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/10 cursor-pointer hover:bg-white/[0.04] transition-colors">
                  <input
                    type="checkbox"
                    checked={rulesChecked}
                    onChange={(e) => setRulesChecked(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-white/20 bg-black text-[#E5202F] focus:ring-0 focus:ring-offset-0 cursor-pointer"
                  />
                  <div className="type-caption text-[#ECECF1] leading-relaxed">
                    I understand AtriaFiles is an independent student project and not an official channel of any institution. I agree to the{' '}
                    <Link
                      to="/rules"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#FF5A66] hover:underline underline-offset-2 font-medium"
                      onClick={(e: React.MouseEvent) => e.stopPropagation()}
                    >
                      Rules
                    </Link>{' '}
                    and{' '}
                    <Link
                      to="/privacy"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#FF5A66] hover:underline underline-offset-2 font-medium"
                      onClick={(e: React.MouseEvent) => e.stopPropagation()}
                    >
                      Privacy Policy
                    </Link>
                    .
                  </div>
                </label>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                disabled={!rulesChecked}
                onClick={handleFinalizeOnboarding}
                className="w-full h-13 shadow-[0_0_20px_rgba(229,32,47,0.35)]"
              >
                I Agree &amp; Enter
              </Button>
            </div>
          )}
        </GlowCard>

        {/* Universal Disclaimer */}
        <Disclaimer variant="short" />

        {/* First-Year Student Admission Verification Modal */}
        <SheetModal
          isOpen={isFirstYearModalOpen}
          onClose={() => setIsFirstYearModalOpen(false)}
          title="First-Year Student Verification"
          description="Apply for verified campus access before official college email allocation."
        >
          <form onSubmit={handleFirstYearSubmit} className="space-y-4 text-left font-sans select-none">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white">
                Admission / Application Number
              </label>
              <Input
                type="text"
                value={fyAdmissionNo}
                onChange={(e) => setFyAdmissionNo(e.target.value)}
                placeholder="e.g. 22cdk022"
                required
                className="font-mono text-sm"
              />
              <p className="text-[11px] text-[#8E8E9A] italic">
                Only for verification, aren&apos;t stored permanently.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white">
                Personal Email Address
              </label>
              <Input
                type="email"
                value={fyEmail}
                onChange={(e) => setFyEmail(e.target.value)}
                placeholder="e.g. student.personal@gmail.com"
                required
                className="font-sans text-sm"
              />
              <p className="text-[11px] text-[#8E8E9A]">
                You will receive your approval confirmation &amp; access code here.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white">
                Academic Branch / Department
              </label>
              <Input
                type="text"
                value={fyBranch}
                onChange={(e) => setFyBranch(e.target.value)}
                placeholder="e.g. Computer Science (AI & ML)"
                required
                className="font-sans text-sm"
              />
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsFirstYearModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={fySubmitting}
                className="shadow-[0_0_12px_rgba(255,59,71,0.35)]"
              >
                Submit Application
              </Button>
            </div>
          </form>
        </SheetModal>
      </div>
    </PageTransition>
  );
}
