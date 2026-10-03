import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Disclaimer } from '../ui/Disclaimer';
import { Button } from '../ui/Button';

export interface PublicLayoutProps {
  children: React.ReactNode;
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="w-full min-h-dvh flex flex-col justify-between bg-[#07070A] text-[#ECECF1] relative select-text overflow-x-hidden">
      {/* 1. Universal Sticky Public Header */}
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
            className="flex items-center gap-2.5 text-white font-mono font-bold text-base tracking-wider hover:opacity-90 transition-opacity"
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

          {/* Desktop Nav Links */}
          <nav
            aria-label="Public Navigation"
            className="hidden md:flex items-center gap-6 text-xs font-mono text-[#8E8E9A]"
          >
            <a href="/#what-is-inside" className="hover:text-white transition-colors">
              // ARCHITECTURE
            </a>
            <Link to="/rules" className="hover:text-white transition-colors">
              // RULES
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              // TERMS
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              // PRIVACY
            </Link>
            <Link to="/grievance" className="hover:text-white transition-colors">
              // GRIEVANCE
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
          <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-4 pb-4 border-b border-white/5 text-xs font-mono text-[#8E8E9A]">
            <Link to="/" className="flex items-center gap-2 text-white font-bold">
              <img
                src="/logo.svg"
                alt="AtriaFiles Logo"
                className="w-5 h-5 object-contain"
              />
              <span>
                AtriaFiles<span className="text-[#E5202F]">_</span>
              </span>
            </Link>
            <div className="flex items-center gap-6 flex-wrap justify-center">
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
              <Link to="/login" className="hover:text-white transition-colors">
                Sign In
              </Link>
            </div>
          </div>

          {/* Mandatory Non-Affiliation Disclaimer */}
          <div className="w-full text-left">
            <Disclaimer variant="full" />
          </div>

          <div className="text-[11px] font-mono text-[#63636E]">
            <span>AtriaFiles Network &copy; {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
