"use client";
import { auth } from "../../auth";
import { useIdentity } from "./session";
import { restaurant } from "../../restaurant";
import {
  ChefHat,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  Smartphone,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";
export function Login({ signup, next }: { signup: boolean; next: string }) {
  const [phone, setPhone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [sms, setSms] = useState<ConfirmationResult>();
  const captcha = useRef<RecaptchaVerifier | null>(null);
  useEffect(() => () => captcha.current?.clear(), []);
  async function submit(data?: FormData) {
    if (!auth) return;
    setBusy(true);
    setError("");
    try {
      if (!data) await signInWithPopup(auth, new GoogleAuthProvider());
      else if (!phone)
        await (
          signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword
        )(auth, String(data.get("email")), String(data.get("password")));
      else if (sms) await sms.confirm(String(data.get("code")));
      else {
        captcha.current?.clear();
        captcha.current = new RecaptchaVerifier(auth, "captcha", {
          size: "invisible",
        });
        setSms(
          await signInWithPhoneNumber(
            auth,
            String(data.get("phone")),
            captcha.current,
          ),
        );
        return;
      }
    } catch (e) {
      const code = (e as { code?: string }).code || "";
      const errors: Record<string, string> = {
        "auth/invalid-credential":
          "Check your email and password and try again.",
        "auth/email-already-in-use":
          "An account already uses this email. Try signing in.",
        "auth/invalid-phone-number":
          "Enter a number including its country code.",
        "auth/invalid-verification-code":
          "That code did not match. Please retry.",
        "auth/popup-closed-by-user": "Google sign-in was closed.",
        "auth/too-many-requests": "Please wait a moment before trying again.",
        "auth/network-request-failed": "Check your connection and try again.",
      };
      setError(errors[code] || "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const [visible, toggle] = useState(false);
  const { user, ready, error: sessionError } = useIdentity();
  useEffect(() => {
    if (user) location.replace(next);
  }, [user, next]);
  const alt =
    (signup ? "/login" : "/signup") + "?next=" + encodeURIComponent(next);
  return (
    <main className="auth-split">
      <section className="auth-art">
        <a href="/" aria-label={restaurant.name + " home"}>
          <ChefHat />
          {restaurant.name}
        </a>
      </section>
      <section className="auth-side">
        <div className="auth-box">
          <a className="back-link" href={next === "/buy" ? "/bag" : "/"}>
            <ArrowLeft size={17} />
            {next === "/buy" ? "Back to bag" : "Back to home"}
          </a>
          <h1>{signup ? "Create account" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Sign up to save your details and track orders."
              : next === "/buy"
                ? "Sign in to complete your order."
                : "Sign in to your " + restaurant.name + " account."}
          </p>
          <button
            className="outline oauth"
            disabled={!ready || busy || !auth}
            onClick={() => submit()}
          >
            <img src="/google.svg" width="20" height="20" alt="" />
            Continue with Google
          </button>
          <div className="divider">or</div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(new FormData(e.currentTarget));
            }}
          >
            {phone ? (
              sms ? (
                <label>
                  Verification code
                  <input
                    key="code"
                    required
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    name="code"
                    placeholder="6-digit code"
                  />
                </label>
              ) : (
                <label>
                  Phone number
                  <input
                    key="phone"
                    autoComplete="tel"
                    required
                    name="phone"
                    type="tel"
                    placeholder="+1 555 123 4567"
                  />
                </label>
              )
            ) : (
              <>
                <label>
                  Email address
                  <input
                    name="email"
                    autoComplete="email"
                    type="email"
                    required
                    placeholder="you@example.com"
                  />
                </label>
                <label>
                  Password
                  <div className="pass">
                    <input
                      name="password"
                      autoComplete={
                        signup ? "new-password" : "current-password"
                      }
                      type={visible ? "text" : "password"}
                      minLength={6}
                      required
                      placeholder={
                        signup ? "At least 6 characters" : "Enter your password"
                      }
                    />
                    <button
                      type="button"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => toggle(!visible)}
                    >
                      {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </label>
              </>
            )}
            <div id="captcha" />
            {phone && !sms && (
              <small>
                Google processes your number for abuse prevention. By continuing
                you agree to receive a verification SMS. Rates may apply.
              </small>
            )}
            {phone && sms && (
              <button type="button" onClick={() => setSms(undefined)}>
                Change number or resend
              </button>
            )}
            {(error || sessionError) && (
              <div className="auth-error" role="alert">
                {error || sessionError}
              </div>
            )}
            <button
              disabled={!ready || !auth || busy || !!user}
              className="primary"
            >
              {busy || user
                ? "Please wait…"
                : phone
                  ? sms
                    ? "Verify code"
                    : "Send code"
                  : signup
                    ? "Create account"
                    : "Sign in"}
              <ArrowRight size={18} />
            </button>
          </form>
          <button
            disabled={busy}
            className="switch-method"
            onClick={() => {
              setPhone(!phone);
              setError("");
            }}
          >
            {phone ? <Mail size={17} /> : <Smartphone size={17} />}Use{" "}
            {phone ? "email" : "phone number"} instead
          </button>
          <div className="auth-end">
            {signup
              ? "Already have an account?"
              : "New to " + restaurant.name + "?"}{" "}
            <a href={alt}>{signup ? "Sign in" : "Sign up"}</a>
          </div>
        </div>
      </section>
    </main>
  );
}
