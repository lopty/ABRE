import { useEffect, useState } from 'react';
import { User } from '@shared/schema';

// Custom hook to listen for user updates across components
export const useUserUpdates = (initialUser?: User) => {
  const [user, setUser] = useState<User | undefined>(initialUser);

  useEffect(() => {
    const handleUserUpdate = (event: CustomEvent<User>) => {
      setUser(event.detail);
    };

    // Listen for user updates
    window.addEventListener('userUpdated', handleUserUpdate as EventListener);

    return () => {
      window.removeEventListener('userUpdated', handleUserUpdate as EventListener);
    };
  }, []);

  return user;
};

// Hook to get updated user data for a specific user ID
export const useUserData = (userId: string, users: User[]) => {
  const [userData, setUserData] = useState<User | undefined>(
    users.find(u => u.id === userId)
  );

  useEffect(() => {
    // Update userData when users array changes
    setUserData(users.find(u => u.id === userId));
  }, [userId, users]);

  useEffect(() => {
    const handleUserUpdate = (event: CustomEvent<User>) => {
      // If the updated user matches our userId, update local state
      if (event.detail.id === userId) {
        setUserData(event.detail);
      }
    };

    window.addEventListener('userUpdated', handleUserUpdate as EventListener);

    return () => {
      window.removeEventListener('userUpdated', handleUserUpdate as EventListener);
    };
  }, [userId]);

  return userData;
};