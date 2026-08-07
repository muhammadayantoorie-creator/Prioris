import React, { useState } from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'custom';
  showText?: boolean;
  textClassName?: string;
  variant?: 'image' | 'svg';
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showText = false,
  textClassName = '',
  variant = 'svg'
}) => {
  const [imgError, setImgError] = useState(false);

  const sizeMap = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
    '2xl': 'w-24 h-24',
    custom: ''
  };

  const dimensionClass = sizeMap[size] || className;

  const renderSvgLogo = () => (
    <svg
      viewBox="0 0 500 500"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full drop-shadow-md transition-transform hover:scale-105 duration-300"
    >
      <defs>
        <linearGradient id="logoHexGrad" x1="50" y1="50" x2="450" y2="450" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--c-secondary, #3D2B1F)" />
          <stop offset="50%" stopColor="var(--c-primary, #FDEE00)" />
          <stop offset="100%" stopColor="var(--c-accent, #FFD54F)" />
        </linearGradient>

        <linearGradient id="logoFeatherGrad" x1="150" y1="350" x2="380" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--c-secondary, #3D2B1F)" />
          <stop offset="50%" stopColor="var(--c-primary, #FDEE00)" />
          <stop offset="100%" stopColor="var(--c-accent, #FFD54F)" />
        </linearGradient>

        <filter id="logoGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Hexagon Frame */}
      <path
        d="M 250 50 
           L 410 142 
           C 425 151, 435 168, 435 185 
           L 435 315 
           C 435 332, 425 349, 410 358 
           L 250 450 
           C 235 459, 215 459, 200 450 
           L 90 358 
           C 75 349, 65 332, 65 315 
           L 65 185 
           C 65 168, 75 151, 90 142 
           L 200 50 
           C 215 41, 235 41, 250 50 Z"
        fill="none"
        stroke="url(#logoHexGrad)"
        strokeWidth="48"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Overlapping Feather Quill Pen */}
      <g filter="url(#logoGlow)">
        {/* Quill Body / Vane */}
        <path
          d="M 215 385 
             C 200 330, 210 270, 245 210 
             C 275 160, 315 125, 365 105 
             C 370 103, 375 108, 372 113 
             C 350 155, 345 180, 352 215 
             C 358 245, 340 275, 305 310 
             C 270 345, 235 375, 215 385 Z"
          fill="url(#logoFeatherGrad)"
        />

        {/* Vane Feather Cutout Notches */}
        <path
          d="M 330 145 C 315 165, 305 185, 310 200 C 295 180, 305 160, 330 145 Z"
          fill="#FFFFFF"
          opacity="0.25"
        />
        <path
          d="M 285 215 C 270 235, 260 255, 265 270 C 250 250, 260 230, 285 215 Z"
          fill="#FFFFFF"
          opacity="0.25"
        />

        {/* Central Spine */}
        <path
          d="M 205 400 C 220 350, 255 260, 368 110"
          stroke="var(--c-surface, #FFFFFF)"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );

  if (variant === 'svg' || imgError) {
    return (
      <div className={`relative flex items-center justify-center shrink-0 ${dimensionClass} ${className}`}>
        {renderSvgLogo()}

        {showText && (
          <span className={`font-black text-theme-primary tracking-tight ml-2.5 ${textClassName}`}>
            Prioris <span className="text-theme-brand">AI</span>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${dimensionClass} ${className}`}>
      <img
        src="/logo.jpg"
        alt="Prioris AI Logo"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-contain rounded-xl shadow-sm transition-transform hover:scale-105"
      />
      {showText && (
        <span className={`font-black text-theme-primary tracking-tight ml-2.5 ${textClassName}`}>
          Prioris <span className="text-theme-brand">AI</span>
        </span>
      )}
    </div>
  );
};

export default Logo;
