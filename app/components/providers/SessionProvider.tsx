"use client";

import { createContext, useContext, useMemo, useState } from "react";

export interface SessionUser {
  userId: number;
  steamId?: string;
  username?: string;
  avatar?: string;
}

interface SessionContextValue {
  user: SessionUser | null;
  setUser: (user: SessionUser | null) => void;
}

const NOOP_SET_USER = () => {};
const SessionContext = createContext<SessionContextValue>({
  user: null,
  setUser: NOOP_SET_USER,
});

export function SessionProvider({
  initialUser,
  children,
}: {
  initialUser: SessionUser | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const value = useMemo(() => ({ user, setUser }), [user]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionUser() {
  return useContext(SessionContext);
}
