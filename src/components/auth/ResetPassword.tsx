import { useState, useMemo } from 'react';
import { Lock, Eye, EyeOff, Loader2, CheckCircle2, ShieldCheck, Check, X } from 'lucide-react';
import { authService } from '../../services/authService';
import vizlyLogo from '../../assets/logo.png';

interface ResetPasswordProps {
  onComplete: () => void;
  darkMode: boolean;
}

export default function ResetPassword({ onComplete, darkMode }: ResetPasswordProps) {
  // 1. URL Token Logic
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  // 2. State
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 3. Password Validation Rules
  const passwordRules = useMemo(() => ({
    minLength: password.length >= 8,
    hasUpperCase: /[A-Z]/.test(password),
    hasLowerCase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  }), [password]);

  const rulesMetCount = Object.values(passwordRules).filter(Boolean).length;
  const isPasswordValid = Object.values(passwordRules).every(Boolean);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  // 4. API Handler
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return setError("Missing or invalid reset token.");
    if (!isPasswordValid) return setError("Please meet all password requirements.");
    if (!passwordsMatch) return setError("Passwords do not match.");

    setIsLoading(true);
    setError(null);

    try {
      await authService.resetPassword(token, password);
      setIsSuccess(true);
      setTimeout(onComplete, 3000);
    } catch (err: any) {
      setError(err.response?.data?.detail || "This link has expired. Please request a new one.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-pink-50 dark:from-gray-900 dark:to-gray-800 transition-colors">
      <div className="w-full max-w-md bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl p-8 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700">
        
        <div className="text-center mb-8">
          <img src={vizlyLogo} alt="Vizly" className="w-16 h-16 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Secure Reset</h1>
          <p className="text-sm text-gray-500 mt-1">Create a strong new password</p>
        </div>

        {isSuccess ? (
          <div className="text-center space-y-4 animate-in fade-in zoom-in duration-500">
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-12 h-12 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">All Set!</h2>
            <p className="text-gray-600 dark:text-gray-400">Your password has been updated. Redirecting to login...</p>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-5">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-600 dark:text-red-400 text-xs text-center animate-shake">
                {error}
              </div>
            )}
            
            {/* New Password Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 ml-1">NEW PASSWORD</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type={showPass ? "text" : "password"}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-12 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-purple-500 transition-colors">
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              {/* Strength Meter Bar */}
              <div className="flex gap-1 h-1.5 mt-2 px-1">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <div 
                    key={idx} 
                    className={`h-full flex-1 rounded-full transition-all duration-500 ${
                      idx <= rulesMetCount 
                        ? (rulesMetCount <= 2 ? 'bg-red-500' : rulesMetCount <= 4 ? 'bg-yellow-500' : 'bg-green-500')
                        : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  />
                ))}
              </div>

              {/* Rules Checklist */}
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 mt-3 px-1">
                <RuleItem label="8+ Characters" met={passwordRules.minLength} />
                <RuleItem label="Uppercase" met={passwordRules.hasUpperCase} />
                <RuleItem label="Lowercase" met={passwordRules.hasLowerCase} />
                <RuleItem label="Number" met={passwordRules.hasNumber} />
                <RuleItem label="Special Character" met={passwordRules.hasSpecialChar} />
              </div>
            </div>

            {/* Confirm Password Input */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 ml-1">CONFIRM PASSWORD</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="password"
                  placeholder="••••••••"
                  className={`w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-gray-900 border rounded-xl dark:text-white outline-none focus:ring-2 transition-all ${
                    passwordsMatch ? 'border-green-500/50 focus:ring-green-500' : 'border-gray-200 dark:border-gray-700 focus:ring-purple-500'
                  }`}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                {passwordsMatch && <Check className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 w-5 h-5" />}
              </div>
            </div>

            <button 
              disabled={isLoading || !isPasswordValid || !passwordsMatch} 
              className="w-full py-4 bg-purple-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded-2xl font-bold shadow-lg shadow-purple-500/20 hover:bg-purple-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-4"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><ShieldCheck className="w-5 h-5"/> Update Password</>}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

// Sub-component for individual rules
function RuleItem({ label, met }: { label: string; met: boolean }) {
  return (
    <div className={`flex items-center gap-2 text-[10px] uppercase tracking-wider font-bold transition-colors ${met ? 'text-green-500' : 'text-gray-400 dark:text-gray-600'}`}>
      {met ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
      {label}
    </div>
  );
}