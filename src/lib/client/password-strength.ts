/** How many of the four bars under a password are lit. A hint while typing, not a rule: the server has the rules. */
export function passwordStrength(password: string): number {
  if (password.length < 4) return 0;
  const long = password.length >= 8;
  return 1 + Number(long) + Number(long && /[a-z]/i.test(password) && /\d/.test(password)) + Number(password.length >= 12 && new Set(password).size >= 6);
}
