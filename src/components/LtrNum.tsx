import React from 'react';

interface LtrNumProps {
  children: React.ReactNode;
  className?: string;
  mono?: boolean;
}

export const LtrNum: React.FC<LtrNumProps> = ({ children, className = '', mono = false }) => {
  return (
    <span
      dir="ltr"
      className={`inline-block tabular-nums ${mono ? 'font-mono' : ''} ${className}`}
    >
      {children}
    </span>
  );
};
