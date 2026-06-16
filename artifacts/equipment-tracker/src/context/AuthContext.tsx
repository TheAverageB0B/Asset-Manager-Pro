import React, { createContext, useContext } from "react";
import { useGetMe, AuthUser } from "@workspace/api-client-react";

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  error: Error | null;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data: user, isLoading, error } = useGetMe();

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error: error as Error | null,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

const AUTH_FALLBACK: AuthContextType = {
  user: null,
  isLoading: true,
  error: null,
  isAuthenticated: false,
};

export function useAuth() {
  // During Vite HMR a new context object is created but the old AuthProvider
  // is still in the tree, so useContext briefly returns undefined.
  // Returning a loading fallback prevents a crash; in production this never fires.
  return useContext(AuthContext) ?? AUTH_FALLBACK;
}
