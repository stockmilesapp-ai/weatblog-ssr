// Readable names for the keys the counter stores.
import { SOURCE_LABELS, type Source } from "@/lib/traffic";

let countries: Intl.DisplayNames | null = null;

/** "IN" → "India". "unknown": where the address gave no country (and local testing) */
export function countryName(code: string) {
  if (code === "unknown") return "Unknown";
  try {
    countries ??= new Intl.DisplayNames(["en"], { type: "region" });
    return countries.of(code) ?? code;
  } catch {
    return code;
  }
}

// ISO 3166-2:IN, old and new codes, so both spellings Vercel may send read well
const INDIA: Record<string, string> = {
  AN: "Andaman and Nicobar", AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam", BR: "Bihar",
  CH: "Chandigarh", CG: "Chhattisgarh", CT: "Chhattisgarh", DH: "Dadra, Nagar Haveli, Daman and Diu",
  DN: "Dadra and Nagar Haveli", DD: "Daman and Diu", DL: "Delhi", GA: "Goa", GJ: "Gujarat", HR: "Haryana",
  HP: "Himachal Pradesh", JK: "Jammu and Kashmir", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", LA: "Ladakh",
  LD: "Lakshadweep", MP: "Madhya Pradesh", MH: "Maharashtra", MN: "Manipur", ML: "Meghalaya", MZ: "Mizoram",
  NL: "Nagaland", OD: "Odisha", OR: "Odisha", PY: "Puducherry", PB: "Punjab", RJ: "Rajasthan", SK: "Sikkim",
  TN: "Tamil Nadu", TG: "Telangana", TS: "Telangana", TR: "Tripura", UP: "Uttar Pradesh", UK: "Uttarakhand",
  UT: "Uttarakhand", WB: "West Bengal",
};

/** "IN-AP" → "Andhra Pradesh"; elsewhere "NY, United States" */
export function regionName(key: string) {
  const [country, region] = key.split("-");
  if (country === "IN" && INDIA[region]) return INDIA[region];
  return `${region}, ${countryName(country)}`;
}

export const sourceName = (key: string) => SOURCE_LABELS[key as Source] ?? key;

export const DEVICE_NAMES: Record<string, string> = { mobile: "Phone", tablet: "Tablet", desktop: "Computer" };
