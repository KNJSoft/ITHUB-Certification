import React, { useMemo } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { COUNTRIES, findCountryByNameOrCode, getCountryFlag } from '../utils/countries';
import { cn } from '../lib/utils';

interface CountrySelectProps {
  id?: string;
  value: string;
  countryCode?: string;
  onChange: (countryName: string, countryCode: string) => void;
  variant?: 'student' | 'admin';
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export const CountrySelect: React.FC<CountrySelectProps> = ({
  id,
  value,
  countryCode,
  onChange,
  variant = 'student',
  placeholder = 'Sélectionner un pays...',
  required = false,
  disabled = false,
  className,
}) => {
  const matched = useMemo(
    () => findCountryByNameOrCode(value, countryCode),
    [value, countryCode],
  );

  const selectedValue = matched ? matched.name : value.trim();
  const hasCustomValue = Boolean(selectedValue && !matched);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextName = e.target.value;
    if (!nextName) {
      onChange('', '');
      return;
    }
    const found = findCountryByNameOrCode(nextName, null);
    onChange(found ? found.name : nextName, found ? found.code : '');
  };

  const focusClass =
    variant === 'admin'
      ? 'border-[#7c3aed35] focus:ring-[#7c3aed]/50 focus:border-[#7c3aed]'
      : 'border-[#334155] focus:ring-[#2563eb]/60 focus:border-[#2563eb]';

  const iconColor = variant === 'admin' ? 'text-[#a78bfa]' : 'text-[#60a5fa]';

  return (
    <div className="relative group">
      <div className={cn('absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none', iconColor)}>
        <Globe size={16} />
      </div>

      <select
        id={id}
        value={selectedValue}
        onChange={handleSelectChange}
        required={required}
        disabled={disabled}
        className={cn(
          'w-full appearance-none pl-10 pr-9 py-2.5 bg-[#0b1222] border rounded-xl text-sm text-[#f8fafc] font-medium focus:outline-none focus:ring-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed',
          !selectedValue && 'text-[#64748b]',
          focusClass,
          className,
        )}
      >
        <option value="" className="bg-[#0b1222] text-[#94a3b8]">
          {placeholder}
        </option>
        {hasCustomValue && (
          <option value={selectedValue} className="bg-[#0b1222] text-[#f8fafc]">
            {selectedValue}
          </option>
        )}
        {COUNTRIES.map((country) => (
          <option key={country.code} value={country.name} className="bg-[#0b1222] text-[#f8fafc]">
            {getCountryFlag(country.code)} {country.name}
          </option>
        ))}
      </select>

      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#64748b]">
        <ChevronDown size={15} />
      </div>
    </div>
  );
};
