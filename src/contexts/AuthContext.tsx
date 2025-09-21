import React, { createContext, useContext, useState, useEffect } from 'react';

export type UserRole = 'technician' | 'supervisor' | 'manager' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  plant: string;
  zone?: string;
  avatar?: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Mock users for demonstration
const mockUsers: Record<string, { password: string; user: User }> = {
  'tech@plant.com': {
    password: 'password',
    user: {
      id: '1',
      name: 'John Technician',
      email: 'tech@plant.com',
      role: 'technician',
      plant: 'Plant A',
      zone: 'Zone 1',
    },
  },
  'supervisor@plant.com': {
    password: 'password',
    user: {
      id: '2',
      name: 'Sarah Supervisor',
      email: 'supervisor@plant.com',
      role: 'supervisor',
      plant: 'Plant A',
    },
  },
  'manager@plant.com': {
    password: 'password',
    user: {
      id: '3',
      name: 'Mike Manager',
      email: 'manager@plant.com',
      role: 'manager',
      plant: 'All Plants',
    },
  },
  'admin@plant.com': {
    password: 'password',
    user: {
      id: '4',
      name: 'Admin User',
      email: 'admin@plant.com',
      role: 'admin',
      plant: 'All Plants',
    },
  },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for stored user session
    const storedUser = localStorage.getItem('plant-ops-user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const mockUser = mockUsers[email];
    if (mockUser && mockUser.password === password) {
      setUser(mockUser.user);
      localStorage.setItem('plant-ops-user', JSON.stringify(mockUser.user));
    } else {
      throw new Error('Invalid credentials');
    }
    
    setIsLoading(false);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('plant-ops-user');
  };

  const value = {
    user,
    login,
    logout,
    isLoading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};