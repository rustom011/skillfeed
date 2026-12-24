"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, LogIn } from "lucide-react";
import { loginAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/toast-provider";
import { siteConfig } from "@/config/site";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginAction({ email, password, next });
      if (!res.success) {
        setError(res.error ?? "Login failed.");
        return;
      }
      toast({ title: `Welcome back to ${siteConfig.name}!`, variant: "success" });
      router.push(res.data?.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sf-card p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-text">
          Sign in
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Log today&apos;s coding progress and keep your streak alive.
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
            htmlFor="login-email"
            className="block text-xs font-semibold text-text-secondary mb-1.5"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              id="login-email"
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
            htmlFor="login-password"
            className="block text-xs font-semibold text-text-secondary mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="sf-input pl-9"
            />
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          loading={loading}
          className="w-full"
        >
          <LogIn className="h-4 w-4" />
          Sign in to {siteConfig.name}
        </Button>
      </form>

      <p className="text-center text-sm text-text-secondary">
        New to {siteConfig.name}?{" "}
        <Link
          href="/signup"
          className="font-semibold text-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="sf-card p-8 text-center text-sm text-text-muted">
          Loading sign in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
