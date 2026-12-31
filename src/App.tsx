/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import SchoolLoginScreen from './components/SchoolLoginScreen';
import SetupScreen from './components/SetupScreen';
import PresentationScreen from './components/PresentationScreen';
import StageEffectsOverlay from './components/StageEffectsOverlay';
import WelcomePiano from './components/WelcomePiano';
import AmbientBackground from './components/AmbientBackground';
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
  parseSchoolProfileFromUrl,
  saveActiveSchoolProfile,
} from './utils/schoolProfile';

function AppShell() {
  const { theme, resetTransientEffects } = useAppTheme();

  const [initialUrlProfile] = useState<SchoolProfile | null>(() => parseSchoolProfileFromUrl());
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(
    () => initialUrlProfile || loadActiveSchoolProfile()
  );
  // If user opened via a direct ?school=... shareable link, enter directly into that school's workspace
  const [hasEnteredPortal, setHasEnteredPortal] = useState<boolean>(() => Boolean(initialUrlProfile));

  const [questions, setQuestions] = useState<Question[]>([]);
  const [sessionTitle, setSessionTitle] = useState<string>('');
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('class_stt');
  const [classConfig, setClassConfig] = useState<ClassSelectionConfig>({
    grade10: true,
    grade11: true,
    grade12: true,
    maxSTT: 40,
  });
  const [customStudents, setCustomStudents] = useState<StudentItem[]>([]);
  const [avoidRepeatPlayers, setAvoidRepeatPlayers] = useState<boolean>(true);
  const [voicePreference, setVoicePreference] = useState<VoiceGenderPreference>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('vts_voice_preference');
      if (stored) return stored as VoiceGenderPreference;
    }
    return 'aoede';
  });
  const [mode, setMode] = useState<'setup' | 'presentation'>('setup');

  // Persist URL-launched profile if present
  useEffect(() => {
    if (initialUrlProfile) {
      saveActiveSchoolProfile(initialUrlProfile);
    }
  }, [initialUrlProfile]);

  // Keep browser tab title synced with active school
  useEffect(() => {
    if (hasEnteredPortal && schoolProfile.fullName) {
      document.title = `Trình chiếu câu hỏi tương tác — ${schoolProfile.fullName}`;
    } else {
      document.title = 'Trình chiếu câu hỏi tương tác';
    }
  }, [hasEnteredPortal, schoolProfile.fullName]);

  const handleEnterApp = (profile: SchoolProfile) => {
    resetTransientEffects();
    setSchoolProfile(profile);
    saveActiveSchoolProfile(profile);
    setHasEnteredPortal(true);
    setMode('setup');
  };

  const handleReturnToPortal = () => {
    resetTransientEffects();
    setMode('setup');
    setHasEnteredPortal(false);
  };

  const handleExitPresentation = () => {
    resetTransientEffects();
    setMode('setup');
  };

  if (!hasEnteredPortal) {
    return (
      <div className={`min-h-dvh relative transition-colors duration-300 ${theme.pageCanvas}`}>
        <AmbientBackground />
        <WelcomePiano />
        <StageEffectsOverlay enableInteractiveBursts={false} />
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
        className={`min-h-dvh relative font-sans selection:bg-amber-300 selection:text-slate-950 transition-colors duration-300 ${theme.pageCanvas}`}
      >
        {mode === 'setup' && <AmbientBackground />}
        <StageEffectsOverlay enableInteractiveBursts={mode === 'presentation'} />
        <div className="relative z-10">
          {/* Keep SetupScreen mounted (hidden while presenting) so returning never loses unsaved questions or settings */}
          <div className={mode === 'setup' ? '' : 'hidden'} aria-hidden={mode !== 'setup'}>
            <SetupScreen
              onStart={(q, selMode, cfg, students, cList, voicePref, meta) => {
                setQuestions(q);
                setSelectionMode(selMode);
                setClassConfig(cfg);
                setCustomStudents(students);
                setClasses(cList);
                setVoicePreference(voicePref);
                setSessionTitle(meta?.sessionTitle || '');
                setAvoidRepeatPlayers(meta?.avoidRepeatPlayers ?? true);
                setMode('presentation');
              }}
            />
          </div>

          {mode === 'presentation' && (
            <PresentationScreen
              questions={questions}
              sessionTitle={sessionTitle}
              selectionMode={selectionMode}
              classConfig={classConfig}
              customStudents={customStudents}
              classes={classes}
              voicePreference={voicePreference}
              initialAvoidRepeat={avoidRepeatPlayers}
              onBack={handleExitPresentation}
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
