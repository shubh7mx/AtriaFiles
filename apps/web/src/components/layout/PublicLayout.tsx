import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Disclaimer } from '../ui/Disclaimer';
import { Button } from '../ui/Button';

export interface PublicLayoutProps {
  children: React.ReactNode;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();
  const isLanding = location.pathname === '/';

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (isLanding) {
    // Landing page manages its own floating pill navbar and glass footer
    return (
      <div className="w-full min-h-screen bg-[#07070A] text-[#ECECF1] relative select-text">
        {children}
      </div>
    );
  }

  return (
    <div className="w-full min-h-dvh flex flex-col justify-between bg-[#07070A] text-[#ECECF1] relative select-text overflow-x-hidden">
      {/* 1. Universal Sticky Public Header (for Legal / Auth / Info pages) */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 h-14 md:h-16 transition-all duration-200 ${
          isScrolled
            ? 'bg-[#07070A]/85 border-b border-white/10 backdrop-blur-md'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 h-full flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-white font-sans font-bold text-base tracking-tight hover:opacity-90 transition-opacity"
          >
            <img
              src="/logo.svg"
              alt="AtriaFiles Logo"
              className="w-8 h-8 object-contain"
            />
            <span>
              AtriaFiles<span className="text-[#E5202F]">_</span>
            </span>
          </Link>

          {/* Desktop Nav Links in plain sans */}
          <nav
            aria-label="Public Navigation"
            className="hidden md:flex items-center gap-6 text-sm text-[#8E8E9A] font-sans"
          >
            <a href="/#files" className="hover:text-white transition-colors">
              What&apos;s inside
            </a>
            <a href="/#how-it-works" className="hover:text-white transition-colors">
              How it works
            </a>
            <Link to="/rules" className="hover:text-white transition-colors">
              Rules
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
          </nav>

          {/* Action CTA */}
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="primary" size="sm">
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Main Content (with top padding for sticky header) */}
      <main className="w-full flex-1 pt-14 md:pt-16">{children}</main>

      {/* 3. Universal Footer with Non-Affiliation Disclaimer */}
      <footer className="w-full border-t border-white/10 bg-[#07070A] py-8 text-center mt-auto">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 flex flex-col gap-6 items-center">
          {/* Brand & Nav in Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-4 pb-4 border-b border-white/5 text-xs font-sans text-[#8E8E9A]">
            <Link to="/" className="flex items-center gap-2 text-white font-bold font-sans">
              <img
                src="/logo.svg"
                alt="AtriaFiles Logo"
                className="w-5 h-5 object-contain"
              />
              <span>
                AtriaFiles<span className="text-[#E5202F]">_</span>
              </span>
            </Link>
            <div className="flex items-center gap-6 flex-wrap justify-center font-sans">
              <Link to="/rules" className="hover:text-white transition-colors">
                Rules
              </Link>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms
              </Link>
              <Link to="/privacy" className="hover:text-white transition-colors">
                Privacy
              </Link>
              <Link to="/grievance" className="hover:text-white transition-colors">
                Grievance
              </Link>
              <Link to="/security" className="hover:text-white transition-colors">
                Security
              </Link>
              <Link to="/login" className="hover:text-white transition-colors">
                Sign In
              </Link>
            </div>
          </div>

          <Disclaimer />
        </div>
      </footer>
    </div>
  );
};
