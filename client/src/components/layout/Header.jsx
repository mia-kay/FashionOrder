import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Scissors, LayoutDashboard, Users, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Customers', path: '/customers', icon: Users },
  { name: 'Orders', path: '/orders', icon: Scissors },
];

/**
 * Editorial Atelier Masthead & Floating Glass Navigation Ribbon
 * Features a genuinely transparent resting container, individual warm-linen frosted glass hover,
 * and a distinct oxblood glass active state with antique gold indicator.
 */
export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date());

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 bg-atelier-ivory/80 backdrop-blur-md border-b border-atelier-taupe/30 px-4 sm:px-6 lg:px-8 py-3.5 transition-all duration-300">
      <div className="w-full max-w-[92%] sm:max-w-[90%] lg:max-w-[85%] 2xl:max-w-[1680px] mx-auto flex items-center justify-between gap-4">
        
        {/* Left: Brand Identity & Atelier Monogram */}
        <NavLink 
          to="/" 
          className="flex items-center space-x-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 rounded-xl"
        >
          <div className="w-9 h-9 rounded-full bg-atelier-burgundy/10 flex items-center justify-center text-atelier-burgundy border border-atelier-burgundy/20 group-hover:bg-atelier-burgundy group-hover:text-atelier-ivory transition-all duration-300 shadow-sm">
            <Scissors className="w-4 h-4 transition-transform group-hover:rotate-12 duration-300" />
          </div>
          <div>
            <span className="font-serif text-2xl font-medium tracking-tight text-atelier-espresso block leading-none">
              FashionOrder
            </span>
            <span className="text-[10px] tracking-widest uppercase text-atelier-espresso-light font-sans font-medium block mt-1">
              Atelier Workspace
            </span>
          </div>
        </NavLink>

        {/* Center: Desktop Floating Glass Navigation Ribbon (Genuinely transparent container, individual item hover) */}
        <nav 
          aria-label="Atelier Navigation"
          className="nav-glass-container rounded-full p-1.5 hidden md:flex items-center gap-1.5"
        >
          {NAV_ITEMS.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `nav-glass-item relative px-4 py-2 rounded-full text-xs sm:text-sm tracking-wide flex items-center gap-2 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 focus-visible:ring-offset-2 focus-visible:ring-offset-atelier-ivory ${
                  isActive ? 'nav-glass-item-active' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="w-4 h-4 shrink-0 transition-colors" />
                  <span>{name}</span>
                  {isActive && (
                    <span 
                      aria-hidden="true" 
                      className="w-1.5 h-1.5 rounded-full bg-atelier-gold shadow-[0_0_4px_rgba(197,160,89,0.5)]"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Right: Atelier Date & Authenticated Session Controls */}
        <div className="flex items-center gap-2.5">
          <span className="hidden lg:inline-flex text-xs font-medium text-atelier-espresso-muted tracking-wide px-3.5 py-1.5 rounded-full bg-atelier-cream/80 border border-atelier-taupe/30">
            {todayFormatted}
          </span>

          {user && (
            <div className="flex items-center gap-2">
              <span
                className="hidden sm:inline-block text-xs font-medium text-atelier-espresso max-w-[130px] truncate px-2.5 py-1 rounded-full bg-atelier-sand/60 border border-atelier-taupe/30"
                title={user.email}
              >
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-atelier-espresso-muted hover:text-atelier-burgundy px-3 py-1.5 rounded-full bg-atelier-cream/80 hover:bg-atelier-sand/80 border border-atelier-taupe/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-atelier-burgundy/40 min-h-[34px]"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
