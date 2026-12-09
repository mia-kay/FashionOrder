import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Scissors, Plus } from 'lucide-react';

const ITEMS = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Clients', path: '/customers', icon: Users },
  { name: 'Orders', path: '/orders', icon: Scissors },
];

/**
 * Mobile Floating Glass Bottom Dock
 * Provides thumb-friendly, frosted-glass navigation with individual item states.
 */
export default function MobileNav() {
  return (
    <nav
      aria-label="Mobile Atelier Dock"
      className="nav-glass-mobile-dock md:hidden fixed bottom-4 inset-x-4 max-w-sm mx-auto z-40 rounded-full p-1.5 flex items-center justify-between"
    >
      {ITEMS.map(({ name, path, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          className={({ isActive }) =>
            `nav-glass-item flex-1 flex flex-col items-center justify-center py-2 px-2 rounded-full text-[11px] font-medium transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 ${
              isActive ? 'nav-glass-item-active' : ''
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div className="relative">
                <Icon className="w-4 h-4 shrink-0" />
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1 w-1.5 h-1.5 rounded-full bg-atelier-gold shadow-[0_0_4px_rgba(197,160,89,0.5)]"
                  />
                )}
              </div>
              <span className="mt-0.5">{name}</span>
            </>
          )}
        </NavLink>
      ))}

      {/* Quick Action Button in Mobile Dock */}
      <NavLink
        to="/orders/new"
        className="flex-1 flex flex-col items-center justify-center py-2 px-2 rounded-full bg-atelier-burgundy text-atelier-ivory text-[11px] font-medium hover:bg-atelier-burgundy-dark transition-all duration-200 shadow-sm ml-1 active:scale-[0.97]"
        aria-label="New Garment Order"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span className="mt-0.5 font-semibold">New</span>
      </NavLink>
    </nav>
  );
}
