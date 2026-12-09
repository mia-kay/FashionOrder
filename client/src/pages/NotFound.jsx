import React from 'react';
import { NavLink } from 'react-router-dom';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import { Scissors, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="py-16 flex items-center justify-center">
      <Card className="max-w-md w-full text-center py-12 px-8">
        <div className="w-12 h-12 rounded-2xl bg-atelier-sand flex items-center justify-center text-atelier-burgundy mx-auto mb-4 border border-atelier-taupe/30">
          <Scissors className="w-5 h-5" />
        </div>
        <div className="text-xs uppercase tracking-widest text-atelier-burgundy font-semibold mb-2">
          Page Not Found
        </div>
        <h2 className="font-serif text-3xl font-medium text-atelier-espresso mb-3">
          404 — Studio Room Not Found
        </h2>
        <p className="text-xs text-atelier-espresso-muted font-light leading-relaxed mb-6">
          The atelier page or order link you requested does not exist or has moved.
        </p>
        <NavLink to="/">
          <Button icon={Home}>Return to Dashboard</Button>
        </NavLink>
      </Card>
    </div>
  );
}

