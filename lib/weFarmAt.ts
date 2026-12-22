// Addresses of the We Farm At pages. A plain module, so server pages and browser components can
// both use them (a value exported from a "use client" file can't be called on the server).
export const WE_FARM_AT_PATH = "/we-farm-at";
export const NEW_JOURNAL_PATH = `${WE_FARM_AT_PATH}/new`;
export const journalPath = (id: string) => `${WE_FARM_AT_PATH}/${id}`;
