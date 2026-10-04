import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';

export interface GlassNavbarProps {
  onSignIn?: () => void;
}

export const GlassNavbar: React.FC<GlassNavbarProps> = ({ onSignIn }) => {
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const lastScrollY = useRef(0);
  const menuRef = useRef<HTMLDivElement>(null);

  // Scroll detection: dense background and smart hide on fast downward scroll (mobile)
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > 24);

      if (window.innerWidth < 768) {
        if (currentScrollY > lastScrollY.current + 20 && currentScrollY > 120) {
          setIsVisible(false);
        } else if (currentScrollY < lastScrollY.current - 10 || currentScrollY <= 80) {
          setIsVisible(true);
        }
      } else {
        setIsVisible(true);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // IntersectionObserver for active section highlight
  useEffect(() => {
    const sectionIds = ['files', 'how-it-works', 'privacy', 'rules'];
    const observers: IntersectionObserver[] = [];

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setActiveSection(id);
            }
          });
        },
        { rootMargin: '-20% 0px -60% 0px' },
      );

      observer.observe(el);
      observers.push(observer);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, []);

  // Close mobile menu on Escape key & trap focus
  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  const navLinks = [
    { href: '#files', label: "What's inside", id: 'files' },
    { href: '#how-it-works', label: 'How it works', id: 'how-it-works' },
    { href: '#privacy', label: 'Privacy', id: 'privacy' },
    { href: '/rules', label: 'Rules', isExternal: true },
  ];

  const handleLinkClick = (href: string, isExternal?: boolean) => {
    setIsMobileMenuOpen(false);
    if (isExternal) {
      navigate(href);
    } else {
      const target = document.querySelector(href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <>
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-50 px-4 py-2 bg-[#E5202F] text-white rounded-lg text-xs font-mono font-bold shadow-lg ring-2 ring-white"
      >
        Skip to main content
      </a>

      {/* Floating Pill Header */}
      <header
        role="banner"
        className={`fixed top-4 left-0 right-0 z-40 flex justify-center px-3 sm:px-4 transition-all duration-300 pointer-events-none ${
          isVisible ? 'translate-y-0 opacity-100' : '-translate-y-24 opacity-0'
        }`}
      >
        <nav
          aria-label="Primary"
          className={`pointer-events-auto w-full max-w-[880px] h-14 rounded-full px-4 sm:px-5 flex items-center justify-between transition-all duration-300 border select-none ${
            isScrolled
              ? 'bg-[#0E0E14]/90 border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.15)] backdrop-blur-xl'
              : 'bg-[#121218]/70 border-white/[0.10] shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md'
          }`}
        >
          {/* 1. Logo Left */}
          <Link
            to="/"
            aria-label="AtriaFiles Home"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4455] rounded-full px-1"
          >
            <img
              src="/logo.svg"
              alt="AtriaFiles Logo"
              className="w-6 h-6 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.4)]"
            />
            <span className="font-bold text-sm tracking-tight text-white font-sans">
              AtriaFiles<span className="text-[#E5202F]">_</span>
            </span>
          </Link>

          {/* 2. Desktop Middle Navigation Links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const isSelected = activeSection === item.id;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleLinkClick(item.href, item.isExternal)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium font-sans transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4455] ${
                    isSelected
                      ? 'text-white bg-white/[0.08]'
                      : 'text-[#9A9AA8] hover:text-[#ECECF1] hover:bg-white/[0.04]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* 3. Action Right: Sign in Pill + Mobile Menu Toggle */}
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              onClick={onSignIn}
              aria-label="Sign in"
              className="inline-flex items-center justify-center h-9 px-4 rounded-full bg-[#E5202F] hover:bg-[#FF3B47] text-white text-xs font-semibold font-sans tracking-wide transition-all shadow-[0_0_14px_rgba(229,32,47,0.35)] hover:shadow-[0_0_20px_rgba(255,59,71,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 whitespace-nowrap"
            >
              Sign in
            </Link>

            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-full text-[#9A9AA8] hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4455] cursor-pointer"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Drawer Sheet */}
      {isMobileMenuOpen && (
        <div
          ref={menuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          className="fixed inset-0 z-50 bg-[#07070A]/95 backdrop-blur-2xl flex flex-col justify-between p-6 select-none animate-in fade-in duration-200"
        >
          <div className="flex items-center justify-between pb-6 border-b border-white/10">
            <Link
              to="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2.5"
            >
              <img src="/logo.svg" alt="AtriaFiles Logo" className="w-7 h-7 object-contain" />
              <span className="font-bold text-base text-white tracking-tight">
                AtriaFiles<span className="text-[#E5202F]">_</span>
              </span>
            </Link>

            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 rounded-xl text-[#9A9AA8] hover:text-white bg-white/5 border border-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col gap-3 py-8 text-left">
            <span className="text-[11px] font-mono text-[#E5202F] tracking-widest uppercase">
              // Navigation
            </span>
            {navLinks.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLinkClick(item.href, item.isExternal)}
                className="py-3 px-4 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 text-left text-base font-semibold text-white transition-all flex items-center justify-between"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 text-[#9A9AA8]" />
              </button>
            ))}
          </div>

          <div className="space-y-3 pt-6 border-t border-white/10">
            <Link
              to="/login"
              onClick={() => setIsMobileMenuOpen(false)}
              className="w-full py-3.5 rounded-xl bg-[#E5202F] text-white text-center text-sm font-bold flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(229,32,47,0.4)]"
            >
              <span>Sign in with College Email</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-[11px] text-[#9A9AA8] text-center font-mono">
              [ Independent student project ]
            </p>
          </div>
        </div>
      )}
    </>
  );
};
