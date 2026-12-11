export type AccountIdentity = {
  name?: string | null;
  email?: string | null;
};

/** Signed-in label: name, then email, then a neutral Account label. */
export function accountDisplayName(user?: AccountIdentity | null) {
  const name = user?.name?.trim();
  if (name) return name;
  const email = user?.email?.trim();
  if (email) return email;
  return "Account";
}
