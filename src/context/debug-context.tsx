"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

interface DebugSettings {
  prefillData: boolean;
  mockVideoGeneration: boolean;
}

interface DebugContextType {
  settings: DebugSettings;
  togglePrefillData: () => void;
  toggleMockVideoGeneration: () => void;
  resetSettings: () => void;
}

const DEFAULT_SETTINGS: DebugSettings = {
  prefillData: true, // Default to true for easier testing
  mockVideoGeneration: true, // Default to true to avoid accidental API calls
};

const DebugContext = createContext<DebugContextType | undefined>(undefined);

export function DebugProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<DebugSettings>(DEFAULT_SETTINGS);

  const togglePrefillData = useCallback(() => {
    setSettings((prev) => ({ ...prev, prefillData: !prev.prefillData }));
  }, []);

  const toggleMockVideoGeneration = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      mockVideoGeneration: !prev.mockVideoGeneration,
    }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return (
    <DebugContext.Provider
      value={{
        settings,
        togglePrefillData,
        toggleMockVideoGeneration,
        resetSettings,
      }}
    >
      {children}
    </DebugContext.Provider>
  );
}

export function useDebug() {
  const context = useContext(DebugContext);
  if (context === undefined) {
    throw new Error("useDebug must be used within a DebugProvider");
  }
  return context;
}
