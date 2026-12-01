"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";

export default function CopyButton({ text, label = "Copy", disabled = false }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button size="sm" variant="outline" onClick={copy} disabled={disabled || !text}>
      {copied ? "Copied" : label}
    </Button>
  );
}
