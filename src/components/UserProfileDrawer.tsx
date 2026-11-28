import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  User,
  Mail,
  MapPin,
  Calendar,
  Award,
  CheckCircle2,
  Edit3,
  Save,
  Camera,
  Target,
  Clock,
  BookOpen,
  Download,
  Upload,
  Database,
  FileCheck2,
  AlertTriangle,
  RotateCcw,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  Crown,
  Flame,
  GraduationCap,
  Compass,
  ArrowRight,
  Plus
} from 'lucide-react';
import { MascotPose } from './MascotDisplay';
import { ContentImporterModal } from './ContentImporterModal';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import {
  BritishTowerEngraving,
  CrimsonWaxSeal,
  EditorialQuillInkwell,
  GoogleColorIcon,
  ParchmentCornerFiligree
} from './EditorialAccents';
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
  if (level >= 4) return 'Phóng Viên Chuyên Trách';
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
    profileCompletionPercent,
    totalUniqueMasteredWords,
    totalUniqueWordsInDatabase,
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

  // Collapsible Accordions (default collapsed)
  const [isBackupExpanded, setIsBackupExpanded] = useState<boolean>(false);
  const [isCloudExpanded, setIsCloudExpanded] = useState<boolean>(false);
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
        text: `Đã tải file "${fileName}" về máy thành công! Dữ liệu trên trình duyệt được giữ nguyên 100%.`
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
          text: `Đã kiểm tra file "${file.name}" — Cấu trúc dữ liệu hợp lệ 100%. Xem bảng đối chiếu bên dưới.`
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
  const levelNum = userLevel || 1;
  const pressRole = getPressRoleByLevel(levelNum);

  const vocabPercent =
    totalUniqueWordsInDatabase > 0
      ? Math.min(100, Math.round((totalUniqueMasteredWords / totalUniqueWordsInDatabase) * 100))
      : 0;
  const structuresPercent = Math.min(
    100,
    Math.round((localSummary.pdfStructuresLearnedCount / 77) * 100)
  );
  const challengePercent = Math.min(
    100,
    Math.round((localSummary.challengeCompletedDaysCount / 60) * 100)
  );
  const streakPercent = Math.min(100, Math.round((realStreak / Math.max(7, bestStreak || 7)) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-[#1C1917]/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 26, stiffness: 230 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#F4EBDA] border-l border-[#3B2F22] shadow-[-12px_0_38px_rgba(24,18,12,0.45)] flex flex-col text-[#1C1917] overflow-hidden"
      >
        {/* TOP DARK CHARCOAL PRESS CREDENTIALS HEADER BAR */}
        <div className="bg-[#1C1917] text-[#F4EBDA] px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.18em]">
            <span className="inline-block w-2.5 h-2.5 bg-[#9E2422] rounded-[1px]" />
            <span>THẺ NHÀ BÁO • PRESS CREDENTIALS</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ"
            className="p-1 text-[#D8CBB6] hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SCROLLABLE PARCHMENT BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-gradient-to-b from-[#F5ECDB] via-[#F2E7D2] to-[#ECDFC7]">
          {/* 1. HERO PRESS CREDENTIALS CARD */}
          <section className="relative rounded-xl border border-[#C6B392] bg-[#FAF4E6] p-1.5 shadow-[0_6px_22px_rgba(72,54,34,0.12)] overflow-hidden">
            <div className="relative rounded-[9px] border border-[#C9B89A] bg-gradient-to-br from-[#FCF7EC] via-[#F7EEDB] to-[#EFE1C6] p-5 sm:p-6 overflow-hidden">
              {/* Ornamental Corner Filigree */}
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute top-1.5 left-1.5" />
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute top-1.5 right-1.5 rotate-90" />
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute bottom-1.5 left-1.5 -rotate-90" />
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute bottom-1.5 right-1.5 rotate-180" />

              {/* Subtle Architectural Etching + Sepia Quill & Inkwell on Right Edge */}
              <div className="hidden sm:block absolute right-14 top-2 w-28 h-40 opacity-15 pointer-events-none">
                <BritishTowerEngraving className="w-full h-full" />
              </div>
              <div className="hidden sm:block absolute -right-2 -bottom-2 w-24 h-32 opacity-90 pointer-events-none">
                <EditorialQuillInkwell className="w-full h-full" />
              </div>

              <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
                {/* LEFT FOCAL POINT: ENLARGED VINTAGE-FRAMED PORTRAIT + CRIMSON WAX SEAL */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker((prev) => !prev)}
                    className="group relative block p-1.5 rounded-lg border border-[#B9A483] bg-[#F5EBDA] shadow-[0_6px_18px_rgba(72,54,34,0.16)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#9E2422]/40"
                    title="Đổi chân dung học thuật"
                  >
                    <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-md border border-[#C9B89A] overflow-hidden bg-[#FAF4E6]">
                      <img
                        src={avatarSrc}
                        alt={displayName}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover scale-[1.1] mix-blend-multiply block"
                      />
                      <div className="absolute inset-0 bg-[#1C1917]/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[#FAF4E6] gap-1">
                        <Camera className="w-5 h-5" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">
                          Đổi chân dung
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Brass Level Ribbon Badge (Top-Left) */}
                  <span
                    translate="no"
                    className="notranslate absolute -top-2.5 -left-2.5 px-2.5 py-0.5 rounded bg-gradient-to-r from-[#A67C37] to-[#8C6426] text-[#FAF4E6] border border-[#F5E7C8] shadow-sm text-[11px] font-bold tracking-wider tabular-nums whitespace-nowrap"
                  >
                    {`Lv.${levelNum}`}
                  </span>

                  {/* Tactile Crimson Wax Seal ("M") on Bottom-Right Corner */}
                  <div className="absolute -bottom-3 -right-3 w-12 h-12 sm:w-13 sm:h-13">
                    <CrimsonWaxSeal className="w-full h-full" letter="M" />
                  </div>
                </div>

                {/* CENTER / RIGHT IDENTITY BLOCK */}
                <div className="flex-1 min-w-0 text-center sm:text-left sm:pr-14 space-y-3">
                  {/* Role & Band Badges */}
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#9E2422]/10 border border-[#9E2422]/30 text-[#9E2422] text-[10px] font-bold uppercase tracking-wider">
                      {formData.pressTitle?.trim() || pressRole}
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-[#EFE3CC] border border-[#C9B89A] text-[#5C4B38] text-[10px] font-bold uppercase tracking-wider">
                      {formData.targetBand || 'BAND 8.0+'}
                    </span>
                  </div>

                  {/* Prominent Serif Display Name */}
                  <div>
                    <h2 className="font-serif font-black text-2xl sm:text-[28px] text-[#1C1917] leading-tight tracking-tight truncate">
                      {displayName}
                    </h2>
                    <p className="font-serif italic text-xs text-[#6B5B47] mt-0.5">
                      {formData.bio?.trim() || '— Better Me. Everyday. —'}
                    </p>
                  </div>

                  {/* Compact Key Metrics & Profile Completion Bar */}
                  <div className="space-y-1.5 max-w-sm mx-auto sm:mx-0">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#5E4E3B]">
                      <span>Hồ sơ học thuật</span>
                      <span className="font-bold text-[#9E2422] tabular-nums">
                        {profileCompletionPercent}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#E5D6BA] overflow-hidden border border-[#C9B89A]/60">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#A67C37] to-[#9E2422] transition-all duration-500"
                        style={{ width: `${profileCompletionPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Primary Action Button */}
                  <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          handleSave();
                        } else {
                          setIsEditing(true);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#9E2422] hover:bg-[#821C1A] text-[#FAF4E6] text-xs font-bold tracking-wide shadow-[0_3px_10px_rgba(122,24,22,0.22)] inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {isEditing ? (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          <span>Lưu hồ sơ</span>
                        </>
                      ) : (
                        <>
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Chỉnh sửa hồ sơ</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>

                    {isEditing && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-3.5 py-2 rounded-lg border border-[#C9B89A] bg-[#FAF4E6] hover:bg-[#EFE2C8] text-[#5C4B38] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* AVATAR PORTRAIT PICKER PANEL */}
          <AnimatePresence>
            {showAvatarPicker && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-4 shadow-[0_4px_14px_rgba(72,54,34,0.1)] space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#E2D4BA] pb-2">
                  <span className="font-serif text-sm font-bold text-[#1C1917]">
                    Chọn Ấn Bản Chân Dung Học Thuật
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker(false)}
                    className="text-xs font-semibold text-[#9E2422] hover:underline cursor-pointer"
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
                        className={`p-1.5 rounded-lg border flex flex-col items-center transition-all cursor-pointer ${
                          selected
                            ? 'border-[#9E2422] bg-[#F5E4DC] shadow-xs'
                            : 'border-[#D4C3A3] bg-[#F6EEDC] hover:border-[#9E2422]/60'
                        }`}
                        title={item.label}
                      >
                        <div className="w-12 h-12 rounded border border-[#C9B89A] overflow-hidden bg-[#FAF4E6]">
                          <img
                            src={item.src}
                            alt={item.label}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover scale-[1.1] mix-blend-multiply block"
                          />
                        </div>
                        <span className="text-[10px] font-medium text-[#3B2E22] truncate w-full text-center mt-1">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 2. COLLAPSIBLE EDIT PROFILE FORM PANEL (ONLY WHEN EDITING) */}
          <AnimatePresence initial={false}>
            {isEditing && (
              <motion.section
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="rounded-xl border border-[#9E2422]/45 bg-[#FAF4E6] p-5 shadow-[0_4px_14px_rgba(72,54,34,0.08)] space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-[#E2D4BA] pb-2.5">
                    <h3 className="font-serif font-bold text-base text-[#1C1917] flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-[#9E2422]" />
                      <span>Cập nhật thông tin &amp; mục tiêu</span>
                    </h3>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="px-3 py-1.5 rounded-md bg-[#9E2422] hover:bg-[#821C1A] text-[#FAF4E6] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Lưu thay đổi</span>
                    </button>
                  </div>

                  {/* Personal Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Họ và tên</label>
                      <input
                        type="text"
                        placeholder="Nhập họ và tên..."
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Email liên hệ</label>
                      <input
                        type="email"
                        placeholder="hocvien@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Giới tính</label>
                      <select
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      >
                        <option value="">-- Chọn --</option>
                        <option value="Nam">Nam</option>
                        <option value="Nữ">Nữ</option>
                        <option value="Khác">Khác</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Ngày sinh</label>
                      <input
                        type="text"
                        placeholder="DD/MM/YYYY"
                        value={formData.dob}
                        onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Địa điểm</label>
                      <input
                        type="text"
                        placeholder="Tỉnh / Thành phố"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                  </div>

                  {/* Press Card Title & Bio */}
                  <div className="pt-2 border-t border-[#E2D4BA] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Chức danh Thẻ Báo Chí</label>
                      <input
                        type="text"
                        placeholder={pressRole}
                        value={formData.pressTitle || ''}
                        onChange={(e) => setFormData({ ...formData, pressTitle: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Châm ngôn / Tiểu sử ngắn</label>
                      <input
                        type="text"
                        placeholder="Better Me. Everyday."
                        value={formData.bio || ''}
                        onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                  </div>

                  {/* Learning Goal Fields */}
                  <div className="pt-2 border-t border-[#E2D4BA] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Phân loại người học</label>
                      <select
                        value={formData.studentCategory}
                        onChange={(e) => setFormData({ ...formData, studentCategory: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      >
                        <option value="">-- Chọn phân loại --</option>
                        <option value="Sinh viên Đại học">Sinh viên Đại học</option>
                        <option value="Học sinh THPT">Học sinh THPT</option>
                        <option value="Người đi làm">Người đi làm</option>
                        <option value="Giảng viên / Luyện thi">Giảng viên / Luyện thi</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Mục tiêu bài thi</label>
                      <select
                        value={formData.examTarget}
                        onChange={(e) => setFormData({ ...formData, examTarget: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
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
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Mức điểm mục tiêu</label>
                      <select
                        value={formData.targetBand}
                        onChange={(e) => setFormData({ ...formData, targetBand: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs font-bold text-[#9E2422] focus:outline-none focus:border-[#9E2422]"
                      >
                        <option value="BAND 7.0+">BAND 7.0+</option>
                        <option value="BAND 7.5+">BAND 7.5+</option>
                        <option value="BAND 8.0+">BAND 8.0+</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Từ học / phiên</label>
                      <input
                        type="number"
                        min="5"
                        max="50"
                        value={formData.wordsPerSessionGoal}
                        onChange={(e) =>
                          setFormData({ ...formData, wordsPerSessionGoal: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E4E3B]">Phút học / ngày</label>
                      <input
                        type="number"
                        min="15"
                        max="180"
                        value={formData.dailyStudyMinutesGoal}
                        onChange={(e) =>
                          setFormData({ ...formData, dailyStudyMinutesGoal: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                      />
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* 3. VISUAL ACHIEVEMENTS & ACADEMIC PROGRESS EMBLEMS */}
          <section className="space-y-2.5">
            <h3 className="font-serif font-bold text-sm uppercase tracking-[0.12em] text-[#5E4E3B] px-0.5">
              Dấu Ấn Học Thuật &amp; Tiến Độ
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Streak Emblem */}
              <div className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-3.5 space-y-2 shadow-[0_2px_8px_rgba(72,54,34,0.06)]">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#9E2422]/10 border border-[#9E2422]/25 flex items-center justify-center text-[#9E2422]">
                    <Flame className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold text-[#7A6955]">
                    Max {bestStreak}
                  </span>
                </div>
                <div>
                  <div className="font-serif font-black text-xl text-[#1C1917] tabular-nums leading-none">
                    {realStreak} ngày
                  </div>
                  <div className="text-[11px] text-[#635544] mt-1">Chuỗi học tập</div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#E5D6BA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#9E2422]"
                    style={{ width: `${Math.max(realStreak > 0 ? 15 : 0, streakPercent)}%` }}
                  />
                </div>
              </div>

              {/* Mastered Vocab Emblem */}
              <div className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-3.5 space-y-2 shadow-[0_2px_8px_rgba(72,54,34,0.06)]">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#A67C37]/15 border border-[#A67C37]/30 flex items-center justify-center text-[#8C6426]">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold text-[#7A6955] tabular-nums">
                    {vocabPercent}%
                  </span>
                </div>
                <div>
                  <div className="font-serif font-black text-xl text-[#1C1917] tabular-nums leading-none">
                    {totalUniqueMasteredWords}
                  </div>
                  <div className="text-[11px] text-[#635544] mt-1">Từ đã thuộc</div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#E5D6BA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A67C37]"
                    style={{ width: `${vocabPercent}%` }}
                  />
                </div>
              </div>

              {/* 77 Academic Structures Emblem */}
              <div className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-3.5 space-y-2 shadow-[0_2px_8px_rgba(72,54,34,0.06)]">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#2E5A36]/12 border border-[#2E5A36]/25 flex items-center justify-center text-[#2E5A36]">
                    <Award className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold text-[#7A6955] tabular-nums">
                    {structuresPercent}%
                  </span>
                </div>
                <div>
                  <div className="font-serif font-black text-xl text-[#1C1917] tabular-nums leading-none">
                    {localSummary.pdfStructuresLearnedCount}/77
                  </div>
                  <div className="text-[11px] text-[#635544] mt-1">Cấu trúc 8.0+</div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#E5D6BA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2E5A36]"
                    style={{ width: `${structuresPercent}%` }}
                  />
                </div>
              </div>

              {/* 60-Day Journey Emblem */}
              <div className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-3.5 space-y-2 shadow-[0_2px_8px_rgba(72,54,34,0.06)]">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-[#9E2422]/10 border border-[#9E2422]/25 flex items-center justify-center text-[#9E2422]">
                    <Compass className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold text-[#7A6955] tabular-nums">
                    {challengePercent}%
                  </span>
                </div>
                <div>
                  <div className="font-serif font-black text-xl text-[#1C1917] tabular-nums leading-none">
                    {localSummary.challengeCompletedDaysCount}/60
                  </div>
                  <div className="text-[11px] text-[#635544] mt-1">Kỳ 60 ngày</div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#E5D6BA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#A67C37]"
                    style={{ width: `${challengePercent}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 4. COMPACT SCANNABLE EDITORIAL INFO CARDS */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Personal Details Card */}
            <div className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-4 space-y-3 shadow-[0_2px_8px_rgba(72,54,34,0.05)]">
              <div className="flex items-center gap-2 border-b border-[#E2D4BA] pb-2">
                <User className="w-3.5 h-3.5 text-[#9E2422]" />
                <span className="font-serif font-bold text-sm text-[#1C1917]">
                  Thông tin cá nhân
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#9B876C]" />
                    Email
                  </span>
                  <span className="font-medium text-[#1C1917] truncate max-w-[170px]">
                    {formData.email.trim() || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#9B876C]" />
                    Địa điểm
                  </span>
                  <span className="font-medium text-[#1C1917] truncate max-w-[170px]">
                    {formData.location.trim() || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#9B876C]" />
                    Ngày sinh
                  </span>
                  <span className="font-medium text-[#1C1917] tabular-nums">
                    {formData.dob.trim() || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#9B876C]" />
                    Giới tính
                  </span>
                  <span className="font-medium text-[#1C1917]">
                    {formData.gender.trim() || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Learning Targets Card */}
            <div className="rounded-xl border border-[#C9B89A] bg-[#FAF4E6] p-4 space-y-3 shadow-[0_2px_8px_rgba(72,54,34,0.05)]">
              <div className="flex items-center gap-2 border-b border-[#E2D4BA] pb-2">
                <Target className="w-3.5 h-3.5 text-[#9E2422]" />
                <span className="font-serif font-bold text-sm text-[#1C1917]">
                  Mục tiêu học tập
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#9B876C]" />
                    Đối tượng
                  </span>
                  <span className="font-medium text-[#1C1917] truncate max-w-[170px]">
                    {formData.studentCategory.trim() || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#9B876C]" />
                    Kỳ thi
                  </span>
                  <span className="font-medium text-[#1C1917]">
                    {formData.examTarget}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#9B876C]" />
                    Mục tiêu phiên
                  </span>
                  <span className="font-bold text-[#1C1917] tabular-nums">
                    {formData.wordsPerSessionGoal} từ
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6B5B47] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#9B876C]" />
                    Mỗi ngày
                  </span>
                  <span className="font-bold text-[#1C1917] tabular-nums">
                    {formData.dailyStudyMinutesGoal} phút
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 5. CONTENT IMPORTER + BACKUP & CLOUD ACCORDIONS */}
          <section className="space-y-3">
            {/* Content Importer Button */}
            <button
              type="button"
              onClick={() => setIsContentImporterOpen(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FAF4E6] hover:bg-[#F3E7CF] text-[#9E2422] border border-[#9E2422]/45 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-[0_1px_5px_rgba(72,54,34,0.05)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nạp / Mở rộng dữ liệu học tập</span>
            </button>

            {/* Backup & Restore Accordion */}
            <div className="rounded-xl bg-[#FAF4E6] border border-[#C9B89A] text-xs overflow-hidden shadow-[0_2px_8px_rgba(72,54,34,0.05)]">
              <button
                type="button"
                onClick={() => setIsBackupExpanded((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#F3E8D2] transition-colors cursor-pointer"
              >
                <div className="font-serif font-bold text-sm text-[#1C1917] flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#9E2422] shrink-0" />
                  <span>Sao lưu &amp; Bảo toàn dữ liệu (.JSON)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#2E5A36]">
                    {lastBackup ? 'Đã sao lưu' : 'Sẵn sàng'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6B5B47] transition-transform duration-200 ${
                      isBackupExpanded ? 'rotate-180 text-[#9E2422]' : ''
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isBackupExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-3 border-t border-[#E2D4BA] space-y-3">
                      <div className="grid grid-cols-5 divide-x divide-[#D8C9AE] border border-[#D4C3A3] bg-[#F5ECDB] rounded-lg text-center">
                        <div className="py-2 px-1">
                          <div className="font-mono tabular-nums font-bold text-xs text-[#1C1917]">
                            {localSummary.completedSessionsCount}
                          </div>
                          <div className="text-[10px] text-[#6B5B47] truncate">Phiên</div>
                        </div>
                        <div className="py-2 px-1">
                          <div className="font-mono tabular-nums font-bold text-xs text-[#1C1917]">
                            {localSummary.wordProgressCount}
                          </div>
                          <div className="text-[10px] text-[#6B5B47] truncate">Từ SRS</div>
                        </div>
                        <div className="py-2 px-1 bg-[#9E2422]/8">
                          <div className="font-mono tabular-nums font-bold text-xs text-[#9E2422]">
                            {localSummary.pdfStructuresLearnedCount}/77
                          </div>
                          <div className="text-[10px] text-[#9E2422] font-semibold truncate">
                            Cấu trúc
                          </div>
                        </div>
                        <div className="py-2 px-1">
                          <div className="font-mono tabular-nums font-bold text-xs text-[#1C1917]">
                            {localSummary.challengeCompletedDaysCount}/60
                          </div>
                          <div className="text-[10px] text-[#6B5B47] truncate">60 ngày</div>
                        </div>
                        <div className="py-2 px-1">
                          <div className="font-mono tabular-nums font-bold text-xs text-[#1C1917]">
                            {localSummary.mistakesCount}
                          </div>
                          <div className="text-[10px] text-[#6B5B47] truncate">Lỗi sai</div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B5B47]">
                        <span>
                          Đã lưu: <strong className="text-[#1C1917]">{localSummary.pdfStructuresSavedCount}</strong> cấu trúc
                          {' · '}
                          Ghi chú: <strong className="text-[#1C1917]">{localSummary.pdfStructuresNotesCount}</strong> câu
                        </span>
                        {lastBackup && (
                          <span className="font-mono text-[#2E5A36]">{lastBackup.checksum}</span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleExportBackup}
                          className="w-full py-2 px-3 rounded-lg bg-[#9E2422] hover:bg-[#821C1A] text-[#FAF4E6] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" />
                          <span>Tải sao lưu (.JSON)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full py-2 px-3 rounded-lg bg-[#F5ECDB] hover:bg-[#EBDDCA] text-[#1C1917] border border-[#C9B89A] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#9E2422] shrink-0" />
                          <span>Khôi phục từ file</span>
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
                        <div
                          className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                            backupNotice.type === 'success'
                              ? 'bg-[#E6EFE4] border-[#2E5A36]/40 text-[#2E5A36]'
                              : backupNotice.type === 'error'
                                ? 'bg-[#F8E2DD] border-[#9E2422]/40 text-[#9E2422]'
                                : 'bg-[#F5ECDB] border-[#C9B89A] text-[#1C1917]'
                          }`}
                        >
                          {backupNotice.type === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2E5A36]" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 leading-relaxed font-medium">{backupNotice.text}</div>
                        </div>
                      )}

                      {inspectedFile && (
                        <div className="p-3 bg-[#F5ECDB] border border-[#C9B89A] rounded-lg space-y-2.5">
                          <div className="flex items-center justify-between border-b border-[#D8C9AE] pb-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <FileCheck2 className="w-3.5 h-3.5 text-[#2E5A36] shrink-0" />
                              <span className="font-bold text-[#1C1917] text-[11px] truncate">
                                {inspectedFile.fileName}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] font-bold text-[#2E5A36] shrink-0">
                              {inspectedFile.payload.checksum}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            <div className="p-1.5 rounded bg-[#FAF4E6] border border-[#E2D4BA] flex justify-between">
                              <span className="text-[#6B5B47]">Phiên:</span>
                              <span className="font-mono font-bold text-[#1C1917]">
                                {inspectedFile.payload.summary.completedSessionsCount}
                              </span>
                            </div>
                            <div className="p-1.5 rounded bg-[#FAF4E6] border border-[#E2D4BA] flex justify-between">
                              <span className="text-[#6B5B47]">Từ SRS:</span>
                              <span className="font-mono font-bold text-[#1C1917]">
                                {inspectedFile.payload.summary.wordProgressCount}
                              </span>
                            </div>
                            <div className="p-1.5 rounded bg-[#FAF4E6] border border-[#E2D4BA] flex justify-between">
                              <span className="text-[#9E2422] font-semibold">Cấu trúc:</span>
                              <span className="font-mono font-bold text-[#9E2422]">
                                {inspectedFile.payload.summary.pdfStructuresLearnedCount}/77
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedFile(null);
                                setBackupNotice({
                                  type: 'success',
                                  text: 'File hợp lệ 100%. Đã đóng bảng kiểm tra.'
                                });
                              }}
                              className="py-1.5 px-2 rounded-md bg-[#2E5A36] hover:opacity-90 text-[#FAF4E6] font-bold text-[11px] cursor-pointer"
                            >
                              Chỉ xác minh
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmRestore('merge')}
                              className="py-1.5 px-2 rounded-md bg-[#9E2422] hover:bg-[#821C1A] text-[#FAF4E6] font-bold text-[11px] cursor-pointer"
                            >
                              Hợp nhất
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmRestore('overwrite')}
                              className="py-1.5 px-2 rounded-md bg-[#FAF4E6] hover:bg-[#EFE2C8] text-[#5E4E3B] border border-[#C9B89A] font-bold text-[11px] cursor-pointer"
                            >
                              Ghi đè
                            </button>
                          </div>
                        </div>
                      )}

                      {canRollback && (
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={handleRollbackRestore}
                            className="text-[11px] font-semibold text-[#6B5B47] hover:text-[#9E2422] flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Hoàn tác khôi phục vừa rồi</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Cloud 2-Way Sync Accordion */}
            <div className="rounded-xl bg-[#FAF4E6] border border-[#C9B89A] text-xs overflow-hidden shadow-[0_2px_8px_rgba(72,54,34,0.05)]">
              <button
                type="button"
                onClick={() => setIsCloudExpanded((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#F3E8D2] transition-colors cursor-pointer"
              >
                <div className="font-serif font-bold text-sm text-[#1C1917] flex items-center gap-2">
                  {repoSnapshot.configStatus.isConfigured ? (
                    <Cloud className="w-4 h-4 text-[#2E5A36] shrink-0" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-[#6B5B47] shrink-0" />
                  )}
                  <span>Đồng bộ Cloud 2 chiều</span>
                </div>

                <div className="flex items-center gap-2">
                  {repoSnapshot.authState === 'authenticated' ? (
                    <span className="text-[11px] font-semibold text-[#2E5A36]">
                      Đã kết nối
                    </span>
                  ) : repoSnapshot.configStatus.isConfigured ? (
                    <span className="text-[11px] font-semibold text-[#9E2422]">
                      Sẵn sàng
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-[#6B5B47]">
                      Lưu cục bộ
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-[#6B5B47] transition-transform duration-200 ${
                      isCloudExpanded ? 'rotate-180 text-[#9E2422]' : ''
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isCloudExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-3 border-t border-[#E2D4BA] space-y-3">
                      {repoSnapshot.configStatus.securityWarning && (
                        <div className="p-2.5 rounded-lg bg-[#F8E2DD] border border-[#9E2422]/40 text-[#9E2422] text-[11px] flex items-start gap-2">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <div className="leading-relaxed font-medium">
                            {repoSnapshot.configStatus.securityWarning}
                          </div>
                        </div>
                      )}

                      {repoSnapshot.configStatus.isConfigured ? (
                        repoSnapshot.authState === 'authenticated' && repoSnapshot.user ? (
                          <div className="p-3 bg-[#F5ECDB] border border-[#D4C3A3] rounded-lg space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2 h-2 rounded-full bg-[#2E5A36] shrink-0" />
                                <span className="text-xs font-bold text-[#1C1917] truncate">
                                  {repoSnapshot.user.email}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={authBusy}
                                onClick={handleSignOutCloud}
                                className="px-2.5 py-1 text-[11px] font-semibold text-[#6B5B47] hover:text-[#9E2422] bg-[#FAF4E6] border border-[#C9B89A] rounded-md transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                <LogOut className="w-3 h-3" />
                                <span>Đăng xuất</span>
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D8C9AE]">
                              <div className="text-[11px] text-[#6B5B47] truncate">
                                {repoSnapshot.lastSyncReport
                                  ? `Lần cuối: ${repoSnapshot.lastSyncReport.syncedAtLocal}`
                                  : 'Tự động lưu 2 chiều'}
                              </div>

                              <button
                                type="button"
                                disabled={authBusy || repoSnapshot.syncStatus === 'syncing'}
                                onClick={handleSyncAllWithCloud}
                                className="py-1.5 px-3 rounded-md bg-[#9E2422] hover:bg-[#821C1A] disabled:opacity-60 text-[#FAF4E6] text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${
                                    authBusy || repoSnapshot.syncStatus === 'syncing'
                                      ? 'animate-spin'
                                      : ''
                                  }`}
                                />
                                <span>
                                  {repoSnapshot.syncStatus === 'syncing'
                                    ? 'Đang đồng bộ...'
                                    : 'Đồng bộ ngay'}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5ECDB] border border-[#D4C3A3] rounded-lg">
                              <button
                                type="button"
                                onClick={() => {
                                  setAuthMode('signin');
                                  setAuthNotice(null);
                                }}
                                className={`py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                                  authMode === 'signin'
                                    ? 'bg-[#9E2422] text-[#FAF4E6]'
                                    : 'text-[#6B5B47] hover:text-[#1C1917]'
                                }`}
                              >
                                Đăng nhập
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAuthMode('signup');
                                  setAuthNotice(null);
                                }}
                                className={`py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                                  authMode === 'signup'
                                    ? 'bg-[#9E2422] text-[#FAF4E6]'
                                    : 'text-[#6B5B47] hover:text-[#1C1917]'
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
                                className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                              />
                              <input
                                type="password"
                                required
                                minLength={6}
                                placeholder="Mật khẩu (tối thiểu 6 ký tự)..."
                                value={authPassword}
                                onChange={(e) => setAuthPassword(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-xs text-[#1C1917] focus:outline-none focus:border-[#9E2422]"
                              />
                              <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                  type="submit"
                                  disabled={authBusy}
                                  className="w-full py-2 px-3 rounded-lg bg-[#9E2422] hover:bg-[#821C1A] disabled:opacity-60 text-[#FAF4E6] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {authBusy
                                      ? 'Đang xử lý...'
                                      : authMode === 'signin'
                                        ? 'Đăng nhập Cloud'
                                        : 'Đăng ký Cloud'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={authBusy}
                                  onClick={handleGoogleSignIn}
                                  className="w-full py-2 px-3 rounded-lg bg-[#FAF4E6] hover:bg-[#EFE2C8] disabled:opacity-60 text-[#1C1917] border border-[#C9B89A] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <GoogleColorIcon className="w-3.5 h-3.5 shrink-0" />
                                  <span>Google</span>
                                </button>
                              </div>
                            </form>
                          </div>
                        )
                      ) : (
                        <div className="p-3 rounded-lg bg-[#F5ECDB] border border-[#D4C3A3] text-[11px] text-[#6B5B47]">
                          Dữ liệu hiện được lưu trực tiếp trên trình duyệt và có thể sao lưu qua file .JSON.
                        </div>
                      )}

                      {authNotice && (
                        <div
                          className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                            authNotice.type === 'success'
                              ? 'bg-[#E6EFE4] border-[#2E5A36]/40 text-[#2E5A36]'
                              : authNotice.type === 'error'
                                ? 'bg-[#F8E2DD] border-[#9E2422]/40 text-[#9E2422]'
                                : 'bg-[#F5ECDB] border-[#C9B89A] text-[#1C1917]'
                          }`}
                        >
                          {authNotice.type === 'success' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2E5A36]" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 leading-relaxed font-medium">{authNotice.text}</div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* 6. COMPACT ROYAL ACADEMY FELLOWSHIP CERTIFICATE */}
          <section className="rounded-xl border border-[#C6B392] bg-[#FAF4E6] p-1.5 shadow-[0_3px_12px_rgba(72,54,34,0.08)]">
            <div className="relative rounded-[9px] border border-[#C9B89A] bg-gradient-to-r from-[#FAF4E6] via-[#F6EBD6] to-[#EFE1C6] px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[#9E2422]">
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
                    ROYAL ACADEMY • LIFETIME FELLOW
                  </span>
                </div>
                <div className="font-serif font-bold text-sm text-[#1C1917] truncate">
                  {displayName.toUpperCase()}
                </div>
                <div className="font-mono text-[10px] text-[#6B5B47]">
                  No. 0000-8899 • Toàn quyền kho học thuật trọn đời
                </div>
              </div>
              <span className="px-2.5 py-1 rounded bg-[#9E2422] text-[#FAF4E6] text-[10px] font-bold uppercase tracking-widest shrink-0">
                TRỌN ĐỜI
              </span>
            </div>
          </section>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="px-5 py-3.5 bg-[#EFE3CC] border-t border-[#C9B89A] shrink-0">
          {isEditing ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCancelEdit}
                className="w-full py-2.5 rounded-lg bg-[#FAF4E6] hover:bg-[#F3E8D2] border border-[#C9B89A] text-[#5E4E3B] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Hủy chỉnh sửa
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="w-full py-2.5 rounded-lg bg-[#9E2422] hover:bg-[#821C1A] text-[#FAF4E6] text-xs font-bold uppercase tracking-wider shadow-[0_2px_8px_rgba(122,24,22,0.22)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu thay đổi</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-lg bg-[#FAF4E6] hover:bg-[#F3E8D2] border border-[#C9B89A] text-[#1C1917] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Đóng hồ sơ
              </button>
              <button
                type="button"
                onClick={handleSignOutCloud}
                className="w-full py-2.5 rounded-lg bg-[#1C1917] hover:bg-[#9E2422] text-[#FAF4E6] text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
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

