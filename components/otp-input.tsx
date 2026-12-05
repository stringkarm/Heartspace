"use client";

import { useState } from "react";

const OTP_LENGTH = 8;

export function OtpInput() {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);

  function moveCaretToEnd(input: HTMLInputElement) {
    input.setSelectionRange(input.value.length, input.value.length);
  }

  return (
    <div className="relative mx-auto w-full max-w-[25rem] rounded-full transition-shadow duration-150 focus-within:ring-2 focus-within:ring-rose/50 focus-within:ring-offset-2">
      <div aria-hidden="true" className="grid grid-cols-8 gap-1.5 sm:gap-2">
        {Array.from({ length: OTP_LENGTH }, (_, index) => (
          <span
            key={index}
            className={[
              "flex h-12 min-w-0 items-center justify-center rounded-full border text-base font-semibold tabular-nums transition-colors duration-150 sm:h-14",
              value[index]
                ? "border-rose/40 bg-white/90 text-ink shadow-[0_2px_8px_rgba(74,49,47,0.08)]"
                : "border-[#d8c8c3]/80 bg-white/45 text-[#9b8580]",
              focused && index === Math.min(value.length, OTP_LENGTH - 1)
                ? "border-rose/70 bg-white/85"
                : "",
            ].join(" ")}
          >
            {value[index] || <span className="h-1 w-1 rounded-full bg-current opacity-40" />}
          </span>
        ))}
      </div>
      <input
        aria-label="Email verification code"
        autoComplete="one-time-code"
        className="absolute inset-0 z-10 h-full w-full cursor-text rounded-full bg-transparent text-transparent caret-transparent outline-none"
        inputMode="numeric"
        maxLength={OTP_LENGTH}
        minLength={6}
        name="token"
        onBlur={() => setFocused(false)}
        onChange={(event) => {
          const digits = event.currentTarget.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
          event.currentTarget.value = digits;
          setValue(digits);
        }}
        onClick={(event) => moveCaretToEnd(event.currentTarget)}
        onFocus={(event) => {
          setFocused(true);
          moveCaretToEnd(event.currentTarget);
        }}
        pattern="[0-9]{6,8}"
        required
        spellCheck={false}
        type="text"
      />
    </div>
  );
}
