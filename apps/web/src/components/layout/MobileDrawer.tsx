import React, { useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  MessageSquare,
  Flame,
  Users,
  Settings,
  Bell,
  LogOut,
  ShieldCheck,
  X,
  Compass,
} from 'lucide-react';
import { Avatar, Badge, Button } from '../ui';
import { useAuth } from '../../lib/auth';

export interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileDrawer: React.FC<MobileDrawerProps> = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!isOpen) return null;

  const pathname = location.pathname;

  const handleLogout = async () => {
    onClose();
    await logout();
    navigate('/login');
  };

  const NAV_ITEMS = [
    { label: 'Campus Home', path: '/home', icon: Home },
    { label: 'Campus Rooms', path: '/rooms', icon: MessageSquare },
    { label: 'Anonymous Confessions', path: '/confessions', icon: Flame },
    { label: 'Project Collab', path: '/collab', icon: Users },
  ];

  return (
    <div className="fixed inset-0 z-50 md:hidden flex select-none font-sans animate-in fade-in duration-200">
      {/* Dimmed backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-in Drawer Container */}
      <div className="relative w-4/5 max-w-xs h-full bg-[#0D0D14] border-r border-white/10 shadow-2xl flex flex-col justify-between p-5 z-10 animate-in slide-in-from-left duration-250">
        {/* Top Header */}
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <Link to="/home" onClick={onClose} className="flex items-center gap-2.5">
              <img
                src="/logo.svg"
                alt="AtriaFiles Logo"
                className="w-7 h-7 object-contain drop-shadow-[0_0_8px_rgba(229,32,47,0.4)]"
              />
              <span className="font-bold text-base text-white tracking-tight">AtriaFiles</span>
            </Link>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-lg text-[#8E8E9A] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Profile Summary */}
          {user && (
            <Link
              to="/me"
              onClick={onClose}
              className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-all"
            >
              <Avatar name={user.handle} size="md" />
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-white block truncate">@{user.handle}</span>
                <span className="text-[10px] text-[#30D158] flex items-center gap-1 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#30D158]" />
                  Active Operative
                </span>
              </div>
            </Link>
          )}

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.path || (item.path !== '/home' && pathname.startsWith(item.path));

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30 font-semibold'
                      : 'text-[#ECECF1] hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="pt-4 border-t border-white/10 space-y-2">
          <Link
            to="/privacy-center"
            onClick={onClose}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-[#30D158]" />
            <span>Privacy Center</span>
          </Link>

          <Link
            to="/settings"
            onClick={onClose}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#FF5A66] hover:bg-[#FF5A66]/10 transition-colors text-left cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
