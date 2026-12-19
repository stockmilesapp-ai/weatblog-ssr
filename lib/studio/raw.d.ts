// Files imported with ?raw are strings (the rule is in next.config.ts)
declare module "*?raw" {
  const content: string;
  export default content;
}
