import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [role, setRole] = useState(null);

  useEffect(() => {
    const savedRole = sessionStorage.getItem('tracker_role');
    if (savedRole === 'admin' || savedRole === 'partner') {
      setRole(savedRole);
    }
  }, []);

  const login = (pin) => {
    const adminPin = import.meta.env.VITE_ADMIN_PIN;
    const partnerPin = import.meta.env.VITE_PARTNER_PIN;

    if (pin === adminPin) {
      setRole('admin');
      sessionStorage.setItem('tracker_role', 'admin');
      return 'admin';
    } else if (pin === partnerPin) {
      setRole('partner');
      sessionStorage.setItem('tracker_role', 'partner');
      return 'partner';
    }
    return null;
  };

  const logout = () => {
    setRole(null);
    sessionStorage.removeItem('tracker_role');
  };

  return (
    <AuthContext.Provider value={{
      role,
      login,
      logout,
      isAdmin: role === 'admin',
      isPartner: role === 'partner',
      isAuthenticated: !!role,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
