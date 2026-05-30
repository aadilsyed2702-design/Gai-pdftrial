import React, { useState, useEffect } from "react";
import AuthScreen from "./components/AuthScreen";
import Dashboard from "./components/Dashboard";
import ToolsContainer from "./components/ToolsContainer";
import { UserProfile, HistoryItem, DocForgeFile } from "./types";
import { firebaseService } from "./services/firebaseService";
import { 
  Sparkles, 
  Crown, 
  Layers, 
  Menu, 
  LogOut, 
  ShieldAlert,
  User,
  Activity,
  HardDrive
} from "lucide-react";

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [savedFiles, setSavedFiles] = useState<DocForgeFile[]>([]);
  
  const [activeSection, setActiveSection] = useState<'dashboard' | 'tools'>('dashboard');
  const [selectedToolId, setSelectedSectionToolId] = useState<string | null>(null);

  // Upgrade modal UI trigger
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);

  // On mount check Local or Firebase states
  useEffect(() => {
    // Look up LocalStorage state first as potential fallback
    const cachedUser = localStorage.getItem("docforge_cached_user");
    const cachedProfile = localStorage.getItem("docforge_cached_profile");
    
    if (cachedUser && cachedProfile) {
      setUser(JSON.parse(cachedUser));
      setProfile(JSON.parse(cachedProfile));
    }

    // Connect to Firebase if configured
    const unsubscribe = firebaseService.onAuthStateChanged(async (fbUser) => {
      if (fbUser) {
        setUser(fbUser);
        let fbProfile = await firebaseService.getUserProfile(fbUser.uid);
        if (!fbProfile) {
          fbProfile = {
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName || fbUser.email?.split("@")[0] || "Workspace Creator",
            photoURL: fbUser.photoURL,
            plan: "free",
            storageQuota: 50 * 1024 * 1024,
            storageUsed: 0,
          };
          await firebaseService.saveUserProfile(fbProfile);
        }
        setProfile(fbProfile);
        
        // Cache profile
        localStorage.setItem("docforge_cached_user", JSON.stringify(fbUser));
        localStorage.setItem("docforge_cached_profile", JSON.stringify(fbProfile));

        // Load files and histories from cloud database
        const dbFiles = await firebaseService.fetchSavedFiles(fbUser.uid);
        const dbHistory = await firebaseService.fetchHistory(fbUser.uid);
        setSavedFiles(dbFiles);
        setHistory(dbHistory);
      }
    });

    return () => unsubscribe();
  }, []);

  // Sync state helpers
  const handleAuthSuccess = async (authUser: any, userProfile: UserProfile) => {
    setUser(authUser);
    setProfile(userProfile);
    localStorage.setItem("docforge_cached_user", JSON.stringify(authUser));
    localStorage.setItem("docforge_cached_profile", JSON.stringify(userProfile));

    if (firebaseService.isFirebaseActive() && authUser.uid !== "docforge_guest_uid") {
      const dbFiles = await firebaseService.fetchSavedFiles(authUser.uid);
      const dbHistory = await firebaseService.fetchHistory(authUser.uid);
      setSavedFiles(dbFiles);
      setHistory(dbHistory);
    } else {
      // Local demo mock data
      setSavedFiles([
        { id: "demo_1", name: "DocForge_Instruction_Manual.pdf", size: 456102, type: "application/pdf", category: "pdf", createdAt: Date.now() - 3600000 },
        { id: "demo_2", name: "Optimization_Receipt.png", size: 84120, type: "image/png", category: "image", createdAt: Date.now() - 7200000 }
      ]);
      setHistory([
        { id: "hist_1", toolId: "compress_image", toolName: "Compress Image", inputName: "Original_exif.jpg", outputName: "optimized_Original_exif.jpg", size: 104212, timestamp: Date.now() - 3600000, status: "success" },
        { id: "hist_2", toolId: "qr_generator", toolName: "QR Code generation", inputName: "docforge.io", outputName: "docforge_qr.png", size: 12401, timestamp: Date.now() - 7200000, status: "success" }
      ]);
    }
  };

  const handleLogout = async () => {
    await firebaseService.logout();
    setUser(null);
    setProfile(null);
    setHistory([]);
    setSavedFiles([]);
    localStorage.removeItem("docforge_cached_user");
    localStorage.removeItem("docforge_cached_profile");
  };

  const handleSelectDashboardTool = (toolId: string) => {
    setSelectedSectionToolId(toolId);
    setActiveSection('tools');
  };

  // Add items in conversions list
  const handleAddHistory = async (item: HistoryItem) => {
    setHistory(prev => [item, ...prev]);
    if (profile && user && user.uid !== "docforge_guest_uid" && firebaseService.isFirebaseActive()) {
      await firebaseService.addHistoryItem(user.uid, item);
    }
  };

  // Saved documents triggers
  const handleSaveFile = async (file: DocForgeFile) => {
    const updatedFiles = [file, ...savedFiles];
    setSavedFiles(updatedFiles);
    
    // Increment profile stats used space
    if (profile) {
      const newUsage = profile.storageUsed + file.size;
      const updatedProfile = { ...profile, storageUsed: newUsage };
      setProfile(updatedProfile);
      localStorage.setItem("docforge_cached_profile", JSON.stringify(updatedProfile));

      if (user && user.uid !== "docforge_guest_uid" && firebaseService.isFirebaseActive()) {
        await firebaseService.saveUserFile(user.uid, file);
        await firebaseService.saveUserProfile(updatedProfile);
      }
    }
  };

  // Permanent file deletion from database
  const handleDeleteSavedFile = async (fileId: string) => {
    const fileToDelete = savedFiles.find(f => f.id === fileId);
    if (!fileToDelete) return;

    const remainingFiles = savedFiles.filter(f => f.id !== fileId);
    setSavedFiles(remainingFiles);

    if (profile) {
      const newUsage = Math.max(0, profile.storageUsed - fileToDelete.size);
      const updatedProfile = { ...profile, storageUsed: newUsage };
      setProfile(updatedProfile);
      localStorage.setItem("docforge_cached_profile", JSON.stringify(updatedProfile));

      if (user && user.uid !== "docforge_guest_uid" && firebaseService.isFirebaseActive()) {
        await firebaseService.deleteSavedFile(user.uid, fileId);
        await firebaseService.saveUserProfile(updatedProfile);
      }
    }
  };

  // Dynamic user plan claim trigger
  const handleActivatePremium = async () => {
    if (!profile || !user) return;
    setIsUpgrading(true);
    
    // Simulate payment transaction
    setTimeout(async () => {
      const upgradedProfile: UserProfile = {
        ...profile,
        plan: "premium",
        storageQuota: 2 * 1024 * 1024 * 1024, // 2GB
      };
      
      setProfile(upgradedProfile);
      localStorage.setItem("docforge_cached_profile", JSON.stringify(upgradedProfile));

      if (user.uid !== "docforge_guest_uid" && firebaseService.isFirebaseActive()) {
        await firebaseService.saveUserProfile(upgradedProfile);
      }
      
      setIsUpgrading(false);
      setShowUpgradeModal(false);
      alert("DocForge Premium workspace elements successfully activated! Enjoy unlimited AI, password PDF encrypters, and custom vector signers.");
    }, 1500);
  };

  // If there's no active logged session, focus screen to Auth Desk
  if (!user || !profile) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      
      {/* Platform Upper Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 backdrop-blur-md bg-opacity-95 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center font-extrabold text-white shadow-sm">
              <Layers className="w-5.5 h-5.5 text-white" />
            </span>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-800 leading-none">
                Doc<span className="text-blue-600">Forge</span>
              </h1>
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Utility Suite</span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 border border-slate-200 rounded-xl">
            <button
              onClick={() => { setActiveSection('dashboard'); setSelectedSectionToolId(null); }}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSection === 'dashboard' ? "bg-white text-slate-950 shadow-sm border border-slate-200/50" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveSection('tools')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeSection === 'tools' ? "bg-white text-slate-950 shadow-sm border border-slate-200/50" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Actions Desk
            </button>
          </nav>

          {/* User controls triggers */}
          <div className="flex items-center gap-3">
            {profile.plan === "free" && (
              <button
                onClick={() => setShowUpgradeModal(true)}
                className="hidden sm:inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-sm cursor-pointer"
              >
                Upgrade to Pro <Crown className="w-3.5 h-3.5 fill-white text-white" />
              </button>
            )}

            <button
              onClick={handleLogout}
              title="Logout Session"
              className="p-2 border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 rounded-xl transition-colors cursor-pointer text-slate-500 hover:text-slate-900 shadow-sm"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Small/responsive top layout */}
        <div className="md:hidden flex bg-slate-100 p-[3px] border border-slate-200 rounded-xl mt-2 max-w-sm mx-auto">
          <button
            onClick={() => { setActiveSection('dashboard'); setSelectedSectionToolId(null); }}
            className={`flex-1 text-center py-1.5 text-xs font-bold rounded-lg ${
              activeSection === "dashboard" ? "bg-white text-slate-950 shadow-sm border border-slate-200/40" : "text-slate-500"
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveSection('tools')}
            className={`flex-1 text-center py-1.5 text-xs font-bold rounded-lg ${
              activeSection === "tools" ? "bg-white text-slate-950 shadow-sm border border-slate-200/40" : "text-slate-500"
            }`}
          >
            Actions Desk
          </button>
        </div>
      </header>

      {/* Main Workspace Frame container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {activeSection === 'dashboard' ? (
          <Dashboard
            user={user}
            profile={profile}
            history={history}
            savedFiles={savedFiles}
            onSelectTool={handleSelectDashboardTool}
            onDeleteFile={handleDeleteSavedFile}
            onUpgradePlan={() => setShowUpgradeModal(true)}
          />
        ) : (
          <ToolsContainer
            profile={profile}
            initialToolId={selectedToolId}
            onAddHistory={handleAddHistory}
            onSaveFile={handleSaveFile}
          />
        )}
      </main>

      {/* Corporate bottom credit wrapper */}
      <footer className="border-t border-slate-200 bg-slate-100/50 py-6 text-center text-xs text-slate-400 mt-12 max-w-7xl mx-auto w-full px-4 font-medium">
        DocForge, Inc. • High-Performance File Management Suites. Realized with Google Gemini & pdf-lib binary decoders.
      </footer>

      {/* Premium upsell Simulated portal modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
          <div className="bg-white border border-slate-200 w-full max-w-lg rounded-3xl p-6 sm:p-8 relative shadow-xl overflow-hidden animate-scale-up">
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500 opacity-5 rounded-full blur-2xl" />
            
            <h3 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <Crown className="w-6 h-6 text-amber-500 fill-amber-500" /> Unlock DocForge Pro
            </h3>
            <p className="text-slate-500 text-xs mt-1.5 font-medium">
              Access the complete document, PDF, vector signature, and smart Gemini AI utility desk.
            </p>

            <div className="grid grid-cols-1 gap-3.5 mt-6 border-y border-slate-100 py-5">
              {[
                { title: "2GB Persistent Storage space", desc: "Save and preserve output artifacts directly in secure Cloud Storage Vaults." },
                { title: "Smart Gemini Model Analysis", desc: "Summarize major books, translate corporate PDFs, run automated OCR parsing logs." },
                { title: "Password Encryption Lockers", desc: "Compile advanced password encryptions onto important documents." },
                { title: "Handwritten Stamping signatures", desc: "Draw and watermark signatures directly on specific pages." }
              ].map((feat, idx) => (
                <div key={idx} className="flex gap-2.5 items-start">
                  <span className="w-5 h-5 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold shrink-0 mt-0.5">✓</span>
                  <div>
                    <span className="font-bold text-slate-800 text-xs block">{feat.title}</span>
                    <p className="text-[11px] text-slate-500 leading-normal font-medium">{feat.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="flex-1 py-3 text-slate-500 hover:text-slate-800 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer text-center"
              >
                No thanks, keep basic
              </button>
              <button
                type="button"
                onClick={handleActivatePremium}
                disabled={isUpgrading}
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold rounded-xl shadow-sm transition-all cursor-pointer flex justify-center items-center gap-1.5"
              >
                {isUpgrading ? "Simulating transaction..." : "Activate Pro Workspace"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

