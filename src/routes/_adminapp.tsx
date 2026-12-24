import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getStoredSession, setStoredSession } from "@/lib/auth-session";
import { getCurrentUser } from "@/lib/auth.functions";
import { AdminShell } from "@/components/admin/AdminShell";

export const Route = createFileRoute("/_adminapp")({
  ssr: false,
  beforeLoad: async () => {
    const session = getStoredSession();
    if (!session) throw redirect({ to: "/admin/login" });
    try {
      const { user } = await getCurrentUser();
      if (!user) {
        setStoredSession(null);
        throw redirect({ to: "/admin/login" });
      }
      return { user };
    } catch {
      setStoredSession(null);
      throw redirect({ to: "/admin/login" });
    }
  },
  component: () => (
    <AdminShell>
      <Outlet />
    </AdminShell>
  ),
  errorComponent: ({ error }) => (
    <div className="p-8 text-center">
      <h1 className="font-display text-xl">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : String(error)}
      </p>
    </div>
  ),
});
