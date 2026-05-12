import React from 'react';
import customGPSIconPath from "@assets/daily inspiration-min copy-min_1755618696321.png";

interface CustomGPSIconProps {
  className?: string;
  size?: number;
}

export function CustomGPSIcon({ className = "", size = 24 }: CustomGPSIconProps) {
  return (
    <img 
      src={customGPSIconPath} 
      alt="Performance GPS"
      className={className}
      style={{ width: size, height: size }}
    />
  );
}