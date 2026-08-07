import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemePalette = 'indigo' | 'emerald' | 'violet' | 'amber' | 'aureolin' | 'lime';

interface ThemeContextType {
  themePalette: ThemePalette;
  isDark: boolean;
  setThemePalette: (palette: ThemePalette) => void;
  toggleDarkMode: () => void;
  setDarkMode: (dark: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  themePalette: 'indigo',
  isDark: false,
  setThemePalette: () => {},
  toggleDarkMode: () => {},
  setDarkMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themePalette, setThemePaletteState] = useState<ThemePalette>(() => {
    const saved = localStorage.getItem('prioris_theme_palette') as ThemePalette;
    const validPalettes: ThemePalette[] = ['indigo', 'emerald', 'violet', 'amber', 'aureolin', 'lime'];
    return validPalettes.includes(saved) ? saved : 'indigo';
  });

  const [isDark, setIsDarkState] = useState<boolean>(() => {
    const saved = localStorage.getItem('prioris_theme_dark');
    if (saved !== null) {
      return saved === 'true';
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Apply classes and attributes to <html>
  useEffect(() => {
    const root = document.documentElement;
    
    // Set theme attribute
    root.setAttribute('data-theme', themePalette);
    localStorage.setItem('prioris_theme_palette', themePalette);

    // Set dark class
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('prioris_theme_dark', 'true');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('prioris_theme_dark', 'false');
    }
  }, [themePalette, isDark]);

  const setThemePalette = (palette: ThemePalette) => {
    setThemePaletteState(palette);
  };

  const toggleDarkMode = () => {
    setIsDarkState(prev => !prev);
  };

  const setDarkMode = (dark: boolean) => {
    setIsDarkState(dark);
  };

  return (
    <ThemeContext.Provider value={{
      themePalette,
      isDark,
      setThemePalette,
      toggleDarkMode,
      setDarkMode
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
