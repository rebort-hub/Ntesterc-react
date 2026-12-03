import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { registerAuthNavigate } from '@/lib/auth-redirect';

export default function AuthNavigateBridge() {
  const navigate = useNavigate();

  useEffect(() => {
    registerAuthNavigate((to, options) => navigate(to, options));
  }, [navigate]);

  return null;
}
