import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Moon, Sun, ArrowLeft, Check, Loader2, Zap } from 'lucide-react';
import vizlyLogo from '../../assets/logo.png';
import { authService } from '../../services/authService';

interface ForgotPasswordProps {
  onNavigateToLogin: () => void;
  darkMode: boolean;
  onToggleDarkMode: (value: boolean) => void;
}

export default function ForgotPassword({ onNavigateToLogin, darkMode, onToggleDarkMode }: ForgotPasswordProps) {
  const [email, setEmail] = useState('');
  const [isSent, setIsSent] = useState(false); // Toggle between Form and Success msg
  const [isLoading, setIsLoading] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackendError(null);
    
    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      setBackendError("Please enter a valid email address");
      return;
    }

    setIsLoading(true);
    try {
      // Calls the backend to generate JWT and send Resend email
      await authService.requestPasswordReset(email); 
      setIsSent(true);
    } catch (err: any) {
      // Skeptical note: We usually show success even if email isn't found 
      // to prevent account enumeration, but for dev, we can show the error.
      setBackendError(err.response?.data?.detail || "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 relative overflow-hidden">
      {/* Dark Mode Toggle */}
      <button onClick={() => onToggleDarkMode(!darkMode)} className="fixed top-6 right-6 p-3 bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-full shadow-lg z-10 hover:scale-110 transition-all">
        {darkMode ? <Sun className="w-5 h-5 text-yellow-500" /> : <Moon className="w-5 h-5 text-gray-600" />}
      </button>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-2xl p-8 border border-gray-200/50 dark:border-gray-700/50">
          
          <div className="text-center mb-8">
            <img src={vizlyLogo} alt="Vizly" className="w-16 h-16 mx-auto mb-4" />
            <h1 className="text-gray-900 dark:text-white mb-2 font-bold text-2xl">
              {isSent ? "Check Your Email" : "Reset Password"}
            </h1>
          </div>

          {!isSent ? (
            <form onSubmit={handleSubmit} className="space-y-5 animate-fadeIn">
              <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
                Enter your email and we'll send you a secure link to reset your password.
              </p>
              
              {backendError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs text-center">
                  {backendError}
                </div>
              )}

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  placeholder="Email Address"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none dark:text-white"
                />
              </div>

              <button disabled={isLoading} className="w-full py-3.5 bg-purple-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-purple-700 transition-all">
                {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : "Send Reset Link"}
              </button>
            </form>
          ) : (
            <div className="text-center animate-fadeIn space-y-6">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <p className="text-gray-600 dark:text-gray-400">
                If an account exists for <span className="font-bold text-purple-600">{email}</span>, you will receive a password reset link shortly.
              </p>
              <button 
                onClick={onNavigateToLogin}
                className="w-full py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-white rounded-xl font-bold"
              >
                Return to Login
              </button>
            </div>
          )}

          <div className="mt-6 text-center">
            <button onClick={onNavigateToLogin} className="text-sm text-gray-500 hover:text-purple-600 flex items-center justify-center gap-2 mx-auto">
              <ArrowLeft className="w-4 h-4" /> Back to Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}