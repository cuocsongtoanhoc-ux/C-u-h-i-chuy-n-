import React, { createContext, useContext } from 'react';
import { SchoolProfile } from '../types';
import { DEFAULT_VTS_PROFILE } from '../utils/schoolProfile';

interface SchoolContextValue {
  school: SchoolProfile;
  setSchool: (profile: SchoolProfile) => void;
  onReturnToPortal: () => void;
}

const SchoolContext = createContext<SchoolContextValue>({
  school: DEFAULT_VTS_PROFILE,
  setSchool: () => {},
  onReturnToPortal: () => {},
});

export function SchoolProvider({
  school,
  setSchool,
  onReturnToPortal,
  children,
}: SchoolContextValue & { children: React.ReactNode }) {
  return (
    <SchoolContext.Provider value={{ school, setSchool, onReturnToPortal }}>
      {children}
    </SchoolContext.Provider>
  );
}

export function useSchool(): SchoolContextValue {
  return useContext(SchoolContext);
}
