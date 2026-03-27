import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Moon, Sun, Sparkles, Loader2, Zap } from 'lucide-react';
import vizlyLogo from '../../assets/logo.png';
import { authService } from '../../services/authService';

interface LoginProps {
  onLogin?: () => void;
  onNavigateToSignUp: () => void;
  onNavigateToForgot: () => void;
  darkMode: boolean;
  onToggleDarkMode: (value: boolean) => void;
}

export default function Login({ 
  onLogin, 
  onNavigateToSignUp, 
  onNavigateToForgot, 
  darkMode, 
  onToggleDarkMode 
}: LoginProps) {
  const navigate = useNavigate();
  
  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // UI State
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Error States
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState('');

  const handleSocialLogin = (provider: 'google' | 'microsoft') => {
      // Dynamically grab the backend URL from your .env file
      const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      window.location.href = `${baseUrl}/api/auth/${provider}/login`;
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    setErrors({});
    
    // Client-side validation
    const newErrors: { email?: string; password?: string } = {};
    if (!email.trim()) newErrors.email = 'Email is required';
    if (!password.trim()) newErrors.password = 'Password is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    
    setLoading(true);
    try {
      await authService.login({ email, password });
      if (onLogin) onLogin();
      navigate('/dashboard'); 
    } catch (err: any) {
      const message = err.response?.data?.detail || "Invalid credentials. Please try again.";
      setServerError(message);
    } finally {
      setLoading(false);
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
            <h1 className="text-gray-900 dark:text-white mb-2 text-2xl font-bold flex items-center justify-center gap-2">
              Welcome Back
            </h1>
            <p className="text-gray-600 dark:text-gray-400 text-sm font-bold">Log in to your Vizly account</p>
          </div>

          {/* Social Login Buttons */}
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
            <div className="relative flex justify-center text-xs uppercase"><span className="px-2 text-gray-600 font-bold dark:text-gray-200">Or email login</span></div>
          </div>

          {serverError && (
            <div className="mb-6 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs text-center animate-shake">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <div className="relative group">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className={`w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-gray-900/50 border ${errors.email ? 'border-red-500 animate-shake' : 'border-gray-200 dark:border-gray-700'} rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all`}
                />
              </div>
              {errors.email && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.email}</p>}
            </div>

            {/* Password */}
            <div>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className={`w-full pl-11 pr-12 py-3 bg-gray-50 dark:bg-gray-900/50 border ${errors.password ? 'border-red-500 animate-shake' : 'border-gray-200 dark:border-gray-700'} rounded-xl focus:ring-2 focus:ring-blue-500 outline-none dark:text-white transition-all`}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              
              <div className="flex justify-end mt-2">
                <button 
                  type="button"
                  onClick={onNavigateToForgot}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline transition-all"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-blue-500 hover:scale-[1.02] active:scale-[0.98] text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <>LogIn </>
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-gray-600 dark:text-gray-400">
            Don't have an account?{' '}
            <button onClick={onNavigateToSignUp} className="text-blue-600 dark:text-blue-400 font-bold hover:underline transition-all">
              Sign up
            </button>
          </p>
        </div>
      </div>

      <style>{`
        @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
        .animate-shake { animation: shake 0.3s ease-in-out; }
      `}</style>
    </div>
  );
}