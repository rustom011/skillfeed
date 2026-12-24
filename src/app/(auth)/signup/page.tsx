"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, AtSign, Mail, Lock, UserPlus, CheckCircle2 } from "lucide-react";
import { signupAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/toast-provider";
import { sanitizeUsername } from "@/lib/utils";
import { siteConfig } from "@/config/site";

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmedMsg, setConfirmedMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmedMsg(null);
    setLoading(true);
    try {
      const res = await signupAction({ fullName, username, email, password });
      if (!res.success) {
        setError(res.error ?? "Signup failed.");
        return;
      }
      if (res.data?.needsEmailConfirmation) {
        setConfirmedMsg(
          res.message ?? "Check your inbox to confirm your email address."
        );
        return;
      }
      toast({
        title: `Welcome to ${siteConfig.name}!`,
        description: "Your coding accountability account is ready.",
        variant: "success",
      });
      router.push("/");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (confirmedMsg) {
    return (
      <div className="sf-card p-6 sm:p-8 space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-text">Check your email</h2>
        <p className="text-sm text-text-secondary leading-relaxed">{confirmedMsg}</p>
        <Link href="/login" className="inline-block">
          <Button variant="outline">Back to Sign In</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="sf-card p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-text">
          Join {siteConfig.name}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Build streaks, solve POTD, and level up alongside your friends.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="signup-name"
            className="block text-xs font-semibold text-text-secondary mb-1.5"
          >
            Full name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              id="signup-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Sharma"
              className="sf-input pl-9"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="signup-username"
            className="block text-xs font-semibold text-text-secondary mb-1.5"
          >
            Username
          </label>
          <div className="relative">
            <AtSign className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              id="signup-username"
              type="text"
              required
              minLength={3}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
              placeholder="alex_codes"
              className="sf-input pl-9"
            />
          </div>
          <p className="mt-1 text-[11px] text-text-muted">
            Lowercase letters, numbers, and underscores only.
          </p>
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-xs font-semibold text-text-secondary mb-1.5"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              id="signup-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="sf-input pl-9"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-xs font-semibold text-text-secondary mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              id="signup-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="sf-input pl-9"
            />
          </div>
        </div>

        <Button type="submit" size="lg" loading={loading} className="w-full">
          <UserPlus className="h-4 w-4" />
          Create account
        </Button>
      </form>

      <p className="text-center text-sm text-text-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
