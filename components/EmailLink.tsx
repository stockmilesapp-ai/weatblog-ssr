"use client";

import { useEffect, useState } from "react";

/**
 * An email address that simple spam bots can't read from the HTML: the server sends
 * "name at domain", and the real mailto link is put together only in the reader's browser.
 */
export function EmailLink({ user, domain, className }: { user: string; domain: string; className?: string }) {
  const [address, setAddress] = useState<string | null>(null);
  // Set after the page loads, so the server HTML never holds the address.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setAddress(`${user}@${domain}`), [user, domain]);

  if (!address) {
    return (
      <span className={className}>
        {user} at {domain}
      </span>
    );
  }
  return (
    <a href={`mailto:${address}`} className={className}>
      {address}
    </a>
  );
}
