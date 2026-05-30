export interface DocForgeFile {
  id: string;
  name: string;
  size: number;
  type: string;
  category: 'pdf' | 'image' | 'doc' | 'other';
  dataUrl?: string; // Client-side representation
  blob?: Blob;
  createdAt: number;
}

export interface HistoryItem {
  id: string;
  toolId: string;
  toolName: string;
  inputName: string;
  outputName: string;
  size: number;
  timestamp: number;
  status: 'success' | 'failed';
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  plan: 'free' | 'premium';
  storageQuota: number; // in bytes (e.g., 50MB for free, 2GB for premium)
  storageUsed: number;
}

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: 'pdf' | 'image' | 'doc' | 'utility' | 'ai';
  icon: string;
  premiumOnly?: boolean;
}
