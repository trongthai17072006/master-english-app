import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  CheckCircle2,
  Edit3,
  Save,
  Camera,
  Download,
  Upload,
  FileCheck2,
  AlertTriangle,
  RotateCcw,
  LogIn,
  LogOut,
  ShieldAlert,
  RefreshCw,
  Plus
} from 'lucide-react';
import { MascotPose } from './MascotDisplay';
import { ContentImporterModal } from './ContentImporterModal';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import { GoogleColorIcon } from './EditorialAccents';
import { useAnalytics, UserProfileData } from '../context/AnalyticsContext';
import {
  getLocalDataSummary,
  downloadBackupJson,
  getLastBackupMeta,
  validateBackupJson,
  restoreFromBackupPayload,
  hasPreRestoreSnapshot,
  rollbackPreRestoreSnapshot,
  BackupDataSummary,
  MasterEnglishBackupPayload,
  LastBackupMeta
} from '../services/backupService';
import {
  supabase,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  signInWithGoogleOAuth,
  signOutSupabase
} from '../services/supabaseClient';
import { dataRepository, RepositorySnapshot } from '../services/dataRepository';

interface UserProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSignOutSuccess?: () => void;
}

const AVAILABLE_AVATAR_POSES: { pose: MascotPose; label: string; src: string }[] = [
  { pose: 'welcome-heart', label: 'Học Giả Mũ Tốt Nghiệp', src: VINTAGE_EDITORIAL_ASSETS.mascot.graduationCap },
  { pose: 'active-jump', label: 'Đeo Kính Đọc Sách', src: VINTAGE_EDITORIAL_ASSETS.mascot.glassesBook },
  { pose: 'reading-stack', label: 'La Bàn Khám Phá', src: VINTAGE_EDITORIAL_ASSETS.mascot.compass },
  { pose: 'correct-thumb', label: 'Ghế Bành Từ Điển', src: VINTAGE_EDITORIAL_ASSETS.mascot.dictionaryArmchair },
  { pose: 'sleeping-zzz', label: 'Bút Lông Ngỗng', src: VINTAGE_EDITORIAL_ASSETS.mascot.writingQuill },
  { pose: 'hug-heart', label: 'Đèn Dầu Cổ Điển', src: VINTAGE_EDITORIAL_ASSETS.mascot.oilLamp },
  { pose: 'teacher-bulb', label: 'Cuộn Sớ Học Thuật', src: VINTAGE_EDITORIAL_ASSETS.mascot.scroll },
  { pose: 'walking-backpack', label: 'Kính Thiên Văn', src: VINTAGE_EDITORIAL_ASSETS.mascot.telescope },
  { pose: 'celebrate-stars', label: 'Thư Viện Sách Cổ', src: VINTAGE_EDITORIAL_ASSETS.mascot.nearBooks },
  { pose: 'neon-hero', label: 'Nghỉ Ngơi Bên Sách', src: VINTAGE_EDITORIAL_ASSETS.mascot.sleepingBook }
];

const getAvatarImageForProfile = (profile: UserProfileData): string => {
  if (profile.customAvatarUrl && profile.customAvatarUrl.trim()) {
    return profile.customAvatarUrl.trim();
  }
  const found = AVAILABLE_AVATAR_POSES.find((item) => item.pose === profile.avatarPose);
  return found ? found.src : VINTAGE_EDITORIAL_ASSETS.mascot.graduationCap;
};

const getPressRoleByLevel = (level: number): string => {
  if (level >= 15) return 'Tổng Biên Tập Danh Dự';
  if (level >= 8) return 'Biên Tập Viên Cao Cấp';
  if (level >= 2) return 'Phóng Viên Chuyên Trách';
  return 'Phóng Viên Học Thuật';
};

export const UserProfileDrawer: React.FC<UserProfileDrawerProps> = ({
  isOpen,
  onClose,
  onSignOutSuccess
}) => {
  const {
    userProfile,
    userLevel,
    realStreak,
    bestStreak,
    updateUserProfile,
    totalUniqueMasteredWords,
    refreshStorageState
  } = useAnalytics();

  // Local form state
  const [formData, setFormData] = useState<UserProfileData>({ ...userProfile });
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState<boolean>(false);

  // Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localSummary, setLocalSummary] = useState<BackupDataSummary>(() => getLocalDataSummary());
  const [lastBackup, setLastBackup] = useState<LastBackupMeta | null>(() => getLastBackupMeta());
  const [backupNotice, setBackupNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [inspectedFile, setInspectedFile] = useState<{
    fileName: string;
    payload: MasterEnglishBackupPayload;
    warnings: string[];
  } | null>(null);
  const [canRollback, setCanRollback] = useState<boolean>(() => hasPreRestoreSnapshot());

  // Supabase Auth & DataRepository state
  const [repoSnapshot, setRepoSnapshot] = useState<RepositorySnapshot>(() =>
    dataRepository.getSnapshot()
  );
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState<string>('');
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isContentImporterOpen, setIsContentImporterOpen] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = dataRepository.subscribe((snapshot) => {
      setRepoSnapshot(snapshot);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isOpen) {
      setFormData({ ...userProfile });
      setLocalSummary(getLocalDataSummary());
      setLastBackup(getLastBackupMeta());
      setCanRollback(hasPreRestoreSnapshot());
      setRepoSnapshot(dataRepository.getSnapshot());
    }
  }, [isOpen, userProfile]);

  if (!isOpen) return null;

  const handleSave = () => {
    const computedBadges = [
      `Lv.${userLevel}`,
      ...(realStreak >= 3 ? [`Chuỗi ${realStreak} ngày`] : []),
      ...(totalUniqueMasteredWords >= 50 ? [`${totalUniqueMasteredWords}+ từ`] : []),
      ...(formData.targetBand ? [formData.targetBand] : [])
    ];
    const enrichedProfile: UserProfileData = {
      ...formData,
      pressTitle: formData.pressTitle?.trim() || getPressRoleByLevel(userLevel),
      bio: formData.bio?.trim() || '',
      badges: computedBadges
    };
    updateUserProfile(enrichedProfile);
    setIsEditing(false);
    setLocalSummary(getLocalDataSummary());
  };

  const handleCancelEdit = () => {
    setFormData({ ...userProfile });
    setIsEditing(false);
  };

  const handleSelectAvatar = (pose: MascotPose) => {
    const updated = { ...formData, avatarPose: pose, customAvatarUrl: '' };
    setFormData(updated);
    updateUserProfile(updated);
    setShowAvatarPicker(false);
  };

  const handleExportBackup = () => {
    try {
      const { fileName, payload } = downloadBackupJson();
      setLocalSummary(payload.summary);
      setLastBackup(getLastBackupMeta());
      setBackupNotice({
        type: 'success',
        text: `Đã tải file "${fileName}" về máy thành công (gồm toàn bộ tiến độ & bản nháp). Dữ liệu trên máy giữ nguyên 100%.`
      });
    } catch (err: any) {
      setBackupNotice({
        type: 'error',
        text: `Không thể xuất file sao lưu: ${err?.message || 'Lỗi không xác định'}`
      });
    }
  };

  const handleSelectBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      const result = validateBackupJson(rawText);
      if (!result.valid || !result.payload) {
        setInspectedFile(null);
        setBackupNotice({
          type: 'error',
          text: result.error || 'File sao lưu không hợp lệ.'
        });
      } else {
        setInspectedFile({
          fileName: file.name,
          payload: result.payload,
          warnings: result.warnings || []
        });
        setBackupNotice({
          type: 'info',
          text: `Đã kiểm tra file "${file.name}" — Cấu trúc dữ liệu hợp lệ. Chọn chế độ khôi phục bên dưới.`
        });
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmRestore = (mode: 'merge' | 'overwrite') => {
    if (!inspectedFile) return;
    const res = restoreFromBackupPayload(inspectedFile.payload, mode);
    if (res.success) {
      refreshStorageState();
      if (inspectedFile.payload.data.master_english_user_profile_v2) {
        updateUserProfile(inspectedFile.payload.data.master_english_user_profile_v2);
        setFormData(inspectedFile.payload.data.master_english_user_profile_v2);
      }
      setLocalSummary(res.updatedSummary);
      setCanRollback(hasPreRestoreSnapshot());
      setInspectedFile(null);
      setBackupNotice({
        type: 'success',
        text: res.message
      });
    } else {
      setBackupNotice({
        type: 'error',
        text: res.message
      });
    }
  };

  const handleRollbackRestore = () => {
    const res = rollbackPreRestoreSnapshot();
    if (res.success) {
      refreshStorageState();
      setLocalSummary(getLocalDataSummary());
      setBackupNotice({
        type: 'success',
        text: res.message
      });
    } else {
      setBackupNotice({
        type: 'error',
        text: res.message
      });
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword) {
      setAuthNotice({
        type: 'error',
        text: 'Vui lòng nhập đầy đủ Email và Mật khẩu (tối thiểu 6 ký tự).'
      });
      return;
    }

    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res =
        authMode === 'signin'
          ? await signInWithEmailPassword(authEmail, authPassword)
          : await signUpWithEmailPassword(authEmail, authPassword, formData.name);

      setAuthNotice({
        type: res.success ? 'success' : 'error',
        text: res.message
      });
      if (res.success && !res.requiresEmailConfirmation) {
        setAuthPassword('');
        const nextEmail = res.user?.email || authEmail.trim().toLowerCase();
        const nextName =
          res.user?.user_metadata?.full_name ||
          res.user?.user_metadata?.name ||
          formData.name ||
          nextEmail.split('@')[0];
        updateUserProfile({
          ...formData,
          name: nextName,
          email: nextEmail
        });
        refreshStorageState();
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      if (!supabase) {
        const res = await signInWithGoogleOAuth();
        setAuthNotice({
          type: res.success ? 'info' : 'error',
          text: res.message
        });
        return;
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin
        }
      });

      if (error) {
        setAuthNotice({
          type: 'error',
          text: `Không thể khởi tạo Google OAuth: ${error.message}`
        });
      } else if (data?.url) {
        setAuthNotice({
          type: 'info',
          text: 'Đang chuyển hướng sang cổng xác thực Google...'
        });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutCloud = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res = await signOutSupabase();
      setAuthNotice({
        type: res.success ? 'info' : 'error',
        text: res.message
      });
      onSignOutSuccess?.();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncAllWithCloud = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const res = await dataRepository.syncAllDataWithCloud('manual');
      refreshStorageState();
      setLocalSummary(getLocalDataSummary());
      setRepoSnapshot(dataRepository.getSnapshot());
      setAuthNotice({
        type: res.success ? 'success' : 'error',
        text: res.message
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const displayName =
    formData.name.trim() || formData.email?.split('@')[0] || 'Học Viên MASTER';
  const avatarSrc = getAvatarImageForProfile(formData);
  const levelNum = Math.max(1, Math.floor(Number(userLevel) || 1));
  const pressRole = formData.pressTitle?.trim() || getPressRoleByLevel(levelNum);
  const isCloudTrulySynced =
    repoSnapshot.authState === 'authenticated' && repoSnapshot.syncStatus === 'synced';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-[#1C1917]/75"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, x: 28 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 28 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#F4EFE6] border-l border-[#1C1917] rounded-none flex flex-col text-[#1C1917] overflow-hidden"
      >
        {/* TOP INK MASTHEAD BAR */}
        <div className="bg-[#1C1917] text-[#F4EFE6] px-5 py-3 border-b border-[#1C1917] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest">
            <span className="inline-block w-2 h-2 bg-[#991B1B] rounded-none" />
            <span>THẺ NHÀ BÁO • PRESS CREDENTIALS</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ"
            className="p-1 text-[#F4EFE6]/80 hover:text-[#F4EFE6] hover:bg-[#991B1B] rounded-none border border-transparent hover:border-[#F4EFE6]/40 transition-all duration-150 ease-out active:scale-[0.98] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SCROLLABLE EDITORIAL NEWSPRINT BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#F4EFE6]">
          {/* 1. REPORTER IDENTITY HEADER (Clean 2-Column Ink Frame, Zero Clutter) */}
          <section className="border border-[#1C1917] bg-[#EAE2D1] p-4 sm:p-5 rounded-none">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              {/* Left Column: Engraved Portrait + Square Wax Seal "M" */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAvatarPicker((prev) => !prev)}
                  className="group relative block p-1 border border-[#1C1917] bg-[#F4EFE6] rounded-none cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                  title="Đổi chân dung học thuật"
                >
                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 aspect-square border border-[#1C1917] overflow-hidden bg-[#F4EFE6] rounded-none">
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover scale-[1.08] mix-blend-multiply block"
                    />
                    <div className="absolute inset-0 bg-[#1C1917]/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[#F4EFE6] gap-1">
                      <Camera className="w-4 h-4" />
                      <span className="text-[10px] font-semibold uppercase tracking-widest">
                        Đổi chân dung
                      </span>
                    </div>
                  </div>
                </button>

                {/* Editorial Crimson Wax Stamp "M" */}
                <div
                  translate="no"
                  className="notranslate absolute -bottom-2 -right-2 w-8 h-8 bg-[#991B1B] text-[#F4EFE6] border border-[#1C1917] rounded-none flex items-center justify-center font-serif font-black text-sm select-none"
                >
                  M
                </div>
              </div>

              {/* Right Column: Serif Name, Italic Motto, Level & Role, Square Edit Button */}
              <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span
                    translate="no"
                    className="notranslate px-2 py-0.5 bg-[#F4EFE6] border border-[#1C1917] text-[#1C1917] font-mono text-[11px] font-bold uppercase tracking-wider rounded-none"
                  >
                    {`Lv.${levelNum} • ${pressRole}`}
                  </span>
                  <span
                    translate="no"
                    className="notranslate px-2 py-0.5 bg-[#1C1917] text-[#F4EFE6] border border-[#1C1917] font-mono text-[11px] font-bold uppercase tracking-wider rounded-none"
                  >
                    {formData.targetBand || 'BAND 8.0+'}
                  </span>
                </div>

                <div>
                  <h2 className="font-serif font-black text-2xl sm:text-3xl text-[#1C1917] leading-tight tracking-tight truncate">
                    {displayName}
                  </h2>
                  <p className="font-serif italic text-xs sm:text-sm text-[#57534E] mt-1">
                    “{formData.bio?.trim() || 'Better Me. Everyday.'}”
                  </p>
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditing) {
                        handleSave();
                      } else {
                        setIsEditing(true);
                      }
                    }}
                    className="px-4 py-2 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                  >
                    {isEditing ? (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>LƯU HỒ SƠ</span>
                      </>
                    ) : (
                      <>
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>CHỈNH SỬA HỒ SƠ</span>
                      </>
                    )}
                  </button>

                  {isEditing && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-3.5 py-2 rounded-none border border-[#1C1917] bg-[#F4EFE6] hover:bg-[#EAE2D1] text-[#1C1917] text-xs font-semibold uppercase tracking-widest cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                    >
                      HỦY
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* AVATAR PORTRAIT PICKER PANEL */}
          <AnimatePresence>
            {showAvatarPicker && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                className="border border-[#1C1917] bg-[#F4EFE6] p-4 rounded-none space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#1C1917] pb-2">
                  <span className="text-xs uppercase tracking-widest font-semibold text-[#1C1917]">
                    <span className="text-[#991B1B] mr-1">*</span>
                    CHỌN CHÂN DUNG KHẮC NÉT
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker(false)}
                    className="text-xs font-semibold uppercase tracking-wider text-[#991B1B] hover:underline cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {AVAILABLE_AVATAR_POSES.map((item) => {
                    const selected = formData.avatarPose === item.pose;
                    return (
                      <button
                        key={item.pose}
                        type="button"
                        onClick={() => handleSelectAvatar(item.pose)}
                        className={`p-1.5 rounded-none border flex flex-col items-center cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out ${
                          selected
                            ? 'border-[#991B1B] bg-[#EAE2D1]'
                            : 'border-[#1C1917]/40 bg-[#F4EFE6] hover:border-[#1C1917]'
                        }`}
                        title={item.label}
                      >
                        <div className="w-12 h-12 aspect-square border border-[#1C1917] overflow-hidden bg-[#F4EFE6] rounded-none">
                          <img
                            src={item.src}
                            alt={item.label}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover scale-[1.08] mix-blend-multiply block"
                          />
                        </div>
                        <span className="text-[10px] font-medium text-[#1C1917] truncate w-full text-center mt-1">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* INLINE EDIT FORM PANEL (ONLY WHEN EDITING) */}
          <AnimatePresence initial={false}>
            {isEditing && (
              <motion.section
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="border border-[#1C1917] bg-[#EAE2D1] p-4 sm:p-5 rounded-none space-y-3.5 text-xs">
                  <div className="flex items-center justify-between border-b border-[#1C1917] pb-2">
                    <h3 className="text-xs uppercase tracking-widest font-semibold text-[#1C1917]">
                      <span className="text-[#991B1B] mr-1">*</span>
                      CẬP NHẬT HỒ SƠ &amp; MỤC TIÊU
                    </h3>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="px-3 py-1 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Lưu thay đổi</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Họ và tên
                      </label>
                      <input
                        type="text"
                        placeholder="Nhập họ và tên..."
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Email liên hệ
                      </label>
                      <input
                        type="email"
                        placeholder="hocvien@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Giới tính
                      </label>
                      <select
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      >
                        <option value="">-- Chọn --</option>
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                        <option value="Khác">Khác</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Ngày sinh
                      </label>
                      <input
                        type="text"
                        placeholder="DD/MM/YYYY"
                        value={formData.dob}
                        onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Địa điểm
                      </label>
                      <input
                        type="text"
                        placeholder="Tỉnh / Thành phố"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-dotted border-[#1C1917]/50 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Chức danh Thẻ Nhà Báo
                      </label>
                      <input
                        type="text"
                        placeholder={pressRole}
                        value={formData.pressTitle || ''}
                        onChange={(e) => setFormData({ ...formData, pressTitle: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Khẩu hiệu / Châm ngôn
                      </label>
                      <input
                        type="text"
                        placeholder="Better Me. Everyday."
                        value={formData.bio || ''}
                        onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-dotted border-[#1C1917]/50 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Đối tượng học
                      </label>
                      <select
                        value={formData.studentCategory}
                        onChange={(e) => setFormData({ ...formData, studentCategory: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      >
                        <option value="">-- Chọn phân loại --</option>
                        <option value="Sinh viên Đại học">Sinh viên Đại học</option>
                        <option value="Học sinh THPT">Học sinh THPT</option>
                        <option value="Người đi làm">Người đi làm</option>
                        <option value="Giảng viên / Luyện thi">Giảng viên / Luyện thi</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Kỳ thi mục tiêu
                      </label>
                      <select
                        value={formData.examTarget}
                        onChange={(e) => setFormData({ ...formData, examTarget: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      >
                        <option value="IELTS Academic">IELTS Academic</option>
                        <option value="IELTS General">IELTS General</option>
                        <option value="TOEFL iBT">TOEFL iBT</option>
                        <option value="GMAT / GRE">GMAT / GRE</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Band mục tiêu
                      </label>
                      <select
                        value={formData.targetBand}
                        onChange={(e) => setFormData({ ...formData, targetBand: e.target.value })}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs font-bold text-[#991B1B] focus:outline-none focus:border-[#991B1B]"
                      >
                        <option value="BAND 7.0+">BAND 7.0+</option>
                        <option value="BAND 7.5+">BAND 7.5+</option>
                        <option value="BAND 8.0+">BAND 8.0+</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Từ / phiên
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="50"
                        value={formData.wordsPerSessionGoal}
                        onChange={(e) =>
                          setFormData({ ...formData, wordsPerSessionGoal: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                        Phút / ngày
                      </label>
                      <input
                        type="number"
                        min="15"
                        max="180"
                        value={formData.dailyStudyMinutesGoal}
                        onChange={(e) =>
                          setFormData({ ...formData, dailyStudyMinutesGoal: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* 2. ACADEMIC LEDGER (4-Column Ruled Newspaper Grid, Serif Numbers, No Colorful Icons) */}
          <section className="space-y-2">
            <h3 className="text-xs uppercase tracking-widest font-semibold text-[#1C1917]">
              <span className="text-[#991B1B] mr-1">*</span>
              SỔ CÁI HỌC THUẬT • ACADEMIC LEDGER
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#1C1917] bg-[#F4EFE6] divide-y sm:divide-y-0 sm:divide-x divide-[#1C1917] rounded-none">
              <div className="p-3.5 text-left">
                <div className="text-[10px] uppercase tracking-widest font-semibold text-[#57534E]">
                  Chuỗi ngày học
                </div>
                <div className="font-serif font-black text-2xl sm:text-3xl text-[#1C1917] tabular-nums mt-1 leading-none">
                  {realStreak}
                </div>
                <div className="font-mono text-[10px] text-[#57534E] mt-1.5">
                  Kỷ lục: {Math.max(bestStreak, realStreak)} ngày
                </div>
              </div>

              <div className="p-3.5 text-left border-l border-[#1C1917] sm:border-l-0">
                <div className="text-[10px] uppercase tracking-widest font-semibold text-[#57534E]">
                  Từ vựng đã thuộc
                </div>
                <div className="font-serif font-black text-2xl sm:text-3xl text-[#1C1917] tabular-nums mt-1 leading-none">
                  {totalUniqueMasteredWords}
                </div>
                <div className="font-mono text-[10px] text-[#57534E] mt-1.5">
                  Kho từ học thuật
                </div>
              </div>

              <div className="p-3.5 text-left">
                <div className="text-[10px] uppercase tracking-widest font-semibold text-[#57534E]">
                  Cấu trúc 8.0+
                </div>
                <div className="font-serif font-black text-2xl sm:text-3xl text-[#991B1B] tabular-nums mt-1 leading-none">
                  {localSummary.pdfStructuresLearnedCount}/77
                </div>
                <div className="font-mono text-[10px] text-[#57534E] mt-1.5">
                  Quy chuẩn hành văn
                </div>
              </div>

              <div className="p-3.5 text-left border-l border-[#1C1917] sm:border-l-0">
                <div className="text-[10px] uppercase tracking-widest font-semibold text-[#57534E]">
                  Lộ trình 60 ngày
                </div>
                <div className="font-serif font-black text-2xl sm:text-3xl text-[#1C1917] tabular-nums mt-1 leading-none">
                  {localSummary.challengeCompletedDaysCount}/60
                </div>
                <div className="font-mono text-[10px] text-[#57534E] mt-1.5">
                  Kỳ xuất bản hoàn tất
                </div>
              </div>
            </div>
          </section>

          {/* 3. ARCHIVAL DOSSIER CARDS (* PERSONAL DOSSIER & * LEARNING OBJECTIVES) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Personal Dossier */}
            <div className="border border-[#1C1917] bg-[#F4EFE6] p-4 rounded-none space-y-2.5">
              <div className="border-b border-[#1C1917] pb-2">
                <span className="text-xs uppercase tracking-widest font-semibold text-[#1C1917]">
                  <span className="text-[#991B1B] mr-1">*</span>
                  PERSONAL DOSSIER • HỒ SƠ
                </span>
              </div>
              <div className="text-xs divide-y divide-dotted divide-[#1C1917]/40">
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Email</span>
                  <span className="font-mono font-medium text-[#1C1917] truncate max-w-[180px]">
                    {formData.email.trim() || '—'}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Địa điểm</span>
                  <span className="font-medium text-[#1C1917] truncate max-w-[180px]">
                    {formData.location.trim() || '—'}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Ngày sinh</span>
                  <span className="font-mono font-medium text-[#1C1917] tabular-nums">
                    {formData.dob.trim() || '—'}
                  </span>
                </div>
                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Giới tính</span>
                  <span className="font-medium text-[#1C1917]">
                    {formData.gender.trim() || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Learning Objectives */}
            <div className="border border-[#1C1917] bg-[#F4EFE6] p-4 rounded-none space-y-2.5">
              <div className="border-b border-[#1C1917] pb-2">
                <span className="text-xs uppercase tracking-widest font-semibold text-[#1C1917]">
                  <span className="text-[#991B1B] mr-1">*</span>
                  LEARNING OBJECTIVES • MỤC TIÊU
                </span>
              </div>
              <div className="text-xs divide-y divide-dotted divide-[#1C1917]/40">
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Đối tượng</span>
                  <span className="font-medium text-[#1C1917] truncate max-w-[180px]">
                    {formData.studentCategory.trim() || '—'}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Kỳ thi</span>
                  <span className="font-medium text-[#1C1917]">
                    {formData.examTarget}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Mục tiêu phiên</span>
                  <span className="font-mono font-bold text-[#1C1917] tabular-nums">
                    {formData.wordsPerSessionGoal} từ
                  </span>
                </div>
                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="text-[#57534E]">Thời lượng / ngày</span>
                  <span className="font-mono font-bold text-[#1C1917] tabular-nums">
                    {formData.dailyStudyMinutesGoal} phút
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 4. UNIFIED ARCHIVE & TELEGRAPH SYNC (* ARCHIVE & TELEGRAPH SYNC) */}
          <section className="border border-[#1C1917] bg-[#EAE2D1] p-4 sm:p-5 rounded-none space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C1917] pb-2.5">
              <span className="text-xs uppercase tracking-widest font-semibold text-[#1C1917]">
                <span className="text-[#991B1B] mr-1">*</span>
                ARCHIVE &amp; TELEGRAPH SYNC • SAO LƯU &amp; ĐỒNG BỘ
              </span>
              <span
                className={`font-mono text-[11px] font-bold px-2 py-0.5 border border-[#1C1917] rounded-none ${
                  isCloudTrulySynced
                    ? 'bg-[#F4EFE6] text-[#1C1917]'
                    : 'bg-[#F4EFE6] text-[#991B1B]'
                }`}
              >
                {repoSnapshot.syncStatus === 'syncing'
                  ? 'Đang đồng bộ...'
                  : isCloudTrulySynced
                    ? 'Đã đồng bộ'
                    : 'Đã lưu trên máy (Chờ đồng bộ)'}
              </span>
            </div>

            {/* Manual JSON Backup & Restore Controls */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
                <span>
                  Hồ sơ trên máy:{' '}
                  <strong className="text-[#1C1917] font-mono">
                    {localSummary.completedSessionsCount}
                  </strong>{' '}
                  phiên ·{' '}
                  <strong className="text-[#1C1917] font-mono">
                    {localSummary.wordProgressCount}
                  </strong>{' '}
                  từ SRS ·{' '}
                  <strong className="text-[#1C1917] font-mono">
                    {localSummary.challengeWritingDraftsCount}
                  </strong>{' '}
                  bản nháp
                </span>
                {lastBackup && (
                  <span className="font-mono text-[10px] text-[#1C1917]">
                    {lastBackup.checksum}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="w-full py-2.5 px-3 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>TẢI SAO LƯU (.JSON)</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-none bg-[#F4EFE6] hover:bg-[#DDD3BE] text-[#1C1917] border border-[#1C1917] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                >
                  <Upload className="w-3.5 h-3.5 text-[#991B1B] shrink-0" />
                  <span>KHÔI PHỤC TỪ FILE (.JSON)</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleSelectBackupFile}
                  className="hidden"
                />
              </div>

              {backupNotice && (
                <div className="p-2.5 rounded-none border border-[#1C1917] bg-[#F4EFE6] text-[11px] text-[#1C1917] flex items-start gap-2">
                  {backupNotice.type === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1C1917]" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#991B1B]" />
                  )}
                  <div className="flex-1 leading-relaxed font-medium">{backupNotice.text}</div>
                </div>
              )}

              {inspectedFile && (
                <div className="p-3 bg-[#F4EFE6] border border-[#1C1917] rounded-none space-y-2.5">
                  <div className="flex items-center justify-between border-b border-dotted border-[#1C1917]/50 pb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FileCheck2 className="w-3.5 h-3.5 text-[#991B1B] shrink-0" />
                      <span className="font-bold text-[#1C1917] text-[11px] truncate">
                        {inspectedFile.fileName}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[#57534E] shrink-0">
                      {inspectedFile.payload.checksum}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-[#1C1917] border border-[#1C1917] text-[11px] bg-[#EAE2D1]">
                    <div className="p-2 text-center">
                      <span className="block text-[10px] uppercase text-[#57534E]">Phiên</span>
                      <span className="font-mono font-bold text-[#1C1917]">
                        {inspectedFile.payload.summary.completedSessionsCount}
                      </span>
                    </div>
                    <div className="p-2 text-center">
                      <span className="block text-[10px] uppercase text-[#57534E]">Từ SRS</span>
                      <span className="font-mono font-bold text-[#1C1917]">
                        {inspectedFile.payload.summary.wordProgressCount}
                      </span>
                    </div>
                    <div className="p-2 text-center">
                      <span className="block text-[10px] uppercase text-[#57534E]">Bản nháp</span>
                      <span className="font-mono font-bold text-[#991B1B]">
                        {inspectedFile.payload.summary.challengeWritingDraftsCount}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleConfirmRestore('merge')}
                      className="py-1.5 px-2 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] font-semibold uppercase tracking-wider text-[11px] cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                    >
                      Hợp nhất an toàn
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmRestore('overwrite')}
                      className="py-1.5 px-2 rounded-none bg-[#F4EFE6] hover:bg-[#EAE2D1] text-[#1C1917] border border-[#1C1917] font-semibold uppercase tracking-wider text-[11px] cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                    >
                      Ghi đè
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedFile(null)}
                      className="py-1.5 px-2 rounded-none bg-[#EAE2D1] hover:bg-[#DDD3BE] text-[#57534E] border border-[#1C1917] font-semibold uppercase tracking-wider text-[11px] cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )}

              {canRollback && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleRollbackRestore}
                    className="text-[11px] font-semibold text-[#57534E] hover:text-[#991B1B] underline flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Hoàn tác lần khôi phục vừa rồi</span>
                  </button>
                </div>
              )}
            </div>

            {/* Divider between JSON Backup & Cloud 2-Way Sync */}
            <div className="border-t border-dotted border-[#1C1917]/50 pt-3 space-y-2.5">
              {repoSnapshot.configStatus.securityWarning && (
                <div className="p-2.5 rounded-none bg-[#F4EFE6] border border-[#991B1B] text-[#991B1B] text-[11px] flex items-start gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">
                    {repoSnapshot.configStatus.securityWarning}
                  </div>
                </div>
              )}

              {repoSnapshot.configStatus.isConfigured ? (
                repoSnapshot.authState === 'authenticated' && repoSnapshot.user ? (
                  <div className="p-3 bg-[#F4EFE6] border border-[#1C1917] rounded-none flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-none ${
                            isCloudTrulySynced ? 'bg-[#1C1917]' : 'bg-[#991B1B]'
                          }`}
                        />
                        <span className="font-mono text-xs font-bold text-[#1C1917] truncate">
                          {repoSnapshot.user.email}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#57534E]">
                        {repoSnapshot.lastSyncReport
                          ? `Đồng bộ gần nhất: ${repoSnapshot.lastSyncReport.syncedAtLocal}`
                          : 'Tự động đối chiếu mốc thời gian updated_at'}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={authBusy || repoSnapshot.syncStatus === 'syncing'}
                      onClick={handleSyncAllWithCloud}
                      className="py-2 px-3.5 rounded-none bg-[#1C1917] hover:bg-[#991B1B] disabled:opacity-60 text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          authBusy || repoSnapshot.syncStatus === 'syncing' ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {repoSnapshot.syncStatus === 'syncing' ? 'ĐANG ĐỒNG BỘ...' : 'ĐỒNG BỘ CLOUD'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-[#F4EFE6] border border-[#1C1917] rounded-none space-y-2.5">
                    <div className="grid grid-cols-2 border border-[#1C1917]">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('signin');
                          setAuthNotice(null);
                        }}
                        className={`py-1.5 rounded-none text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                          authMode === 'signin'
                            ? 'bg-[#991B1B] text-[#F4EFE6]'
                            : 'bg-[#EAE2D1] text-[#1C1917]'
                        }`}
                      >
                        Đăng nhập Cloud
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('signup');
                          setAuthNotice(null);
                        }}
                        className={`py-1.5 rounded-none text-xs font-semibold uppercase tracking-wider border-l border-[#1C1917] cursor-pointer ${
                          authMode === 'signup'
                            ? 'bg-[#991B1B] text-[#F4EFE6]'
                            : 'bg-[#EAE2D1] text-[#1C1917]'
                        }`}
                      >
                        Tạo tài khoản
                      </button>
                    </div>

                    <form onSubmit={handleEmailAuthSubmit} className="space-y-2">
                      <input
                        type="email"
                        required
                        placeholder="Email tài khoản..."
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Mật khẩu (tối thiểu 6 ký tự)..."
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-xs text-[#1C1917] focus:outline-none focus:border-[#991B1B]"
                      />
                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <button
                          type="submit"
                          disabled={authBusy}
                          className="w-full py-2 px-3 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] disabled:opacity-60 text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                        >
                          <LogIn className="w-3.5 h-3.5 shrink-0" />
                          <span>{authBusy ? 'ĐANG XỬ LÝ...' : 'XÁC NHẬN'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={handleGoogleSignIn}
                          className="w-full py-2 px-3 rounded-none bg-[#EAE2D1] hover:bg-[#DDD3BE] disabled:opacity-60 text-[#1C1917] border border-[#1C1917] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                        >
                          <GoogleColorIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>GOOGLE</span>
                        </button>
                      </div>
                    </form>
                  </div>
                )
              ) : (
                <div className="p-2.5 rounded-none bg-[#F4EFE6] border border-[#1C1917] text-[11px] text-[#57534E]">
                  Đã lưu trên máy (Chờ đồng bộ) — Toàn bộ bài viết nháp và tiến độ đang được bảo toàn trực tiếp trong bộ nhớ trình duyệt.
                </div>
              )}

              {authNotice && (
                <div className="p-2.5 rounded-none border border-[#1C1917] bg-[#F4EFE6] text-[11px] text-[#1C1917] flex items-start gap-2">
                  {authNotice.type === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1C1917]" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#991B1B]" />
                  )}
                  <div className="flex-1 leading-relaxed font-medium">{authNotice.text}</div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsContentImporterOpen(true)}
                className="w-full py-2 px-3 rounded-none bg-[#F4EFE6] hover:bg-[#DDD3BE] text-[#1C1917] border border-[#1C1917] text-[11px] font-semibold uppercase tracking-widest inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
              >
                <Plus className="w-3.5 h-3.5 text-[#991B1B]" />
                <span>NẠP / MỞ RỘNG TƯ LIỆU HỌC TẬP</span>
              </button>
            </div>
          </section>

          {/* 5. ROYAL ACADEMY FELLOWSHIP CERTIFICATE (Double Ink Border, Zero Shadow) */}
          <section className="border-4 border-double border-[#1C1917] bg-[#F4EFE6] px-4 py-3.5 rounded-none flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-[#991B1B]">
                <span className="mr-1">*</span>
                ROYAL ACADEMY • LIFETIME FELLOW
              </div>
              <div className="font-serif font-black text-base text-[#1C1917] truncate">
                {displayName.toUpperCase()}
              </div>
              <div className="font-mono text-[10px] text-[#57534E]">
                No. 0000-8899 • Toàn quyền kho học thuật trọn đời
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-none bg-[#991B1B] text-[#F4EFE6] border border-[#1C1917] text-[10px] font-semibold uppercase tracking-widest shrink-0">
              TRỌN ĐỜI
            </span>
          </section>
        </div>

        {/* FLAT EDITORIAL FOOTER ACTIONS */}
        <div className="px-5 py-3.5 bg-[#EAE2D1] border-t border-[#1C1917] shrink-0">
          {isEditing ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCancelEdit}
                className="w-full py-2.5 rounded-none bg-[#F4EFE6] hover:bg-[#DDD3BE] border border-[#1C1917] text-[#1C1917] text-xs font-semibold uppercase tracking-widest cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
              >
                HỦY CHỈNH SỬA
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2.5 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
              >
                <Save className="w-3.5 h-3.5" />
                <span>LƯU THAY ĐỔI</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-none bg-[#F4EFE6] hover:bg-[#DDD3BE] border border-[#1C1917] text-[#1C1917] text-xs font-semibold uppercase tracking-widest cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
              >
                ĐÓNG HỒ SƠ
              </button>
              <button
                type="button"
                onClick={handleSignOutCloud}
                className="w-full py-2.5 rounded-none bg-[#1C1917] hover:bg-[#991B1B] text-[#F4EFE6] border border-[#1C1917] text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ĐĂNG XUẤT</span>
              </button>
            </div>
          )}
        </div>
      </motion.div>

      <ContentImporterModal
        isOpen={isContentImporterOpen}
        onClose={() => setIsContentImporterOpen(false)}
        defaultTab="vocab"
      />
    </div>
  );
};
