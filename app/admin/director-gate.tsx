"use client";

import { useState, useRef, useActionState } from "react";
import Image from "next/image";
import { Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import {
  loginAction,
  loginWithMfaAction,
  resetDirectorMfaWithPasscodeAction,
} from "@/lib/auth/actions";

interface DirectorGateProps {
  hasActiveMfa?: boolean;
}

const inputCls =
  "w-full px-4 py-3.5 rounded-2xl glass-input border text-slate-900 placeholder:text-slate-400 focus:outline-none focus:shadow-[0_0_0_4px_rgba(249,115,22,0.12)] transition-[box-shadow,background-color,border-color] duration-300";
const buttonCls =
  "press w-full py-3.5 px-5 btn-spatial-orange text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50";

export function DirectorGate({ hasActiveMfa = false }: DirectorGateProps) {
  const [loginState, formAction, isPending] = useActionState(loginAction, null);
  const [mfaLoginState, mfaLoginFormAction, isMfaLoginPending] = useActionState(
    loginWithMfaAction,
    null
  );
  const [resetState, resetFormAction, isResetPending] = useActionState(
    resetDirectorMfaWithPasscodeAction,
    null
  );

  const [showResetDialog, setShowResetDialog] = useState(false);
  const [codeValue, setCodeValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const mfaFormRef = useRef<HTMLFormElement>(null);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = e.target.value.replace(/\D/g, "").slice(0, 6);
    setCodeValue(sanitized);
    if (sanitized.length === 6 && mfaFormRef.current && !isMfaLoginPending) {
      mfaFormRef.current.requestSubmit();
    }
  };

  const error = hasActiveMfa ? mfaLoginState?.error : loginState?.error;
  const busy = hasActiveMfa ? isMfaLoginPending : isPending;
  // Class drops while pending and returns with the result, so each wrong attempt replays the shake.
  const shake = error && !busy ? "shake" : "";

  return (
    <div className="min-h-screen glass-canvas flex flex-col justify-center items-center p-6 text-slate-900">
      <h1 className="sr-only">Director sign in</h1>
      <div className="w-full max-w-sm space-y-8">
        <div className="rise flex justify-center">
          <Image
            src="/westeel-logo-cropped.png"
            alt="Westeel Buildings"
            width={160}
            height={60}
            className="h-11 w-auto object-contain"
            priority
          />
        </div>

        <div className="rise" style={{ animationDelay: "90ms" }}>
          {hasActiveMfa ? (
            <form
              ref={mfaFormRef}
              action={mfaLoginFormAction}
              className={`p-8 rounded-[28px] glass space-y-5 ${shake}`}
            >
              <label htmlFor="mfa-direct-code" className="block text-center text-sm text-slate-500">
                Authenticator code
              </label>
              <input
                id="mfa-direct-code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                required
                autoFocus
                value={codeValue}
                onChange={handleCodeChange}
                placeholder="000000"
                disabled={isMfaLoginPending}
                className={`${inputCls} text-center !text-3xl font-light tracking-[0.4em] placeholder:text-slate-300`}
              />
              {error && <p role="alert" className="text-center text-xs text-rose-600">{error}</p>}
              <button
                type="submit"
                disabled={isMfaLoginPending || codeValue.length !== 6}
                className={buttonCls}
              >
                {isMfaLoginPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify"}
              </button>
            </form>
          ) : (
            <form action={formAction} className={`p-8 rounded-[28px] glass space-y-4 ${shake}`}>
              <label htmlFor="email" className="sr-only">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                autoFocus
                placeholder="Email"
                className={inputCls}
              />
              <label htmlFor="password" className="sr-only">Password</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Password"
                  className={`${inputCls} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-4 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
              {error && <p role="alert" className="text-center text-xs text-rose-600">{error}</p>}
              <button type="submit" disabled={isPending} className={`${buttonCls} mt-2`}>
                {isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {hasActiveMfa && (
          <div className="rise text-center space-y-4" style={{ animationDelay: "180ms" }}>
            {showResetDialog && (
              <form action={resetFormAction} className="rise p-5 rounded-3xl glass space-y-3">
                <label htmlFor="passcode" className="sr-only">Recovery code</label>
                <input
                  id="passcode"
                  name="passcode"
                  type="password"
                  required
                  autoFocus
                  placeholder="Recovery code"
                  className={inputCls}
                />
                {resetState?.error && (
                  <p role="alert" className="text-xs text-rose-600">{resetState.error}</p>
                )}
                <button
                  type="submit"
                  disabled={isResetPending}
                  className="press w-full py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isResetPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Unpair phone
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => setShowResetDialog((v) => !v)}
              className="text-xs text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            >
              {showResetDialog ? "Cancel" : "Lost your phone?"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
