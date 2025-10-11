import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { sessionService } from './sessions';

export interface User {
  id: string;
  displayName: string;
  avatarUrl?: string;
  email?: string;
  isOwner?: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (displayName: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initializeAuth();
  }, []);

  const initializeAuth = async () => {
    try {
      // First try to get Spark user (GitHub authenticated)
      const sparkUser = await window.spark.user();
      if (sparkUser && sparkUser.login) {
        const user = {
          id: sparkUser.id.toString(),
          displayName: sparkUser.login,
          avatarUrl: sparkUser.avatarUrl,
          email: sparkUser.email,
          isOwner: sparkUser.isOwner
        };
        setUser(user);
        
        // Create backend auth token for API calls
        try {
          await sessionService.createAuthToken(user);
        } catch (error) {
          console.error('Failed to create auth token:', error);
        }
        
        setIsLoading(false);
        return;
      }

      // If no Spark user, check for stored guest user
      const guestUser = await window.spark.kv.get<User>('echolive_guest_user');
      if (guestUser) {
        setUser(guestUser);
        
        // Create backend auth token for guest user
        try {
          await sessionService.createAuthToken(guestUser);
        } catch (error) {
          console.error('Failed to create auth token for guest:', error);
        }
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
    }
    setIsLoading(false);
  };

  const login = async (displayName: string) => {
    try {
      // Try to get Spark user first
      const sparkUser = await window.spark.user();
      if (sparkUser && sparkUser.login) {
        const user = {
          id: sparkUser.id.toString(),
          displayName: sparkUser.login,
          avatarUrl: sparkUser.avatarUrl,
          email: sparkUser.email,
          isOwner: sparkUser.isOwner
        };
        setUser(user);
        
        // Create backend auth token
        await sessionService.createAuthToken(user);
        return;
      }

      // Create guest user if no GitHub auth
      const guestUser: User = {
        id: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        displayName: displayName.trim()
      };
      
      // Create backend auth token first
      await sessionService.createAuthToken(guestUser);
      
      // Store guest user locally
      await window.spark.kv.set('echolive_guest_user', guestUser);
      setUser(guestUser);
    } catch (error) {
      console.error('Login error:', error);
      throw new Error('Failed to create user session');
    }
  };

  const logout = async () => {
    try {
      await window.spark.kv.delete('echolive_guest_user');
      await window.spark.kv.delete('echolive_auth_token');
    } catch (error) {
      console.error('Logout error:', error);
    }
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    login,
    logout,
    isLoading,
  };

  return React.createElement(
    AuthContext.Provider,
    { value },
    children
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export { AuthContext };