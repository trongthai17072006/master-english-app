import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  BookOpen,
  RefreshCw
} from 'lucide-react';
import {
  supabase,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  sendPasswordResetEmail,
  resendConfirmationEmail
} from '../services/supabaseClient';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import {
  BritishTowerEngraving,
  GoogleColorIcon,
  ParchmentCornerFiligree
} from './EditorialAccents';

export interface EditorialAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (userInfo: { id?: string; email: string; name?: string; provider: 'supabase' | 'firebase' }) => void;
  pendingIntentLabel?: string | null;
  initialMode?: 'signin' | 'signup';
}

export const EditorialAuthModal: React.FC<EditorialAuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
  pendingIntentLabel,
  initialMode = 'signin'
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [towerImgFailed, setTowerImgFailed] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setNotice(null);
      setBusy(false);
      setResendingEmail(false);
      setPendingConfirmationEmail(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleResendConfirmation = async () => {
    const targetEmail = (pendingConfirmationEmail || email).trim();
    if (!targetEmail) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập địa chỉ Gmail để gửi lại mã xác nhận.'
      });
      return;
    }
    setResendingEmail(true);
    try {
      const res = await resendConfirmationEmail(targetEmail);
      setNotice({
        type: res.success ? 'success' : 'error',
        text: res.message
      });
    } finally {
      setResendingEmail(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập địa chỉ Email hợp lệ.'
      });
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        const res = await sendPasswordResetEmail(cleanEmail);
        setNotice({
          type: res.success ? 'success' : 'error',
          text: res.message
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setNotice({
        type: 'error',
        text: 'Mật khẩu phải có tối thiểu 6 ký tự.'
      });
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setNotice({
        type: 'error',
        text: 'Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.'
      });
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signInWithEmailPassword(cleanEmail, password);
        if (!res.success) {
          if (res.requiresEmailConfirmation) {
            setPendingConfirmationEmail(cleanEmail);
          }
          setNotice({
            type: 'error',
            text:
              res.message.includes('Invalid login credentials')
                ? 'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại hoặc chuyển sang tab Đăng ký.'
                : res.message
          });
          return;
        }

        setPendingConfirmationEmail(null);
        setNotice({
          type: 'success',
          text: 'Đăng nhập thành công! Đang mở khóa Không Gian Học Tập...'
        });
        const displayName =
          res.user?.user_metadata?.full_name ||
          res.user?.user_metadata?.name ||
          cleanEmail.split('@')[0];
        onAuthSuccess({
          id: res.user?.id,
          email: res.user?.email || cleanEmail,
          name: displayName,
          provider: 'supabase'
        });
      } else {
        const cleanName = fullName.trim() || cleanEmail.split('@')[0];
        const res = await signUpWithEmailPassword(cleanEmail, password, cleanName);
        if (!res.success) {
          if (res.requiresEmailConfirmation) {
            setPendingConfirmationEmail(cleanEmail);
          }
          setNotice({
            type: 'error',
            text: res.message
          });
          return;
        }

        if (res.session || res.user) {
          setPendingConfirmationEmail(null);
          setNotice({
            type: 'success',
            text: 'Đăng ký tài khoản thành công! Đang khởi tạo hồ sơ mới (Lv.1)...'
          });
          onAuthSuccess({
            id: res.user?.id,
            email: res.user?.email || cleanEmail,
            name: cleanName,
            provider: 'supabase'
          });
        } else {
          setPendingConfirmationEmail(cleanEmail);
          setNotice({
            type: 'info',
            text:
              res.message ||
              `Vui lòng kiểm tra hộp thư Gmail (${cleanEmail}) bao gồm cả mục Spam/Quảng cáo để xác nhận tài khoản.`
          });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setNotice(null);
    try {
      if (!supabase) {
        setNotice({
          type: 'error',
          text: 'Chưa cấu hình kết nối Supabase. Vui lòng dùng Email & Mật khẩu.'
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
        setNotice({
          type: 'error',
          text: `Không thể khởi tạo Google OAuth: ${error.message}`
        });
      } else if (data?.url) {
        setNotice({
          type: 'info',
          text: 'Đang chuyển hướng sang cổng xác thực Google...'
        });
      }
    } catch (err: any) {
      setNotice({
        type: 'error',
        text: err?.message || 'Không thể đăng nhập bằng Google. Vui lòng thử lại.'
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/75 backdrop-blur-xs"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[780px] rounded-xl bg-[#F4EBDA] text-[#1C1917] border border-[#3B2F22] shadow-[0_22px_54px_rgba(24,18,12,0.48)] overflow-hidden select-none"
        >
          {/* Dark Charcoal British Academic Top Bar */}
          <div className="bg-[#1C1917] text-[#F4EBDA] px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.18em]">
              <span className="inline-block w-2.5 h-2.5 bg-[#9E2422] rounded-[1px]" />
              <span>MASTER ENGLISH</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đăng nhập"
              className="p-1 text-[#D8CBB6] hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Double-Bordered Aged Parchment Interior */}
          <div className="p-2.5 sm:p-3.5 bg-gradient-to-br from-[#F7EEDD] via-[#F2E6CF] to-[#EBDAC0]">
            <div className="relative rounded-lg border border-[#C6B392] bg-[#FAF4E6]/90 overflow-hidden">
              {/* Subtle Corner Filigree Ornaments */}
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute top-1.5 left-1.5" />
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute top-1.5 right-1.5 rotate-90" />
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute bottom-1.5 left-1.5 -rotate-90" />
              <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute bottom-1.5 right-1.5 rotate-180" />

              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* LEFT EDITORIAL ENGRAVING COLUMN (45% -> 5 cols) */}
                <div className="md:col-span-5 relative flex flex-col items-center justify-between px-6 py-5 sm:py-7 border-b md:border-b-0 md:border-r border-[#D6C6A8] bg-gradient-to-b from-[#FAF3E4] to-[#EFE1C6]/80 overflow-hidden">
                  {/* Top Serif Emblem */}
                  <div className="relative z-10 text-center space-y-1">
                    <h2 className="font-serif font-black text-2xl sm:text-[26px] tracking-tight text-[#1C1917] leading-tight">
                      MASTER
                      <span className="block tracking-[0.04em]">ENGLISH</span>
                    </h2>
                    <p className="font-serif italic text-xs sm:text-[13px] text-[#6A5A46] tracking-wide">
                      — Better Me. Everyday. —
                    </p>
                  </div>

                  {/* Vintage Sepia Big Ben Architectural Engraving */}
                  <div className="relative w-40 h-44 sm:w-48 sm:h-56 md:w-52 md:h-60 my-2 flex items-center justify-center">
                    {!towerImgFailed ? (
                      <img
                        src={VINTAGE_EDITORIAL_ASSETS.architecture.bigBen}
                        alt="Big Ben Engraving"
                        onError={() => setTowerImgFailed(true)}
                        className="w-full h-full object-contain mix-blend-multiply opacity-90 select-none pointer-events-none"
                      />
                    ) : (
                      <BritishTowerEngraving className="w-full h-full opacity-90" />
                    )}
                  </div>

                  {/* Subtle Destination Badge if Intercepted */}
                  {pendingIntentLabel ? (
                    <div className="relative z-10 w-full px-3 py-1.5 rounded-md bg-[#F4E9D4] border border-[#C9B89A] flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#8C2321]">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{pendingIntentLabel}</span>
                    </div>
                  ) : (
                    <div className="w-14 h-[1px] bg-[#C9B89A]" />
                  )}
                </div>

                {/* RIGHT FORM PANEL (55% -> 7 cols) */}
                <div className="md:col-span-7 px-6 py-6 sm:px-8 sm:py-8 flex flex-col justify-center space-y-4">
                  {/* Minimal Mode Switch */}
                  {mode !== 'reset' ? (
                    <div className="flex items-center gap-5 border-b border-[#D6C6A8] pb-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setNotice(null);
                        }}
                        className={`relative pb-2 -mb-[11px] font-serif text-base font-bold transition-colors cursor-pointer ${
                          mode === 'signin'
                            ? 'text-[#1C1917] border-b-2 border-[#9E2422]'
                            : 'text-[#84745E] hover:text-[#1C1917]'
                        }`}
                      >
                        Đăng nhập
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          setNotice(null);
                        }}
                        className={`relative pb-2 -mb-[11px] font-serif text-base font-bold transition-colors cursor-pointer ${
                          mode === 'signup'
                            ? 'text-[#1C1917] border-b-2 border-[#9E2422]'
                            : 'text-[#84745E] hover:text-[#1C1917]'
                        }`}
                      >
                        Đăng ký
                      </button>
                    </div>
                  ) : (
                    <div className="border-b border-[#D6C6A8] pb-2.5">
                      <h3 className="font-serif text-lg font-bold text-[#1C1917]">
                        Khôi phục mật khẩu
                      </h3>
                    </div>
                  )}

                  {/* Form */}
                  <form onSubmit={handleFormSubmit} className="space-y-3.5">
                    {mode === 'signup' && (
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-[#6A5A46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          placeholder="Họ và tên của bạn"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-sm text-[#1C1917] placeholder-[#8E7E68] focus:outline-none focus:border-[#9E2422] transition-colors"
                        />
                      </div>
                    )}

                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#6A5A46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="Địa chỉ email của bạn"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-sm text-[#1C1917] placeholder-[#8E7E68] focus:outline-none focus:border-[#9E2422] transition-colors"
                      />
                    </div>

                    {mode !== 'reset' && (
                      <div className="space-y-1.5">
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#6A5A46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="password"
                            required
                            minLength={6}
                            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                            placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-sm text-[#1C1917] placeholder-[#8E7E68] focus:outline-none focus:border-[#9E2422] transition-colors"
                          />
                        </div>

                        {mode === 'signin' && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setMode('reset');
                                setNotice(null);
                              }}
                              className="text-xs font-medium text-[#9E2422] hover:underline cursor-pointer"
                            >
                              Quên mật khẩu?
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {mode === 'signup' && (
                      <div className="relative">
                        <ShieldCheck className="w-4 h-4 text-[#6A5A46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="password"
                          required
                          minLength={6}
                          autoComplete="new-password"
                          placeholder="Xác nhận lại mật khẩu"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#FBF6EB] border border-[#C9B89A] text-sm text-[#1C1917] placeholder-[#8E7E68] focus:outline-none focus:border-[#9E2422] transition-colors"
                        />
                      </div>
                    )}

                    {/* Notice / Alert + Resend Confirmation Support */}
                    {notice && (
                      <div
                        className={`p-3 rounded-lg border text-xs space-y-2 ${
                          notice.type === 'success'
                            ? 'bg-[#E6EFE4] border-[#2E5A36]/50 text-[#1E3F24]'
                            : notice.type === 'error'
                              ? 'bg-[#F8E2DD] border-[#9E2422]/50 text-[#7F1D1D]'
                              : 'bg-[#EFE3CC] border-[#C9B89A] text-[#3B2E22]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {notice.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2E5A36]" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E2422]" />
                          )}
                          <span className="font-medium leading-relaxed">{notice.text}</span>
                        </div>

                        {(pendingConfirmationEmail || (mode === 'signup' && email.trim())) && (
                          <div className="pt-1.5 border-t border-[#C9B89A]/60 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-[#635544]">Chưa nhận được email?</span>
                            <button
                              type="button"
                              disabled={resendingEmail}
                              onClick={handleResendConfirmation}
                              className="px-2.5 py-1 rounded bg-[#FAF4E6] hover:bg-[#EFE2C8] text-[#1C1917] border border-[#C9B89A] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <RefreshCw
                                className={`w-3 h-3 text-[#9E2422] ${resendingEmail ? 'animate-spin' : ''}`}
                              />
                              <span>{resendingEmail ? 'Đang gửi...' : 'Gửi lại mã xác nhận'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Primary Crimson CTA */}
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#9E2422] hover:bg-[#821C1A] disabled:opacity-60 text-[#FAF4E6] text-sm font-bold tracking-wide shadow-[0_3px_10px_rgba(122,24,22,0.24)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <span>
                        {busy
                          ? 'Đang xác thực...'
                          : mode === 'signin'
                            ? 'Đăng nhập'
                            : mode === 'signup'
                              ? 'Đăng ký'
                              : 'Gửi liên kết khôi phục'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {mode === 'reset' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setNotice(null);
                        }}
                        className="w-full py-1 text-xs font-medium text-[#635544] hover:text-[#9E2422] transition-colors cursor-pointer"
                      >
                        ← Quay lại Đăng nhập
                      </button>
                    )}
                  </form>

                  {/* Hairline Divider & Google OAuth Button */}
                  {mode !== 'reset' && (
                    <div className="space-y-3 pt-0.5">
                      <div className="relative flex items-center">
                        <div className="flex-grow border-t border-[#D6C6A8]" />
                        <span className="flex-shrink mx-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7D6C57]">
                          HOẶC
                        </span>
                        <div className="flex-grow border-t border-[#D6C6A8]" />
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleGoogleLogin}
                        className="w-full py-2.5 px-4 rounded-lg bg-[#FAF4E6] hover:bg-[#F2E6CE] disabled:opacity-60 text-[#1C1917] border border-[#B9A483] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <GoogleColorIcon className="w-4 h-4 shrink-0" />
                        <span>Tiếp tục với Google</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

