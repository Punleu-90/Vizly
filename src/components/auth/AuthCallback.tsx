import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

interface AuthCallbackProps {
  onSuccess: () => void;
}

export default function AuthCallback({ onSuccess }: AuthCallbackProps) {
  useEffect(() => {
    // 1. Get the token from the URL (e.g., ?token=xyz)
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    if (token) {
      // 2. Save to localStorage so your authService can use it
      localStorage.setItem('token', token);
      
      // 3. Clear the URL so the token isn't sitting in the address bar
      window.history.replaceState({}, document.title, "/");
      
      // 4. Trigger the login success state in App.tsx
      onSuccess();
    }
  }, [onSuccess]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-gray-900">
      <Loader2 className="w-12 h-12 animate-spin text-blue-600 mb-4" />
      <p className="text-gray-600 dark:text-gray-400 font-medium">Finalizing your secure login...</p>
    </div>
  );
}