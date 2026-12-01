"use client";

import { CarIcon, HangerIcon } from "@/components/Icons";
import type { DomainId } from "@/types/api";

interface DomainSwitcherProps {
  domain: DomainId;
  onChange: (domain: DomainId) => void;
  compact?: boolean;
}

const DOMAIN_OPTIONS: { id: DomainId; label: string }[] = [
  { id: "fashion", label: "Fashion" },
  { id: "automobiles", label: "Automobiles" },
];

export function DomainSwitcher({
  domain,
  onChange,
  compact = false,
}: DomainSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Select domain"
      className={`inline-flex items-center rounded-full border border-neutral-200 bg-white p-0.5 ${
        compact ? "w-full justify-between" : ""
      }`}
    >
      {DOMAIN_OPTIONS.map((option) => {
        const active = domain === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={`inline-flex items-center justify-center gap-1 rounded-full transition-colors ${
              compact ? "flex-1 px-2 py-1.5 text-[11px]" : "px-3.5 py-1.5 text-xs"
            } font-medium ${
              active
                ? "bg-neutral-900 text-white shadow-xs"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {option.id === "fashion" ? (
              <HangerIcon className="h-3.5 w-3.5" />
            ) : (
              <CarIcon className="h-3.5 w-3.5" />
            )}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
