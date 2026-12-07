/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import SchoolLoginScreen from './components/SchoolLoginScreen';
import SetupScreen from './components/SetupScreen';
import PresentationScreen from './components/PresentationScreen';
import StageEffectsOverlay from './components/StageEffectsOverlay';
import {
  Question,
  ClassData,
  SelectionMode,
  ClassSelectionConfig,
  StudentItem,
  SchoolProfile,
} from './types';
import { VoiceGenderPreference } from './utils/speechHelper';
import { SchoolProvider } from './context/SchoolContext';
import { ThemeProvider, useAppTheme } from './context/ThemeContext';
import {
  loadActiveSchoolProfile,
  saveActiveSchoolProfile,
} from './utils/schoolProfile';

function AppShell() {
  const { theme } = useAppTheme();

  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(() =>
    loadActiveSchoolProfile()
  );
  const [hasEnteredPortal, setHasEnteredPortal] = useState<boolean>(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('class_stt');
  const [classConfig, setClassConfig] = useState<ClassSelectionConfig>({
    grade10: true,
    grade11: true,
    grade12: true,
    maxSTT: 40,
  });
  const [customStudents, setCustomStudents] = useState<StudentItem[]>([]);
  const [voicePreference, setVoicePreference] = useState<VoiceGenderPreference>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('vts_voice_preference');
      if (stored) return stored as VoiceGenderPreference;
    }
    return 'aoede';
  });
  const [mode, setMode] = useState<'setup' | 'presentation'>('setup');

  // Keep browser tab title synced with active school
  useEffect(() => {
    if (hasEnteredPortal && schoolProfile.fullName) {
      document.title = `Trình chiếu câu hỏi tương tác — ${schoolProfile.fullName}`;
    } else {
      document.title = 'Trình chiếu câu hỏi tương tác';
    }
  }, [hasEnteredPortal, schoolProfile.fullName]);

  const handleEnterApp = (profile: SchoolProfile) => {
    setSchoolProfile(profile);
    saveActiveSchoolProfile(profile);
    setHasEnteredPortal(true);
    setMode('setup');
  };

  const handleReturnToPortal = () => {
    setMode('setup');
    setHasEnteredPortal(false);
  };

  if (!hasEnteredPortal) {
    return (
      <div className={`min-h-screen relative transition-colors duration-300 ${theme.pageCanvas}`}>
        <StageEffectsOverlay />
        <div className="relative z-10">
          <SchoolLoginScreen
            initialProfile={schoolProfile}
            onEnterApp={handleEnterApp}
          />
        </div>
      </div>
    );
  }

  return (
    <SchoolProvider
      school={schoolProfile}
      setSchool={(next) => {
        setSchoolProfile(next);
        saveActiveSchoolProfile(next);
      }}
      onReturnToPortal={handleReturnToPortal}
    >
      <div
        key={schoolProfile.schoolId}
        className={`min-h-screen relative font-sans selection:bg-amber-300 selection:text-slate-950 transition-colors duration-300 ${theme.pageCanvas}`}
      >
        <StageEffectsOverlay />
        <div className="relative z-10">
          {mode === 'setup' ? (
            <SetupScreen
              onStart={(q, selMode, cfg, students, cList, voicePref) => {
                setQuestions(q);
                setSelectionMode(selMode);
                setClassConfig(cfg);
                setCustomStudents(students);
                setClasses(cList);
                setVoicePreference(voicePref);
                setMode('presentation');
              }}
            />
          ) : (
            <PresentationScreen
              questions={questions}
              selectionMode={selectionMode}
              classConfig={classConfig}
              customStudents={customStudents}
              classes={classes}
              voicePreference={voicePreference}
              onBack={() => setMode('setup')}
            />
          )}
        </div>
      </div>
    </SchoolProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}
