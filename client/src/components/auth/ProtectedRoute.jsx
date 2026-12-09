import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Scissors } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-atelier-ivory flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-atelier-burgundy/10 text-atelier-burgundy border border-atelier-burgundy/20 mx-auto flex items-center justify-center animate-pulse">
            <Scissors className="w-5 h-5" />
          </div>
          <p className="font-serif text-xl text-atelier-espresso">
            Opening your atelier workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
