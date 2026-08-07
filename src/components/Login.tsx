import React, { useState } from 'react';
import { 
  auth, 
  googleProvider, 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  updateProfile 
} from '../lib/firebase';
import { AlertCircle, Eye, EyeOff, FolderClosed, Mail, Lock, User as UserIcon, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import Logo from './Logo';

export default function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 3D Tilt coordinates state
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    // Constrain maximum tilt to a subtle 8 degrees
    const rotX = -((y - centerY) / centerY) * 8;
    const rotY = ((x - centerX) / centerX) * 8;

    setRotateX(rotX);
    setRotateY(rotY);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to sign in with Google');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    if (isSignUp && !displayName) {
      setError('Please provide a display name');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, { displayName });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Invalid email or password');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('This email address is already registered.');
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      className="w-full max-w-[1100px] grid md:grid-cols-2 gap-0 overflow-hidden rounded-3xl bg-surface dark:bg-surface-container border border-outline-variant/60 shadow-2xl relative z-10"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{
        rotateX: rotateX,
        rotateY: rotateY,
        transformPerspective: 1200
      }}
      transition={{ type: "spring", stiffness: 120, damping: 25 }}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {/* Left Side: Visual Content */}
      <div 
        className="hidden md:flex flex-col justify-between p-12 bg-gradient-to-br from-indigo-900 via-indigo-800 to-indigo-950 relative overflow-hidden text-white"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="z-10" style={{ transform: 'translateZ(35px)', transformStyle: 'preserve-3d' }}>
          <div className="flex items-center gap-3 mb-12" style={{ transform: 'translateZ(15px)' }}>
            <Logo size="lg" className="shadow-lg shadow-indigo-950/50" />
            <span className="text-white font-extrabold text-2xl tracking-tight">Prioris AI</span>
          </div>
          <h1 className="text-white text-4xl lg:text-5xl font-black mb-6 leading-tight font-sans tracking-tight" style={{ transform: 'translateZ(25px)' }}>
            Document intelligence, beautifully highlighted.
          </h1>
          <p className="text-indigo-100 text-lg max-w-[400px] font-sans" style={{ transform: 'translateZ(15px)' }}>
            Instantly segment text streams and color-code sentence importance to capture key arguments and structural themes automatically.
          </p>
        </div>

        <div className="z-10 mt-auto bg-white/10 border border-white/20 rounded-2xl p-6 backdrop-blur-sm" style={{ transform: 'translateZ(50px)' }}>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white/30">
              <img 
                className="w-full h-full object-cover" 
                alt="Sarah Chen" 
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCRpSPZvt3YepIqLrTFXAU97SwLSxYHRebaFAaMd0V7HAtKcv1JRHgyeO8_oVBQaQqA4K9HWj86sxqVkkw8BWuRQkBs4WRranxn-aWqGkgvzh62_YzbRrAeujsJKNKZvswAZLk0Kcn5voKylGPhTqxsSYDTEp8-7kWwIsDwlpafC8FIAuc5NBddyW9IlXiEyjDjoINaC26HsF9LpCqyKGwkqtVNcWoFyCd6uCt31XFmMCI2hENcLrc"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <p className="text-white font-bold text-sm">Sarah Chen</p>
              <p className="text-white/70 text-xs font-medium">Security & Compliance Lead</p>
            </div>
          </div>
          <p className="text-white/90 italic text-sm leading-relaxed">
            &ldquo;Prioris AI is an absolute game-changer. The sentence-level importance weights make reading complex reports incredibly efficient.&rdquo;
          </p>
        </div>

        {/* Decorative background element */}
        <div className="absolute top-0 right-0 opacity-10 pointer-events-none" style={{ transform: 'translateZ(-15px) translateX(20%) translateY(-20%)' }}>
          <Logo size="custom" className="w-[380px] h-[380px]" />
        </div>
      </div>

      {/* Right Side: Form Content */}
      <div 
        className="p-8 md:p-12 lg:p-16 flex flex-col justify-center bg-surface dark:bg-surface-container"
        style={{ transform: 'translateZ(20px)', transformStyle: 'preserve-3d' }}
      >
        <div className="md:hidden flex items-center gap-2.5 mb-8">
          <Logo size="md" />
          <span className="font-extrabold text-xl tracking-tight text-on-surface">Prioris AI</span>
        </div>

        <div className="mb-10">
          <h2 className="text-on-surface font-bold text-3xl mb-2">
            {isSignUp ? 'Create an Account' : 'Welcome Back'}
          </h2>
          <p className="text-on-surface-variant text-sm">
            {isSignUp 
              ? 'Get started by creating your secure account.' 
              : 'Enter your credentials to access your secure vault.'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form className="space-y-6" onSubmit={handleSubmit}>
          {/* Google Button */}
          <button 
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white border border-outline-variant min-h-[44px] py-3 px-4 rounded-xl hover:bg-surface-container-low transition-all duration-200 active:scale-[0.98] group disabled:opacity-50 cursor-pointer" 
            type="button"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path>
            </svg>
            <span className="text-on-surface font-bold text-sm group-hover:text-primary transition-colors">
              Continue with Google
            </span>
          </button>

          <div className="relative flex items-center justify-center py-2">
            <div className="flex-grow border-t border-outline-variant/50"></div>
            <span className="mx-4 text-on-surface-variant text-xs bg-transparent">
              or continue with email
            </span>
            <div className="flex-grow border-t border-outline-variant/50"></div>
          </div>

          <div className="space-y-4">
            {isSignUp && (
              <div className="relative">
                <label className="block text-sm font-bold text-on-surface mb-2" htmlFor="name">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline-variant" />
                  <input 
                    className="w-full pl-12 pr-4 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-on-surface focus:outline-none focus:border-primary transition-all placeholder:text-outline-variant text-sm" 
                    id="name" 
                    placeholder="Sarah Chen" 
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>
            )}

            <div className="relative">
              <label className="block text-sm font-bold text-on-surface mb-2" htmlFor="email">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline-variant" />
                <input 
                  className="w-full pl-12 pr-4 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-on-surface focus:outline-none focus:border-primary transition-all placeholder:text-outline-variant text-sm" 
                  id="email" 
                  placeholder="name@company.com" 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="relative">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-bold text-on-surface" htmlFor="password">
                  Password
                </label>
                {!isSignUp && (
                  <button 
                    type="button"
                    onClick={() => {
                      if (!email) {
                        setError('Please enter your email address to reset your password');
                      } else {
                        // Note: Quick feedback or password reset flow can be triggered here
                        setError('A password reset link has been simulated to ' + email);
                      }
                    }}
                    className="text-primary text-xs hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline-variant" />
                <input 
                  className="w-full pl-12 pr-12 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-on-surface focus:outline-none focus:border-primary transition-all placeholder:text-outline-variant text-sm" 
                  id="password" 
                  placeholder="••••••••" 
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button 
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-outline-variant hover:text-on-surface-variant transition-colors" 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>

          <button 
            disabled={loading}
            className="w-full auth-gradient text-white min-h-[44px] py-3.5 rounded-xl font-bold text-sm shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all duration-300 transform active:scale-[0.98] flex items-center justify-center disabled:opacity-50 cursor-pointer" 
            type="submit"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              isSignUp ? 'Create Account' : 'Sign In'
            )}
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-outline-variant/30 text-center">
          <p className="text-on-surface-variant text-sm">
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}
            <button 
              onClick={() => {
                setError(null);
                setIsSignUp(!isSignUp);
              }}
              className="text-primary font-bold hover:underline ml-1"
            >
              {isSignUp ? 'Sign In' : 'Create an account'}
            </button>
          </p>
        </div>

        {/* Secondary Footer Links */}
        <div className="mt-8 pt-4 flex justify-center gap-6 text-xs font-semibold text-outline">
          <a className="hover:text-on-surface-variant transition-colors" href="#">Privacy Policy</a>
          <a className="hover:text-on-surface-variant transition-colors" href="#">Terms of Service</a>
          <a className="hover:text-on-surface-variant transition-colors" href="#">Security</a>
        </div>
      </div>
    </motion.div>
  );
}
