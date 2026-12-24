import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { getSessionUser, type AuthUser } from "./auth.server";

export const requireAuth = createMiddleware({
  type: "function",
}).server(async ({ next }) => {
  const authHeader = getRequestHeader("authorization");
  if (!authHeader) {
    throw new Error("Authentication failed: Authorization header missing.");
  }

  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    throw new Error("Authentication failed: Invalid Authorization header.");
  }

  const token = match[1].trim();
  const user: AuthUser | null = await getSessionUser(token);

  if (!user) {
    throw new Error("Authentication failed: Session invalid or expired.");
  }

  return next({
    context: {
      userId: user.id,
      user,
      token,
    },
  });
});
