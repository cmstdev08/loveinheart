import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, className = '', ...props }) => (
  <div className="space-y-1.5">
    {label && (
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
    )}
    <input
      className={`w-full rounded-xl border border-[#e8eae6] dark:border-[#2a312d] bg-[#fafaf9] dark:bg-[#151917] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-fern-500/30 focus:border-fern-500 transition-all ${className}`}
      {...props}
    />
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
);

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea: React.FC<TextareaProps> = ({ label, error, className = '', ...props }) => (
  <div className="space-y-1.5">
    {label && (
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
    )}
    <textarea
      className={`w-full rounded-xl border border-[#e8eae6] dark:border-[#2a312d] bg-[#fafaf9] dark:bg-[#151917] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-fern-500/30 focus:border-fern-500 transition-all ${className}`}
      {...props}
    />
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
);
