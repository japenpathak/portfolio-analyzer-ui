import { useEffect, useState } from "react";

const inputFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function sanitizeCurrencyInput(value) {
  const cleaned = value.replace(/[^0-9.-]/g, "");
  const negative = cleaned.startsWith("-") ? "-" : "";
  const unsigned = cleaned.replace(/-/g, "");
  const [wholePart, ...decimalParts] = unsigned.split(".");
  const decimals = decimalParts.join("").slice(0, 2);

  if (!wholePart && !decimals) {
    return negative;
  }

  return decimals ? `${negative}${wholePart || "0"}.${decimals}` : `${negative}${wholePart}`;
}

function formatCurrencyValue(value) {
  if (value === "" || value === "-" || value === null || value === undefined) {
    return "";
  }

  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return value;
  }

  return inputFormatter.format(parsed);
}

function CurrencyInput({
  value,
  onChange,
  placeholder,
  min,
  className,
  disabled,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [draftValue, setDraftValue] = useState(value ?? "");

  useEffect(() => {
    if (!isFocused) {
      setDraftValue(value ?? "");
    }
  }, [isFocused, value]);

  const displayedValue = isFocused ? draftValue : formatCurrencyValue(value);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={displayedValue}
      placeholder={placeholder}
      min={min}
      className={className}
      disabled={disabled}
      onFocus={() => {
        setIsFocused(true);
        setDraftValue(value ?? "");
      }}
      onBlur={() => {
        setIsFocused(false);
        setDraftValue(value ?? "");
      }}
      onChange={(event) => {
        const sanitized = sanitizeCurrencyInput(event.target.value);
        setDraftValue(sanitized);
        onChange(sanitized);
      }}
    />
  );
}

export default CurrencyInput;
