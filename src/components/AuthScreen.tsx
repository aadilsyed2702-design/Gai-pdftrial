import React, { useState } from "react";
import { firebaseService } from "../services/firebaseService";
import { UserProfile } from "../types";
import { KeyRound, Mail, User, ShieldAlert, Sparkles, Check, ArrowRight } from "lucide-react";

interface AuthScreenProps {
  onAuthSuccess: (user: any, profile: UserProfile) => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const handleFirebaseError = (err: any) => {
    let msg = err.message || String(err);
    if (msg.includes("auth/invalid-credential")) {
      msg = "Invalid email or password combination.";
    } else if (msg.includes("auth/email-already-in-use")) {
      msg = "This email is already registered inside DocForge.";
    } else if (msg.includes("auth/weak-password")) {
      msg = "Password should be at least 6 characters.";
    }
    setErrorMsg(msg);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setLoading(true);

    if (!email || !password) {
      setErrorMsg("Please fill in all standard credentials.");
      setLoading(false);
      return;
    }

    try {
      if (isLogin) {
        // Authenticate
        const user = await firebaseService.loginWithEmail(email, password);
        // Load profile
        let profile = await firebaseService.getUserProfile(user.uid);
        if (!profile) {
          profile = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || email.split("@")[0],
            photoURL: null,
            plan: "free",
            storageQuota: 50 * 1024 * 1024, // 50MB
            storageUsed: 0,
          };
          await firebaseService.saveUserProfile(profile);
        }
        onAuthSuccess(user, profile);
      } else {
        // Sign up
        if (!name) {
          setErrorMsg("Please provide your name.");
          setLoading(false);
          return;
        }
        const user = await firebaseService.registerWithEmail(email, password, name);
        const newProfile: UserProfile = {
          uid: user.uid,
          email: user.email,
          displayName: name,
          photoURL: null,
          plan: "free",
          storageQuota: 50 * 1024 * 1024, // 50MB
          storageUsed: 0,
        };
        await firebaseService.saveUserProfile(newProfile);
        onAuthSuccess(user, newProfile);
      }
    } catch (err: any) {
      handleFirebaseError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg("");
    setLoading(true);
    try {
      const user = await firebaseService.loginWithGoogle();
      let profile = await firebaseService.getUserProfile(user.uid);
      if (!profile) {
        profile = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          plan: "free",
          storageQuota: 100 * 1024 * 1024, // Promo 100MB for Google registration!
          storageUsed: 0,
        };
        await firebaseService.saveUserProfile(profile);
      }
      onAuthSuccess(user, profile);
    } catch (err: any) {
      handleFirebaseError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    if (!email) {
      setErrorMsg("Please enter email address.");
      return;
    }
    setLoading(true);
    try {
      await firebaseService.resetPassword(email);
      setInfoMsg("Reset instructions dispatched, check your inbox.");
      setShowForgot(false);
    } catch (err: any) {
      handleFirebaseError(err);
    } finally {
      setLoading(false);
    }
  };

  // Safe client-only demo bypass, fully compliant with fallback behavior
  const handleDemoBypass = (planTier: 'free' | 'premium') => {
    const mockUser = {
      uid: "docforge_guest_uid",
      email: "guest@docforge.io",
      displayName: "Guest Specialist",
      photoURL: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&q=80",
    };
    const mockProfile: UserProfile = {
      uid: mockUser.uid,
      email: mockUser.email,
      displayName: mockUser.displayName,
      photoURL: mockUser.photoURL,
      plan: planTier,
      storageQuota: planTier === "premium" ? 2 * 1024 * 1024 * 1024 : 50 * 1024 * 1024,
      storageUsed: 12 * 1024 * 1024, // 12MB mock files used
    };
    onAuthSuccess(mockUser, mockProfile);
  };

  const isFirebaseActive = firebaseService.isFirebaseActive();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12 selection:bg-blue-600 selection:text-white">
      {/* Platform Title */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100/80 rounded-full text-blue-600 text-xs font-semibold mb-3 tracking-wide uppercase">
          <Sparkles className="w-3.5 h-3.5 animate-pulse text-blue-500" /> Platform Launcher
        </div>
        <h1 className="text-4xl font-extrabold text-slate-950 tracking-tight sm:text-5xl">
          Doc<span className="text-blue-600 bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">Forge</span>
        </h1>
        <p className="mt-2 text-slate-500 max-w-sm text-sm">
          The all-in-one document processing suite with Gemini AI, local compressors, and secure workspaces.
        </p>
      </div>

      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
        {/* Firebase Config warning badge */}
        {!isFirebaseActive && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800">
              <span className="font-semibold block text-amber-900 mb-0.5">Firebase terms update required</span>
              DocForge is running in safe mode. You can fully test all AI and document capabilities immediately by tapping a trial option below!
            </div>
          </div>
        )}

        {showForgot ? (
          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Forgot Password?</h2>
            <p className="text-xs text-slate-500 mb-4">Enter your registered email address to receive password update instructions.</p>
            <form onSubmit={handleForgotTrigger} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@company.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              {errorMsg && <div className="text-xs text-red-600 font-medium">{errorMsg}</div>}
              {infoMsg && <div className="text-xs text-emerald-600 font-medium">{infoMsg}</div>}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 font-semibold py-2.5 rounded-xl text-white text-sm transition-all focus:ring-2 focus:ring-blue-400 cursor-pointer flex justify-center items-center gap-2"
              >
                {loading ? "Sending..." : "Dispatch Password Reset"}
              </button>

              <button
                type="button"
                onClick={() => setShowForgot(false)}
                className="w-full text-center text-xs text-slate-500 hover:text-blue-600 transition-colors pt-2 block font-medium"
              >
                Back to Login
              </button>
            </form>
          </div>
        ) : (
          <div>
            {/* Header Tabs */}
            {isFirebaseActive && (
              <div className="flex bg-slate-100 p-1 rounded-xl mb-6 border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setIsLogin(true)}
                  className={`flex-1 text-center py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    isLogin ? "bg-white text-slate-900 shadow-sm border border-slate-200/50" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setIsLogin(false)}
                  className={`flex-1 text-center py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    !isLogin ? "bg-white text-slate-900 shadow-sm border border-slate-200/50" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {isFirebaseActive ? (
              <form onSubmit={handleEmailAuth} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Your Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        placeholder="John Doe"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="name@company.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-medium text-slate-700">Security Password</label>
                    {isLogin && (
                      <button
                        type="button"
                        onClick={() => setShowForgot(true)}
                        className="text-[11px] text-blue-600 hover:text-blue-700 transition-colors font-medium"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="Minimum 6 characters"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                    />
                  </div>
                </div>

                {errorMsg && <div className="text-xs text-red-600 font-medium">{errorMsg}</div>}
                {infoMsg && <div className="text-xs text-emerald-600 font-medium">{infoMsg}</div>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 font-semibold py-2.5 rounded-xl text-white text-sm transition-all focus:ring-2 focus:ring-blue-400 cursor-pointer flex justify-center items-center gap-2"
                >
                  {loading ? "Authenticating..." : isLogin ? "Secure Login" : "Initialize Workspace"}
                </button>

                <div className="relative py-2 flex items-center justify-center">
                  <span className="absolute w-full h-[1px] bg-slate-100"></span>
                  <span className="relative px-3 bg-white text-[10px] text-slate-400 uppercase font-bold tracking-wider">Or Connect with Socials</span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full bg-white hover:bg-slate-50 border border-slate-200 py-2.5 rounded-xl font-medium text-slate-700 text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.47 14.99 1 12 1 7.35 1 3.37 3.65 1.42 7.54l3.82 2.96C6.18 7.37 8.87 5.04 12 5.04z" />
                    <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.42 3.58l3.76 2.91c2.19-2.02 3.49-4.99 3.49-8.64z" />
                    <path fill="#FBBC05" d="M5.24 14.5c-.24-.72-.38-1.49-.38-2.3s.14-1.58.38-2.3L1.42 6.94C.51 8.75 0 10.77 0 12.9s.51 4.15 1.42 5.96l3.82-3.36z" />
                    <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.76-2.91c-1.04.7-2.37 1.12-4.2 1.12-3.13 0-5.82-2.33-6.76-5.46L1.42 16.2C3.37 20.35 7.35 23 12 23z" />
                  </svg>
                  Sign in with Google
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="text-center text-xs text-slate-500 mb-2 font-medium">
                  Test the fully loaded App in instant pilot workspace. Choose your operational plan below:
                </div>
                
                <div className="grid grid-cols-1 gap-3.5 pt-2">
                  {/* Free Trial Panel */}
                  <button
                    type="button"
                    onClick={() => handleDemoBypass('free')}
                    className="p-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-blue-400 rounded-xl text-left transition-all cursor-pointer group flex items-start gap-3.5"
                  >
                    <div className="w-5 h-5 rounded-full bg-white border border-slate-300 flex items-center justify-center text-blue-600 mt-1 shadow-sm shrink-0">
                      <Check className="w-3 h-3 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="font-bold text-slate-800 text-sm">Demo Free Plan</span>
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Free Tier</span>
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">50MB storage cache limits, access to conversion, compression & simple editing utilities.</p>
                    </div>
                  </button>

                  {/* Premium Trial Panel */}
                  <button
                    type="button"
                    onClick={() => handleDemoBypass('premium')}
                    className="p-4 bg-gradient-to-br from-blue-50/50 to-indigo-50/50 border border-blue-200/60 hover:border-blue-400 rounded-xl text-left transition-all cursor-pointer flex items-start gap-3.5 relative overflow-hidden group shadow-sm"
                  >
                    <div className="absolute top-0 right-0 py-0.5 px-2.5 bg-blue-600 rounded-bl-lg text-[10px] font-extrabold text-white tracking-wide">
                      RECOMMENDED
                    </div>
                    <div className="w-5 h-5 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-600 mt-1 shrink-0">
                      <Check className="w-3 h-3 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-0.5 pt-1.5">
                        <span className="font-bold text-slate-900 text-sm">Demo Premium Plan</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">2GB maximum storage space, unlock all smart Gemini AI tools, password encrypters & signatures.</p>
                      <div className="mt-2.5 flex items-center text-xs font-bold text-blue-600 gap-1 group-hover:translate-x-1 transition-transform">
                        Launch Premium Workspace <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 text-center text-xs text-slate-400 font-medium">
        DocForge Utility Desk • Production Native Build v1.4.0
      </div>
    </div>
  );
}
