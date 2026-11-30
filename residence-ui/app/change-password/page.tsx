// app/change-password/page.tsx
'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getAccessToken } from '@/lib/auth-client';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

function evaluatePasswordStrength(password: string) {
  if (!password) {
    return {
      label: '',
      widthPercent: 0,
      barClass: 'bg-transparent',
      textClass: 'text-gray-600',
    };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2 || password.length < 8) {
    return {
      label: 'Simple',
      widthPercent: 33,
      barClass: 'bg-red-600',
      textClass: 'text-red-700',
    };
  }

  if (score <= 3) {
    return {
      label: 'Moyen',
      widthPercent: 66,
      barClass: 'bg-amber-500',
      textClass: 'text-amber-700',
    };
  }

  return {
    label: 'Compliqué',
    widthPercent: 100,
    barClass: 'bg-emerald-600',
    textClass: 'text-emerald-700',
  };
}

export default function ChangePasswordPage() {
  const router = useRouter();
  const { markPasswordChanged } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordStrength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setIsSubmitting(true);

    try {
      const token = getAccessToken();

      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const msg = Array.isArray(errData.message)
          ? errData.message.join(', ')
          : errData.message;
        throw new Error(msg || 'Impossible de mettre à jour le mot de passe.');
      }

      markPasswordChanged();
      router.push('/dashboard');
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Une erreur réseau est survenue.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border border-gray-200">
        <h1 className="text-2xl font-black text-gray-900 mb-2 text-center">
          Première Connexion
        </h1>
        <p className="text-sm font-semibold text-gray-600 mb-6 text-center">
          Veuillez modifier votre mot de passe temporaire pour sécuriser votre compte avant d&apos;accéder au système.
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-900 text-xs font-bold rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-900 uppercase mb-1">
              Nouveau mot de passe
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-bold text-gray-900 bg-white placeholder-gray-400 pr-20 focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 px-2 py-1 text-xs font-bold text-blue-700 hover:text-blue-900 bg-gray-100 hover:bg-gray-200 rounded border border-gray-300 cursor-pointer"
              >
                {showPassword ? 'Masquer' : 'Afficher'}
              </button>
            </div>

            <p className="text-[11px] font-semibold text-gray-500 mt-1">
              Minimum 8 caractères requis.
            </p>

            {newPassword.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden border border-gray-300">
                  <div
                    className={`h-full transition-all duration-300 ${passwordStrength.barClass}`}
                    style={{ width: `${passwordStrength.widthPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className={passwordStrength.textClass}>
                    Niveau : {passwordStrength.label}
                  </span>
                  <span className="text-gray-600">
                    {newPassword.length} caractère(s)
                  </span>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-900 uppercase mb-1">
              Confirmer le mot de passe
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-bold text-gray-900 bg-white placeholder-gray-400 focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm mt-2"
          >
            {isSubmitting ? 'Validation...' : 'Valider mon nouveau mot de passe'}
          </button>
        </form>
      </div>
    </div>
  );
}