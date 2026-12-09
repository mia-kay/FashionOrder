import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import MobileNav from './MobileNav';

/**
 * AtelierLayout
 * The Modern Atelier Application Shell
 * Centers content using 80–85% of available viewport width on desktop
 * with comfortable outer margins and no intrusive footer.
 */
export default function AtelierLayout() {
  return (
    <div className="min-h-screen bg-atelier-ivory text-atelier-espresso flex flex-col antialiased selection:bg-atelier-burgundy/10 selection:text-atelier-burgundy">
      {/* Editorial Masthead with Floating Glass Navigation Ribbon */}
      <Header />

      {/* Main Atelier Workspace - 80–85% viewport width on desktop */}
      <main className="flex-1 w-full max-w-[92%] sm:max-w-[90%] lg:max-w-[85%] 2xl:max-w-[1680px] mx-auto py-8 sm:py-10 pb-28 md:pb-12">
        <Outlet />
      </main>

      {/* Mobile Floating Glass Bottom Dock */}
      <MobileNav />
    </div>
  );
}
