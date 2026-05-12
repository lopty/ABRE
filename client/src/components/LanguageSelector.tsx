import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { supportedLanguages } from '../utils/translations';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Globe } from 'lucide-react';

interface LanguageSelectorProps {
  variant?: 'default' | 'compact';
  className?: string;
}

export function LanguageSelector({ variant = 'default', className = '' }: LanguageSelectorProps) {
  const { language, setLanguage, t } = useLanguage();

  const currentLanguage = supportedLanguages.find(lang => lang.code === language);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {variant === 'default' && (
        <Globe className="h-4 w-4 text-muted-foreground" />
      )}
      
      <Select value={language} onValueChange={setLanguage}>
        <SelectTrigger className={variant === 'compact' ? 'w-auto border-0 bg-transparent shadow-none h-8' : 'w-[180px]'}>
          <SelectValue>
            {variant === 'compact' ? (
              <div className="flex items-center gap-2">
                <Globe className="h-3 w-3" />
                <span className="text-sm">{currentLanguage?.code.toUpperCase()}</span>
              </div>
            ) : (
              currentLanguage?.nativeName || 'English'
            )}
          </SelectValue>
        </SelectTrigger>
        
        <SelectContent>
          {supportedLanguages.map((lang) => (
            <SelectItem key={lang.code} value={lang.code}>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">{lang.nativeName}</span>
                <span className="text-xs text-muted-foreground">({lang.name})</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}