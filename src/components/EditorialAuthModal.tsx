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
  getDynamicAuthRedirectUrl,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  sendPasswordResetEmail,
  resendConfirmationEmail
} from '../services/supabaseClient';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import {
  BritishTowerEngraving,
  GoogleColorIcon
} from './EditorialAccents';
import {
  EDITORIAL_SPRING_TAB,
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_SPRING_POP,
  EDITORIAL_BUTTON_HOVER,
  EDITORIAL_BUTTON_TAP
} from '../utils/motionEngine';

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
          redirectTo: getDynamicAuthRedirectUrl() || window.location.origin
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
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1c1917]/82"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={EDITORIAL_SPRING_POP}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[780px] rounded-[2px] bg-[#f4e8ce] text-[#1c1917] border-2 border-[#1c1917] shadow-[4px_4px_0_#1c1917] overflow-hidden select-none"
        >
          {/* Dark Charcoal Editorial Masthead Top Bar */}
          <div className="bg-[#1c1917] text-[#f4e8ce] px-5 py-3 border-b border-[#1c1917] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
              <span className="inline-block w-2.5 h-2.5 bg-[#C8202B] border border-[#f4e8ce]/30" />
              <span>MASTER ENGLISH • PHÒNG ĐĂNG NHẬP TÒA SOẠN</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đăng nhập"
              className="p-1 text-[#f4e8ce]/80 hover:text-[#f4e8ce] hover:bg-white/10 rounded-[2px] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* LEFT EDITORIAL ENGRAVING COLUMN (5 cols) */}
            <div className="md:col-span-5 relative flex flex-col items-center justify-between px-6 py-6 sm:py-7 border-b md:border-b-0 md:border-r border-[#1c1917]/25 bg-gradient-to-b from-[#f5ebd4] to-[#eeddbb] overflow-hidden">
              {/* Top Broadsheet Masthead Emblem */}
              <div className="relative z-10 text-center space-y-1">
                <h2 className="font-headline uppercase text-3xl sm:text-[34px] tracking-[0.02em] text-[#1c1917] leading-[1.02]">
                  MASTER
                  <span className="block text-[#C8202B]">ENGLISH</span>
                </h2>
                <p className="font-serif italic font-bold text-xs sm:text-[13px] text-[#51483D] tracking-wide">
                  — Better Me. Everyday. —
                </p>
              </div>

              {/* Vintage Sepia Big Ben Architectural Engraving */}
              <div className="relative w-40 h-44 sm:w-48 sm:h-56 md:w-52 md:h-60 my-2 flex items-center justify-center">
                {!towerImgFailed ? (
                  <img
                    src={VINTAGE_EDITORIAL_ASSETS.architecture.bigBen}
                    alt="Big Ben Engraving"
                    loading="lazy"
                    decoding="async"
                    onError={() => setTowerImgFailed(true)}
                    className="w-full h-full object-contain mix-blend-multiply opacity-95 select-none pointer-events-none"
                  />
                ) : (
                  <BritishTowerEngraving className="w-full h-full opacity-90" />
                )}
              </div>

              {/* Subtle Destination Badge if Intercepted */}
              {pendingIntentLabel ? (
                <div className="relative z-10 w-full px-3 py-1.5 rounded-[2px] bg-[#f4e8ce] border border-[#1c1917] flex items-center justify-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#C8202B]">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{pendingIntentLabel}</span>
                </div>
              ) : (
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-[#51483D] border border-[#1c1917]/50 bg-[#f4e8ce]/85 px-2 py-0.5">
                  FIG. I — PRESS CREDENTIALS
                </span>
              )}
            </div>

            {/* RIGHT FORM PANEL (7 cols) */}
            <div className="md:col-span-7 bg-[#f4e8ce] px-6 py-6 sm:px-8 sm:py-8 flex flex-col justify-center space-y-4">
              {/* Broadsheet Mode Tabs */}
              {mode !== 'reset' ? (
                <div className="flex items-center gap-5 border-b border-[#1c1917]/25 pb-2.5">
                  <motion.button
                    type="button"
                    data-motion-spring="true"
                    whileTap={EDITORIAL_BUTTON_TAP}
                    transition={EDITORIAL_SPRING_TACTILE}
                    onClick={() => {
                      setMode('signin');
                      setNotice(null);
                    }}
                    className={`relative pb-2 -mb-[11px] font-oswald uppercase tracking-wider text-base font-bold transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'text-[#1c1917]'
                        : 'text-[#6A5A46] hover:text-[#1c1917]'
                    }`}
                  >
                    <span>Đăng nhập</span>
                    {mode === 'signin' && (
                      <motion.span
                        layoutId="me-auth-mode-tab"
                        transition={EDITORIAL_SPRING_TAB}
                        className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-[#C8202B]"
                      />
                    )}
                  </motion.button>
                  <motion.button
                    type="button"
                    data-motion-spring="true"
                    whileTap={EDITORIAL_BUTTON_TAP}
                    transition={EDITORIAL_SPRING_TACTILE}
                    onClick={() => {
                      setMode('signup');
                      setNotice(null);
                    }}
                    className={`relative pb-2 -mb-[11px] font-oswald uppercase tracking-wider text-base font-bold transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'text-[#1c1917]'
                        : 'text-[#6A5A46] hover:text-[#1c1917]'
                    }`}
                  >
                    <span>Đăng ký</span>
                    {mode === 'signup' && (
                      <motion.span
                        layoutId="me-auth-mode-tab"
                        transition={EDITORIAL_SPRING_TAB}
                        className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-[#C8202B]"
                      />
                    )}
                  </motion.button>
                </div>
              ) : (
                <div className="border-b border-[#1c1917]/25 pb-2.5">
                  <h3 className="font-oswald uppercase tracking-wider text-lg font-bold text-[#1c1917]">
                    Khôi phục mật khẩu
                  </h3>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleFormSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#51483D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Họ và tên của bạn"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-[2px] bg-[#fbf5e6] border border-[#1c1917] text-sm text-[#1c1917] placeholder-[#6A5A46] focus:outline-none focus:border-[#C8202B] transition-colors"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-[#51483D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="Địa chỉ email của bạn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-[2px] bg-[#fbf5e6] border border-[#1c1917] text-sm text-[#1c1917] placeholder-[#6A5A46] focus:outline-none focus:border-[#C8202B] transition-colors"
                  />
                </div>

                {mode !== 'reset' && (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#51483D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-[2px] bg-[#fbf5e6] border border-[#1c1917] text-sm text-[#1c1917] placeholder-[#6A5A46] focus:outline-none focus:border-[#C8202B] transition-colors"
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
                          className="text-xs font-semibold text-[#C8202B] hover:underline cursor-pointer"
                        >
                          Quên mật khẩu?
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-[#51483D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Xác nhận lại mật khẩu"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-[2px] bg-[#fbf5e6] border border-[#1c1917] text-sm text-[#1c1917] placeholder-[#6A5A46] focus:outline-none focus:border-[#C8202B] transition-colors"
                    />
                  </div>
                )}

                {/* Notice / Alert + Resend Confirmation Support */}
                {notice && (
                  <div
                    className={`p-3 rounded-[2px] border text-xs space-y-2 ${
                      notice.type === 'success'
                        ? 'bg-[#E6EFE4] border-[#1E4D2B] text-[#1E3F24]'
                        : notice.type === 'error'
                          ? 'bg-[#F8E2DD] border-[#C8202B] text-[#7F1D1D]'
                          : 'bg-[#efe3cb] border-[#1c1917]/50 text-[#1c1917]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {notice.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#1E4D2B]" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8202B]" />
                      )}
                      <span className="font-medium leading-relaxed">{notice.text}</span>
                    </div>

                    {(pendingConfirmationEmail || (mode === 'signup' && email.trim())) && (
                      <div className="pt-1.5 border-t border-[#1c1917]/20 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#51483D]">Chưa nhận được email?</span>
                        <button
                          type="button"
                          disabled={resendingEmail}
                          onClick={handleResendConfirmation}
                          className="px-2.5 py-1 rounded-[2px] bg-[#fbf5e6] hover:bg-[#ead9b7] text-[#1c1917] border border-[#1c1917] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <RefreshCw
                            className={`w-3 h-3 text-[#C8202B] ${resendingEmail ? 'animate-spin' : ''}`}
                          />
                          <span>{resendingEmail ? 'Đang gửi...' : 'Gửi lại mã xác nhận'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Primary Editorial Crimson CTA */}
                <motion.button
                  type="submit"
                  data-motion-spring="true"
                  disabled={busy}
                  whileHover={!busy ? EDITORIAL_BUTTON_HOVER : undefined}
                  whileTap={!busy ? EDITORIAL_BUTTON_TAP : undefined}
                  transition={EDITORIAL_SPRING_TACTILE}
                  className="w-full py-2.5 px-4 rounded-[2px] bg-[#C8202B] hover:bg-[#A61B24] disabled:opacity-60 text-[#f4e8ce] border-[1.5px] border-[#1c1917] shadow-[3px_3px_0_#1c1917] font-oswald text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
                </motion.button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setNotice(null);
                    }}
                    className="w-full py-1 text-xs font-semibold text-[#51483D] hover:text-[#C8202B] transition-colors cursor-pointer"
                  >
                    ← Quay lại Đăng nhập
                  </button>
                )}
              </form>

              {/* Hairline Divider & Google OAuth Button */}
              {mode !== 'reset' && (
                <div className="space-y-3 pt-0.5">
                  <div className="relative flex items-center">
                    <div className="flex-grow border-t border-[#1c1917]/25" />
                    <span className="flex-shrink mx-3 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#51483D]">
                      HOẶC
                    </span>
                    <div className="flex-grow border-t border-[#1c1917]/25" />
                  </div>

                  <motion.button
                    type="button"
                    data-motion-spring="true"
                    disabled={busy}
                    whileHover={!busy ? EDITORIAL_BUTTON_HOVER : undefined}
                    whileTap={!busy ? EDITORIAL_BUTTON_TAP : undefined}
                    transition={EDITORIAL_SPRING_TACTILE}
                    onClick={handleGoogleLogin}
                    className="w-full py-2.5 px-4 rounded-[2px] bg-[#fbf5e6] hover:bg-[#ead9b7] disabled:opacity-60 text-[#1c1917] border border-[#1c1917] shadow-[2px_2px_0_#1c1917] text-sm font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <GoogleColorIcon className="w-4 h-4 shrink-0" />
                    <span>Tiếp tục với Google</span>
                  </motion.button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

