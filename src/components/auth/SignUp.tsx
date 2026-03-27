import { useState } from 'react';
import { User, Mail, Lock, Eye, EyeOff, Moon, Sun, Check, X, Zap, Loader2 } from 'lucide-react';
import vizlyLogo from '../../assets/logo.png';
import { authService } from '../../services/authService';

interface SignUpProps {
  onSignUp: () => void;
  onNavigateToLogin: () => void;
  darkMode: boolean;
  onToggleDarkMode: (value: boolean) => void;
}

export default function SignUp({ onSignUp, onNavigateToLogin, darkMode, onToggleDarkMode }: SignUpProps) {
  // Form State
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // UI States
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false); // New: Tracks if we should show "Check Email"
  const [backendError, setBackendError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ username?: string; email?: string; password?: string }>({});
  const [touched, setTouched] = useState<{ username?: boolean; email?: boolean; password?: boolean }>({});

  // Password validation logic
  const passwordRules = {
    minLength: password.length >= 8,
    hasUpperCase: /[A-Z]/.test(password),
    hasLowerCase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
  };

  const isPasswordValid = Object.values(passwordRules).every(rule => rule);

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const handleSocialLogin = (provider: 'google' | 'microsoft') => {
      // Dynamically grab the backend URL from your .env file
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      window.location.href = `${baseUrl}/api/auth/${provider}/login`;
    };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackendError(null);
    
    // 1. Client-side Validation
    const newErrors: { username?: string; email?: string; password?: string } = {};
    if (!username.trim()) newErrors.username = 'Username is required';
    if (!validateEmail(email)) newErrors.email = 'Valid email is required';
    if (!isPasswordValid) newErrors.password = 'Password does not meet requirements';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setTouched({ username: true, email: true, password: true });
      return;
    }

    // 2. API Call
    setIsSubmitting(true);
    try {
      const response = await authService.signUp({
        name: username,
        email: email,
        password: password
      });
      
      // 3. Handle Verification Flow
      // If the backend says the user is not verified yet, show the success message
      if (response.user && !response.user.is_verified) {
        setIsEmailSent(true);
      } else {
        // This would only happen if you turned off verification on the backend
        onSignUp(); 
      }
    } catch (err: any) {
      setBackendError(err.response?.data?.detail || "Registration failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-300 dark:bg-gray-900 relative overflow-hidden">
      
      {/* Background Blurs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 w-72 h-72 bg-blue-400/20 dark:bg-blue-600/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-purple-400/20 dark:bg-purple-600/10 rounded-full blur-3xl animate-pulse delay-700"></div>
      </div>

      {/* Dark Mode Toggle */}
      <button
        onClick={() => onToggleDarkMode(!darkMode)}
        className="fixed top-6 right-6 p-3 bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-full shadow-lg hover:scale-110 transition-all z-20"
      >
        {darkMode ? <Sun className="w-5 h-5 text-yellow-500" /> : <Moon className="w-5 h-5 text-gray-600" />}
      </button>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl rounded-3xl shadow-2xl p-8 border border-gray-200/50 dark:border-gray-700/50">
          
          <div className="text-center mb-8">
            <img src={vizlyLogo} alt="Vizly" className="w-16 h-16 mx-auto mb-4" />
            
            {/* Conditional Heading based on status */}
            {!isEmailSent ? (
              <>
                <h1 className="text-gray-900 dark:text-white mb-2 flex items-center justify-center gap-2 font-bold text-2xl">
                  Create Account
                </h1>
                <p className="text-gray-600 dark:text-gray-400 text-sm font-bold">Join Vizly for AI powered analytics</p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Mail className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <h1 className="text-gray-900 dark:text-white mb-2 font-bold text-2xl">Confirm Email</h1>
              </>
            )}
          </div>

          {/* --- VIEW 1: CHECK EMAIL MESSAGE --- */}
          {isEmailSent ? (
            <div className="text-center animate-slideDown">
              <p className="text-gray-600 dark:text-gray-400 mb-6 leading-relaxed">
                We've sent a magic link to <br />
                <span className="font-bold text-purple-600 dark:text-purple-400">{email}</span>.
                <br /><br />
                Please check your inbox (and spam folder) to verify your account.
              </p>
              
              <button 
                onClick={onNavigateToLogin}
                className="w-full py-3 bg-gray-100 dark:bg-gray-900/50 text-gray-700 dark:text-gray-300 rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
              >
                Back to Login
              </button>
              
              <button 
                onClick={() => setIsEmailSent(false)} 
                className="mt-4 text-xs text-gray-400 hover:text-purple-500 transition-colors"
              >
                Entered wrong email? Start over
              </button>
            </div>
          ) : (
            /* --- VIEW 2: SIGN UP FORM --- */
            <>
              {/* OAuth Buttons */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <button
                  onClick={() => handleSocialLogin('google')}
                  className="flex items-center justify-center gap-2 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-900/50 transition-all font-medium text-sm dark:text-white"
                >
                  <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
                  Google
                </button>
                <button
                  onClick={() => handleSocialLogin('microsoft')}
                  className="flex items-center justify-center gap-2 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-900/50 transition-all font-medium text-sm dark:text-white"
                >
                  <img src="https://upload.wikimedia.org/wikipedia/commons/4/44/Microsoft_logo.svg" className="w-5 h-5" alt="Microsoft" />
                  Microsoft
                </button>
              </div>

              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200 dark:border-gray-700"></div></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-white dark:bg-gray-800 px-2 text-gray-400">Or continue with email</span></div>
              </div>

              {backendError && (
                <div className="mb-6 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs text-center animate-shake">
                  {backendError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Name Input */}
                <div>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (touched.username) setErrors({...errors, username: undefined});
                      }}
                      onBlur={() => setTouched({...touched, username: true})}
                      className={`w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-gray-900/50 border ${errors.username && touched.username ? 'border-red-500 animate-shake' : 'border-gray-200 dark:border-gray-700'} rounded-xl focus:ring-2 focus:ring-purple-500 outline-none dark:text-white transition-all`}
                    />
                  </div>
                  {errors.username && touched.username && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.username}</p>}
                </div>

                {/* Email Input */}
                <div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (touched.email) setErrors({...errors, email: undefined});
                      }}
                      onBlur={() => setTouched({...touched, email: true})}
                      className={`w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-gray-900/50 border ${errors.email && touched.email ? 'border-red-500 animate-shake' : 'border-gray-200 dark:border-gray-700'} rounded-xl focus:ring-2 focus:ring-purple-500 outline-none dark:text-white transition-all`}
                    />
                  </div>
                  {errors.email && touched.email && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.email}</p>}
                </div>

                {/* Password Input */}
                <div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (touched.password) setErrors({...errors, password: undefined});
                      }}
                      onBlur={() => setTouched({...touched, password: true})}
                      className={`w-full pl-11 pr-12 py-3 bg-gray-50 dark:bg-gray-900/50 border ${errors.password && touched.password ? 'border-red-500 animate-shake' : 'border-gray-200 dark:border-gray-700'} rounded-xl focus:ring-2 focus:ring-purple-500 outline-none dark:text-white transition-all`}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>

                  {/* Strength Meter */}
                  {password && (
                    <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-900/80 rounded-xl space-y-2 border border-gray-200 dark:border-gray-800 animate-slideDown">
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                          <Requirement item="8+ Characters" met={passwordRules.minLength} />
                          <Requirement item="Uppercase" met={passwordRules.hasUpperCase} />
                          <Requirement item="Lowercase" met={passwordRules.hasLowerCase} />
                          <Requirement item="Number" met={passwordRules.hasNumber} />
                          <Requirement item="Special Char" met={passwordRules.hasSpecialChar} colSpan={2} />
                        </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-bold shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
                >
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Create Account"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400">
                Already have an account?{' '}
                <button onClick={onNavigateToLogin} className="text-blue-600 dark:text-blue-400 font-bold hover:underline">Log in</button>
              </p>
            </>
          )}
        </div>
      </div>
      
      <style>{`
        @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
        @keyframes slideDown { from { opacity: 0; transform: translateY(-5px); } to { opacity: 1; transform: translateY(0); } }
        .animate-shake { animation: shake 0.3s ease-in-out; }
        .animate-slideDown { animation: slideDown 0.2s ease-out; }
      `}</style>
    </div>
  );
}

function Requirement({ item, met, colSpan }: { item: string; met: boolean; colSpan?: number }) {
  return (
    <div className={`flex items-center gap-1.5 ${colSpan === 2 ? 'col-span-2' : ''}`}>
      {met ? <Check className="w-3 h-3 text-green-500" /> : <X className="w-3 h-3 text-gray-400" />}
      <span className={`text-[10px] font-medium transition-colors ${met ? 'text-green-600 dark:text-green-400' : 'text-gray-500'}`}>{item}</span>
    </div>
  );
}