import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, ArrowRight } from 'lucide-react';
import { authService } from '../../services/authService';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const navigate = useNavigate();
  const token = searchParams.get('token');

  useEffect(() => {
    const triggerVerify = async () => {
      if (!token) {
        setStatus('error');
        return;
      }
      try {
        await authService.verifyEmail(token);
        setStatus('success');
      } catch (err) {
        setStatus('error');
      }
    };
    
    triggerVerify();
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4 transition-colors">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-3xl p-10 text-center shadow-2xl relative overflow-hidden">
        
        {/* Subtle background glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl"></div>

        {status === 'loading' && (
          <div className="space-y-6">
            <Loader2 className="w-14 h-14 text-purple-600 animate-spin mx-auto" />
            <div>
              <h2 className="text-2xl font-bold dark:text-white">Verifying Account</h2>
              <p className="text-gray-500 dark:text-gray-400 mt-2">Checking your secure token...</p>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-6 animate-in fade-in zoom-in duration-500">
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-12 h-12 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-3xl font-bold dark:text-white">Email Verified!</h2>
              <p className="text-gray-500 dark:text-gray-400 mt-2">
                Your account is now fully active. You can close this window or log in.
              </p>
            </div>
            <button 
              onClick={() => navigate('/login?verified=true')}
              className="w-full py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-2xl font-bold shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              Go to Login <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto">
              <XCircle className="w-12 h-12 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold dark:text-white">Invalid Link</h2>
              <p className="text-gray-500 dark:text-gray-400 mt-2">
                This link has expired or has already been used to verify an account.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => navigate('/login')}
                className="w-full py-3 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-gray-600 transition-all"
              >
                Back to Login
              </button>
              <button 
                onClick={() => navigate('/signup')}
                className="text-sm text-purple-600 dark:text-purple-400 hover:underline"
              >
                Need a new verification link?
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}