import React, { useState } from "react";
import { UserProfile, HistoryItem, DocForgeFile } from "../types";
import { 
  FolderOpen, 
  History, 
  HardDrive, 
  User, 
  Sparkles, 
  Trash2, 
  Edit2, 
  FileText, 
  Download, 
  ExternalLink,
  Crown,
  Maximize2
} from "lucide-react";

interface DashboardProps {
  user: any;
  profile: UserProfile;
  history: HistoryItem[];
  savedFiles: DocForgeFile[];
  onSelectTool: (toolId: string) => void;
  onDeleteFile: (fileId: string) => void;
  onUpgradePlan: () => void;
}

export default function Dashboard({
  user,
  profile,
  history,
  savedFiles,
  onSelectTool,
  onDeleteFile,
  onUpgradePlan
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'files' | 'history'>('files');

  // Format bytes into readable string (e.g. KB, MB, GB)
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const consumedPercent = Math.min(100, Math.round((profile.storageUsed / profile.storageQuota) * 100));

  // Quick launch lists
  const favoriteTools = [
    { id: "merge_pdf", name: "Merge PDF", category: "PDF Utilities", color: "from-blue-600 to-indigo-500", desc: "Combine multiple PDF into one" },
    { id: "compress_image", name: "Compress Image", category: "Image Utilities", color: "from-teal-600 to-emerald-500", desc: "Optimize images for web" },
    { id: "ai_summarize", name: "AI Summarizer", category: "Gemini AI", color: "from-purple-600 to-pink-500", desc: "Summarize PDF and DOCX", premium: true },
    { id: "doc_sign", name: "Digital Signer", category: "PDF Utilities", color: "from-orange-600 to-amber-500", desc: "Draw and stamp signatures", premium: true },
  ];

  return (
    <div className="space-y-6">
      {/* Upper Grid: Profile Summary, Quota Usage & Smart Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Profile Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center gap-4">
            <div className="relative">
              <img
                src={profile.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profile.displayName || "User")}`}
                alt="profile"
                className="w-14 h-14 rounded-2xl border border-slate-200 shadow-sm object-cover"
                referrerPolicy="no-referrer"
              />
              {profile.plan === "premium" && (
                <div className="absolute -top-1.5 -right-1.5 bg-amber-500 text-slate-900 rounded-lg p-1">
                  <Crown className="w-3 h-3 fill-slate-900" />
                </div>
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">{profile.displayName || "Workspace Owner"}</h2>
              <p className="text-xs text-slate-500 truncate max-w-[200px] font-medium">{profile.email}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  profile.plan === "premium" ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-slate-100 text-slate-600"
                }`}>
                  {profile.plan === "premium" ? "Premium Unlimited" : "Free Basic Account"}
                </span>
              </div>
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Want higher limits & AI features?</span>
            {profile.plan === "free" ? (
              <button
                onClick={onUpgradePlan}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer hover:underline transition-colors"
              >
                Go Premium <Crown className="w-3.5 h-3.5 fill-blue-600 text-blue-600" />
              </button>
            ) : (
              <span className="text-xs font-bold text-amber-600">All features active</span>
            )}
          </div>
        </div>

        {/* Quota Container */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-slate-500 flex items-center gap-1.5 font-semibold">
                <HardDrive className="w-4 h-4 text-slate-400" /> Cloud Space Consumed
              </span>
              <span className="text-xs font-bold text-slate-900">
                {formatBytes(profile.storageUsed)} / {formatBytes(profile.storageQuota)}
              </span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full mt-2.5 overflow-hidden border border-slate-200/50">
              <div 
                style={{ width: `${consumedPercent}%` }}
                className={`h-full rounded-full transition-all duration-500 ${
                  consumedPercent > 85 ? "bg-red-500" : consumedPercent > 50 ? "bg-amber-500" : "bg-blue-600"
                }`}
              ></div>
            </div>
            <p className="text-[10px] text-slate-400 mt-2 font-medium">
              All files are processed securely. Your storage threshold is based on your account plan.
            </p>
          </div>
          
          <div className="pt-3 border-t border-slate-100 flex align-middle justify-between text-slate-500">
            <span className="text-xs font-medium">Disk Consumption:</span>
            <span className="text-xs font-bold text-slate-900">{consumedPercent}% Filled</span>
          </div>
        </div>

        {/* Statistics Grid */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-2 gap-4 shadow-sm">
          <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex flex-col justify-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Conversions</span>
            <span className="text-2xl font-extrabold text-slate-950 mt-0.5">{history.filter(h => h.status === 'success').length}</span>
            <span className="text-[9px] text-slate-500 mt-0.5 font-medium font-mono">Executed success</span>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex flex-col justify-center">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Vault Files</span>
            <span className="text-2xl font-extrabold text-slate-950 mt-0.5">{savedFiles.length}</span>
            <span className="text-[9px] text-slate-500 mt-0.5 font-medium font-mono">Retained securely</span>
          </div>
        </div>
      </div>

      {/* Favorite / Common Utilities Launcher */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-slate-850 tracking-tight flex items-center gap-2">
          <Sparkles className="w-42 h-4 text-blue-600" /> Quick-Access Utility Desks
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {favoriteTools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              className="group p-4 bg-white hover:bg-slate-50 border border-slate-200 hover:border-blue-300 rounded-xl text-left transition-all relative overflow-hidden shadow-xs cursor-pointer"
            >
              <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500 opacity-[0.02] rounded-bl-full group-hover:scale-125 transition-transform" />
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] uppercase font-bold text-blue-700 bg-blue-50 px-2 py-0.5 border border-blue-100/60 rounded-md tracking-wide">
                  {tool.category}
                </span>
                {tool.premium && !profile.plan && (
                  <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                )}
              </div>
              <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors text-sm">{tool.name}</h4>
              <p className="text-xs text-slate-500 mt-1 line-clamp-1 font-medium">{tool.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Central Interactive Vault / History lists */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {/* Navigation Tabs */}
        <div className="flex bg-slate-50 border-b border-slate-200 px-4 pt-1">
          <button
            onClick={() => setActiveTab('files')}
            className={`px-4 py-3 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'files' ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <FolderOpen className="w-4 h-4" /> Locked Storage Vault ({savedFiles.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-3 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'history' ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <History className="w-4 h-4" /> Operation Trace Logs ({history.length})
          </button>
        </div>

        {/* Tab View Container */}
        <div className="p-5">
          {activeTab === 'files' ? (
            <div>
              {savedFiles.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <FileText className="w-12 h-12 text-slate-300 mx-auto" strokeWidth={1.5} />
                  <h4 className="font-semibold text-slate-700 text-sm">Vault is Empty</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
                    When you process files using any tool, you can check the "Save to Vault" flag to lock documents in persistent cloud storage.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                        <th className="pb-3 pt-2 pl-3">File Name</th>
                        <th className="pb-3 pt-2">Type</th>
                        <th className="pb-3 pt-2">Size</th>
                        <th className="pb-3 pt-2">Locked On</th>
                        <th className="pb-3 pt-2 text-right pr-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-slate-600">
                      {savedFiles.map((f) => (
                        <tr key={f.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-2.5 pl-3 font-semibold text-slate-800 truncate max-w-[220px]">{f.name}</td>
                          <td className="py-2.5">
                            <span className="bg-slate-100 text-slate-600 px-2 py-0.5 border border-slate-200 rounded text-[10px] uppercase font-bold tracking-wide">
                              {f.type.split('/')[1] || f.category}
                            </span>
                          </td>
                          <td className="py-2.5 font-mono text-slate-500 font-medium">{formatBytes(f.size)}</td>
                          <td className="py-2.5 text-slate-500 font-mono font-medium">{new Date(f.createdAt).toLocaleDateString()}</td>
                          <td className="py-2.5 text-right pr-3">
                            <div className="inline-flex gap-2">
                              {f.dataUrl && (
                                <a
                                  href={f.dataUrl}
                                  download={f.name}
                                  title="Download File"
                                  className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                >
                                  <Download className="w-4 h-4" />
                                </a>
                              )}
                              <button
                                onClick={() => onDeleteFile(f.id)}
                                title="Delete Permanently"
                                className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div>
              {history.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <History className="w-12 h-12 text-slate-300 mx-auto" strokeWidth={1.5} />
                  <h4 className="font-semibold text-slate-700 text-sm">No operation logs found</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto font-medium">
                    A summary of your previous merges, PDF modifications, and AI insights will automatically log here during your session.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                        <th className="pb-3 pt-2 pl-3">Operation Run</th>
                        <th className="pb-3 pt-2">Input File name</th>
                        <th className="pb-3 pt-2">Output File Name</th>
                        <th className="pb-3 pt-2">Processed Size</th>
                        <th className="pb-3 pt-2">Triggered</th>
                        <th className="pb-3 pt-2 text-right pr-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-slate-600">
                      {history.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-2.5 pl-3 font-bold text-blue-600 uppercase tracking-wide">{h.toolName}</td>
                          <td className="py-2.5 text-slate-500 truncate max-w-[160px] font-medium">{h.inputName}</td>
                          <td className="py-2.5 text-slate-700 truncate max-w-[160px] font-semibold">{h.outputName}</td>
                          <td className="py-2.5 font-mono text-slate-500 font-medium">{formatBytes(h.size)}</td>
                          <td className="py-2.5 text-slate-500 font-mono font-medium">{new Date(h.timestamp).toLocaleTimeString()}</td>
                          <td className="py-2.5 text-right pr-3">
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              h.status === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-600 border border-red-200"
                            }`}>
                              {h.status === "success" ? "Completed" : "Error"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
