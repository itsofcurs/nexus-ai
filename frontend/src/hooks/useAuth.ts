import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { loginWithGoogle, logout } from '../services/firebase';

export const useAuth = () => {
  const { user, loading, initialize } = useAuthStore();

  useEffect(() => {
    const unsubscribe = initialize();
    return () => {
      // @ts-ignore
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [initialize]);

  return {
    user,
    loading,
    login: loginWithGoogle,
    logout,
  };
};
