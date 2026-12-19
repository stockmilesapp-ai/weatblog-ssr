/** Google photo, or else the first letter of the name. */
export function Avatar({ name, photo, size = "size-8" }: { name: string; photo: string | null; size?: string }) {
  return photo ? (
    // Google photos sometimes answer 403 when a referrer is sent
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" referrerPolicy="no-referrer" className={`${size} shrink-0 rounded-full object-cover ring-1 ring-line`} />
  ) : (
    <span
      className={`${size} flex shrink-0 items-center justify-center rounded-full bg-leaf/15 text-sm font-semibold text-leaf ring-1 ring-line`}
      aria-hidden="true"
    >
      {(name || "?").charAt(0).toUpperCase()}
    </span>
  );
}
