"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowRight,
  LoaderCircle,
  Mail,
  Eye,
  EyeOff,
  MailCheck,
  ArrowLeft,
  KeyRound,
  BookOpen,
} from "lucide-react";
import { BlankEvaluation } from "./Evaluation";
import Workspace from "./Workspace";

type Student = { id: string; email: string };
type Session = { configured: boolean; user: Student | null };
type Screen = "login" | "register" | "pending" | "resend";
type Result = {
  pending?: boolean;
  user?: Student;
  message?: string;
  signedOut?: boolean;
};

async function send(
  action: string,
  email?: string,
  password?: string,
): Promise<Result> {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, email, password }),
    signal: AbortSignal.timeout(20000),
  });
  const data: Result = await response.json();
  if (!response.ok && !data.pending)
    throw Error(data.message || "Please try again.");
  return data;
}
async function session(): Promise<Session> {
  const response = await fetch("/api/auth", {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error();
  return response.json();
}
function announce() {
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel("ojtfolio-session");
    channel.postMessage("change");
    channel.close();
  }
}
export default function Home() {
  const [current, setCurrent] = useState<Session>();
  const [demo, preview] = useState(false);
  const [offline, fail] = useState(false);
  const [feedback, note] = useState("");
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const ticket = ++request.current;
    try {
      const result = await session();
      if (ticket !== request.current) return;
      fail(false);
      setCurrent(result);
      if (result.user) preview(false);
    } catch {
      if (ticket === request.current) fail(true);
    }
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const outcome = params.get("auth");
    if (outcome) {
      history.replaceState(null, "", "/");
      if (outcome === "confirmed") {
        note("Email confirmed. You can sign in.");
        announce();
      } else if (outcome === "signin")
        note(
          "Sign in with your email and password to finish. If your email still needs verification, request a new link.",
        );
      else if (outcome === "expired")
        note(
          "That verification link expired or was already used. Sign in or request another email.",
        );
      else
        note(
          "Couldn’t confirm this link. Check your connection and try signing in.",
        );
    }
    const check = () => {
      if (!document.hidden) void refresh();
    };
    const channel =
      "BroadcastChannel" in window
        ? new BroadcastChannel("ojtfolio-session")
        : null;
    if (channel) channel.onmessage = () => void refresh();
    void refresh();
    document.addEventListener("visibilitychange", check);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) check();
    };
    window.addEventListener("pageshow", restore);
    const timer = setInterval(check, 5 * 60 * 1000);
    return () => {
      request.current++;
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", restore);
      clearInterval(timer);
      channel?.close();
    };
  }, [refresh]);
  async function login() {
    const result = await session();
    if (!result.user)
      throw Error(
        "Sign-in could not be saved. Allow cookies for this site and try again.",
      );
    request.current++;
    setCurrent(result);
    preview(false);
    note("");
    announce();
  }
  async function exit() {
    if (demo) {
      preview(false);
      return;
    }
    const result = await send("logout");
    if (!result.signedOut) throw Error();
    request.current++;
    setCurrent({ configured: true, user: null });
    note("You’re signed out.");
    announce();
  }
  if (!current)
    return (
      <div className="loading">
        {offline ? (
          <>
            <p>
              Unable to check your session. Check your connection and retry.
            </p>
            <button
              onClick={() => {
                fail(false);
                void refresh();
              }}
            >
              Retry
            </button>
          </>
        ) : (
          <>
            <LoaderCircle className="spin" /> Opening OJTfolio…
          </>
        )}
      </div>
    );
  if (current.user || demo)
    return (
      <>
        {offline && (
          <div className="connection-banner">
            Session check failed. Check your connection.{" "}
            <button className="link" onClick={refresh}>
              Retry
            </button>
          </div>
        )}
        <Workspace
          key={current.user?.id || "guest"}
          account={current.user}
          onExit={exit}
        />
      </>
    );
  return (
    <AuthForm
      configured={current.configured}
      onLogin={login}
      onDemo={() => preview(true)}
      initialNotice={feedback}
    />
  );
}

function AuthForm({
  configured,
  onLogin,
  onDemo,
  initialNotice,
}: {
  configured: boolean;
  onLogin: () => Promise<void>;
  onDemo: () => void;
  initialNotice: string;
}) {
  const [screen, choose] = useState<Screen>("login");
  const [email, setEmail] = useState("");
  const [busy, wait] = useState(false);
  const [visible, show] = useState(false);
  const [notice, note] = useState(initialNotice);
  const [error, fail] = useState("");
  const [seconds, tick] = useState(0);
  const login = screen === "login",
    register = screen === "register",
    pending = screen === "pending";
  const passwordNeeded = login || register;
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => tick(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  function change(screen: Screen) {
    choose(screen);
    fail("");
    note("");
    show(false);
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!configured || busy) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") || "");
    fail("");
    note("");
    if (register && password !== form.get("confirm"))
      return fail("Passwords don’t match. Check both fields.");
    wait(true);
    try {
      const data = await send(
        passwordNeeded ? screen : "resend",
        email.trim(),
        passwordNeeded ? password : undefined,
      );
      if (data.user) {
        await onLogin();
        return;
      }
      if (data.pending) {
        change("pending");
        if (!login) tick(60);
        note(
          data.message ||
            (!register
              ? "If your address is awaiting confirmation, a new link is on its way."
              : ""),
        );
      }
    } catch (err) {
      fail(
        err instanceof Error && err.name === "Error"
          ? err.message
          : "Couldn’t connect. Please try again.",
      );
    } finally {
      wait(false);
    }
  }
  const resendBlocked = !passwordNeeded && seconds > 0;
  return (
    <div className="auth-page">
      <div className="auth-header">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          OJT<span>folio</span>
        </div>
        <button type="button" className="link" disabled={busy} onClick={onDemo}>
          Explore demo <ArrowRight />
        </button>
      </div>
      <main className="auth-frame">
        <aside className="auth-art">
          <div className="auth-kicker">
            <BookOpen /> Student workspace
          </div>
          <h2>
            Build your OJT
            <br />
            portfolio as you go.
          </h2>
          <p>
            Log training hours, prepare weekly reports, and organize your signed
            documents.
          </p>
        </aside>
        <section className="auth-fields">
          {!passwordNeeded && (
            <div className="mail-icon">
              <MailCheck />
            </div>
          )}
          <h1>
            {login
              ? "Welcome back"
              : register
                ? "Create an account"
                : pending
                  ? "Check your email"
                  : "Resend verification"}
          </h1>
          <p>
            {login ? (
              "Sign in to your student workspace."
            ) : register ? (
              "Use an email address you can access."
            ) : pending ? (
              <>
                If <strong>{email}</strong> needs verification, open the latest
                link in your inbox. Use this browser to sign in automatically.
              </>
            ) : (
              "Enter the email address you used to register."
            )}
          </p>
          {notice && (
            <div className="auth-notice" aria-live="polite">
              {notice}
            </div>
          )}
          {!configured && (
            <div className="auth-notice">
              This preview has no Supabase connection. Explore the demo, or set
              the two Supabase values in <code>.env.local</code> to enable
              accounts.
            </div>
          )}
          <form key={screen} onSubmit={submit}>
            {!pending && (
              <label>
                Email address
                <span className="entry">
                  <Mail />
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    maxLength={254}
                    placeholder="student@example.com"
                    disabled={!configured || busy}
                  />
                </span>
              </label>
            )}
            {passwordNeeded && (
              <>
                <label htmlFor="password">Password</label>
                <div className="entry password">
                  <KeyRound />
                  <input
                    name="password"
                    id="password"
                    type={visible ? "text" : "password"}
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    minLength={register ? 8 : 1}
                    maxLength={1024}
                    disabled={!configured || busy}
                    required
                    placeholder={
                      register ? "At least 8 characters" : "Enter your password"
                    }
                  />
                  <button
                    className="icon"
                    type="button"
                    onClick={() => show(!visible)}
                    aria-label={visible ? "Hide password" : "Show password"}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                {register && (
                  <label>
                    Confirm password
                    <span className="entry">
                      <KeyRound />
                      <input
                        name="confirm"
                        required
                        disabled={!configured || busy}
                        type={visible ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Repeat your password"
                      />
                    </span>
                  </label>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button
              className="primary submit"
              disabled={!configured || busy || resendBlocked}
            >
              {busy ? <LoaderCircle className="spin" /> : null}
              {login
                ? "Sign in"
                : register
                  ? "Create account"
                  : resendBlocked
                    ? "Resend in " + seconds + "s"
                    : "Resend verification email"}
              {!busy && !resendBlocked && <ArrowRight />}
            </button>
          </form>
          {passwordNeeded ? (
            <>
              <div className="auth-switch">
                {login ? "New to OJTfolio?" : "Already have an account?"}{" "}
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => change(login ? "register" : "login")}
                >
                  {login ? "Create an account" : "Sign in"}
                </button>
              </div>
              {login && (
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => change("resend")}
                >
                  Resend verification email
                </button>
              )}
            </>
          ) : (
            <>
              <button
                className="quiet"
                disabled={busy}
                onClick={() => change("login")}
              >
                <ArrowLeft /> Back to sign in
              </button>
              {pending && (
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => change("register")}
                >
                  Use a different email
                </button>
              )}
            </>
          )}
        </section>
      </main>
      <div className="guest-downloads">
        <BlankEvaluation>Download Appendix C (.docx)</BlankEvaluation>
        {process.env.NEXT_PUBLIC_SOURCE_KIT === "1" && (
          <a className="source-link" href="/OJTfolio.zip" download>
            Download project and setup guide
          </a>
        )}
      </div>
    </div>
  );
}
