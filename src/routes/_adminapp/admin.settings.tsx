import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import {
  changePassword,
  confirmEmailChangeOtp,
  getCurrentUser,
  requestEmailChangeOtp,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} from "@/lib/auth.functions";
import { getStoredSession, setStoredSession } from "@/lib/auth-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { PageHeader } from "@/components/admin/AdminShell";

export const Route = createFileRoute("/_adminapp/admin/settings")({
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const [email, setEmail] = useState("");
  const [loadingUser, setLoadingUser] = useState(true);

  // Change email (OTP flow)
  const [newEmail, setNewEmail] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailStep, setEmailStep] = useState<"input" | "otp">("input");
  const [emailLoading, setEmailLoading] = useState(false);

  // Change password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Forgot / Reset password (OTP flow)
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetStep, setResetStep] = useState<"email" | "verify">("email");
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadUser() {
      try {
        const { user } = await getCurrentUser();
        if (!mounted) return;
        const currentEmail = user?.email ?? "";
        setEmail(currentEmail);
        setForgotEmail(currentEmail);
      } catch (err) {
        if (!mounted) return;
        toast.error(err instanceof Error ? err.message : "Unable to load account");
      } finally {
        if (mounted) setLoadingUser(false);
      }
    }

    loadUser();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleRequestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = newEmail.trim().toLowerCase();
    if (!trimmedEmail) {
      toast.error("Please enter a new email address.");
      return;
    }
    if (trimmedEmail === email.toLowerCase()) {
      toast.error("This is already your current email.");
      return;
    }

    setEmailLoading(true);
    try {
      await requestEmailChangeOtp({ data: { newEmail: trimmedEmail } });
      setNewEmail(trimmedEmail);
      setEmailStep("otp");
      toast.success("Verification code sent to your new email address.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to request email change");
    } finally {
      setEmailLoading(false);
    }
  }

  async function handleConfirmEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailLoading(true);
    try {
      const res = await confirmEmailChangeOtp({
        data: { newEmail: newEmail.trim().toLowerCase(), code: emailOtp.trim() },
      });
      setEmail(res.email);
      setForgotEmail(res.email);
      const session = getStoredSession();
      if (session) {
        setStoredSession({
          ...session,
          user: { ...session.user, email: res.email },
        });
      }
      setNewEmail("");
      setEmailOtp("");
      setEmailStep("input");
      toast.success("Admin email updated successfully.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid or expired code");
    } finally {
      setEmailLoading(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newPassword) {
      toast.error("Enter a new password.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword({
        data: {
          currentPassword: currentPassword || undefined,
          newPassword,
        },
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed successfully.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to change password");
    } finally {
      setPasswordLoading(false);
    }
  }

  async function handleSendResetOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = forgotEmail.trim().toLowerCase();
    if (!trimmedEmail) {
      toast.error("Enter your email address.");
      return;
    }

    setForgotLoading(true);
    try {
      await requestPasswordResetOtp({ data: { email: trimmedEmail } });
      setForgotEmail(trimmedEmail);
      setResetStep("verify");
      toast.success("Password reset code sent. Check your inbox.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to send reset code");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleConfirmResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resetNewPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setForgotLoading(true);
    try {
      await resetPasswordWithOtp({
        data: {
          email: forgotEmail.trim().toLowerCase(),
          code: resetOtp.trim(),
          newPassword: resetNewPassword,
        },
      });
      setResetOtp("");
      setResetNewPassword("");
      setResetConfirmPassword("");
      setResetStep("email");
      toast.success("Your password has been reset successfully.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to reset password");
    } finally {
      setForgotLoading(false);
    }
  }

  if (loadingUser) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading account...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Account Settings"
        description="Manage your SRSJ admin email and password."
      />

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" />
              Account Information
            </CardTitle>
            <CardDescription>Your current administrator account.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-xs text-muted-foreground">Current admin email</p>
              <p className="mt-1 font-medium">{email || "No email found"}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Change Email
            </CardTitle>
            <CardDescription>
              Update the email address used to log into the admin panel.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {emailStep === "input" ? (
              <form onSubmit={handleRequestEmailChange} className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="current-email" className="text-sm font-medium">
                    Current email
                  </label>
                  <Input id="current-email" value={email} disabled />
                </div>

                <div className="space-y-2">
                  <label htmlFor="new-email" className="text-sm font-medium">
                    New email
                  </label>
                  <Input
                    id="new-email"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="new@email.com"
                    autoComplete="email"
                  />
                </div>

                <Button type="submit" disabled={emailLoading}>
                  {emailLoading ? "Sending code..." : "Send Verification Code"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleConfirmEmailChange} className="space-y-5">
                <p className="text-sm text-muted-foreground">
                  Enter the 6-digit code sent to <strong>{newEmail}</strong>.
                </p>
                <div className="space-y-2">
                  <label htmlFor="email-otp" className="text-sm font-medium">
                    Verification code
                  </label>
                  <Input
                    id="email-otp"
                    inputMode="numeric"
                    maxLength={6}
                    value={emailOtp}
                    onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={emailLoading || emailOtp.length !== 6}>
                    {emailLoading ? "Verifying..." : "Confirm Email Change"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEmailStep("input");
                      setEmailOtp("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Change Password
            </CardTitle>
            <CardDescription>
              Set or update your admin password. Leave current password blank if you have only used OTP sign-in.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="current-password" className="text-sm font-medium">
                  Current password (if set)
                </label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  autoComplete="current-password"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="new-password" className="text-sm font-medium">
                  New password
                </label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  autoComplete="new-password"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="confirm-password" className="text-sm font-medium">
                  Confirm new password
                </label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                />
              </div>

              <Button type="submit" disabled={passwordLoading}>
                {passwordLoading ? "Changing password..." : "Change Password"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Reset Password via Email OTP
            </CardTitle>
            <CardDescription>
              Send a 6-digit password reset code to your admin email.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {resetStep === "email" ? (
              <form onSubmit={handleSendResetOtp} className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="forgot-email" className="text-sm font-medium">
                    Admin email
                  </label>
                  <Input
                    id="forgot-email"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="admin@email.com"
                    autoComplete="email"
                  />
                </div>
                <Button type="submit" variant="outline" disabled={forgotLoading}>
                  {forgotLoading ? "Sending..." : "Send Reset Code"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleConfirmResetPassword} className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="reset-otp" className="text-sm font-medium">
                    6-digit reset code
                  </label>
                  <Input
                    id="reset-otp"
                    inputMode="numeric"
                    maxLength={6}
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="reset-new-password" className="text-sm font-medium">
                    New password
                  </label>
                  <Input
                    id="reset-new-password"
                    type="password"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    autoComplete="new-password"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="reset-confirm-password" className="text-sm font-medium">
                    Confirm new password
                  </label>
                  <Input
                    id="reset-confirm-password"
                    type="password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    autoComplete="new-password"
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={forgotLoading || resetOtp.length !== 6}>
                    {forgotLoading ? "Resetting..." : "Reset Password"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setResetStep("email");
                      setResetOtp("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="flex gap-3 rounded-lg border border-border bg-muted/30 p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Security</p>
            <p className="mt-1">
              Passwords are stored only as salted scrypt hashes in your MySQL database, and sessions use SHA-256 hashed tokens.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
