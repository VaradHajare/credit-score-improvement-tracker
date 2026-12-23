import { supabase } from "../lib/supabase";

const LOCAL_ACCOUNTS_KEY = "creditwise_local_accounts";

export type SignUpPayload = {
  email: string;
  firstName: string;
  lastName: string;
  pan: string;
  dob: string;
  pinCode: string;
  phone: string;
};

export type SignupProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  pan: string | null;
};

export type SaveSignupResult = {
  storage: "supabase" | "local";
};

type LocalAccountRecord = SignupProfile & {
  dob?: string;
  pinCode?: string;
  createdAt: string;
};

type SignupRow = {
  first_name?: string;
  firstName?: string;
  last_name?: string;
  lastName?: string;
  email?: string;
  phone?: string | null;
  phone_number?: string | null;
  phoneNumber?: string | null;
  pan?: string | null;
};

export function isSupabaseNetworkError(err: unknown): boolean {
  const message =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message ?? "")
        : "";
  const lower = message.toLowerCase();
  return (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("fetch failed") ||
    lower.includes("network request failed")
  );
}

function readLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalAccountRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalAccount(record: LocalAccountRecord): void {
  const accounts = readLocalAccounts();
  const normalizedEmail = record.email.trim().toLowerCase();
  const existingIndex = accounts.findIndex((item) => item.email.toLowerCase() === normalizedEmail);

  if (existingIndex >= 0) {
    accounts[existingIndex] = record;
  } else {
    accounts.push(record);
  }

  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function findLocalAccountByEmail(email: string): SignupProfile | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const match = readLocalAccounts().find((item) => item.email.toLowerCase() === normalized);
  if (!match) return null;
  return {
    firstName: match.firstName,
    lastName: match.lastName,
    email: match.email,
    phone: match.phone,
    pan: match.pan,
  };
}

export function findLocalAccountByPan(pan: string): SignupProfile | null {
  const normalized = pan.trim().toUpperCase();
  if (!normalized) return null;
  const match = readLocalAccounts().find((item) => (item.pan ?? "").toUpperCase() === normalized);
  if (!match) return null;
  return {
    firstName: match.firstName,
    lastName: match.lastName,
    email: match.email,
    phone: match.phone,
    pan: match.pan,
  };
}

function mapSignupRow(row: SignupRow | null | undefined, fallbackEmail: string): SignupProfile | null {
  if (!row) return null;

  const firstName = (row.first_name ?? row.firstName ?? "").trim();
  const lastName = (row.last_name ?? row.lastName ?? "").trim();
  const phoneValue = row.phone ?? row.phone_number ?? row.phoneNumber ?? null;
  const panValue = row.pan ?? null;

  return {
    firstName,
    lastName,
    email: (row.email ?? fallbackEmail).trim().toLowerCase(),
    phone: phoneValue ? String(phoneValue).trim() : null,
    pan: panValue ? String(panValue).trim().toUpperCase() : null,
  };
}

export async function saveSignup(payload: SignUpPayload): Promise<SaveSignupResult> {
  const email = payload.email.trim().toLowerCase();
  const firstName = payload.firstName.trim();
  const lastName = payload.lastName.trim();
  const pan = payload.pan.trim().toUpperCase();
  const dob = payload.dob.trim();
  const pinCode = payload.pinCode.trim();
  const phone = payload.phone.trim();

  if (!email || !firstName || !lastName || !pan || !dob || !pinCode || !phone) {
    throw new Error("All signup fields are required.");
  }

  const localRecord: LocalAccountRecord = {
    firstName,
    lastName,
    email,
    phone,
    pan,
    dob,
    pinCode,
    createdAt: new Date().toISOString(),
  };

  if (!supabase) {
    saveLocalAccount(localRecord);
    return { storage: "local" };
  }

  try {
    const { error } = await supabase.from("signups").insert({
      email,
      first_name: firstName,
      last_name: lastName,
      pan,
      dob,
      pin_code: pinCode,
      phone,
    });

    if (error) {
      if (isSupabaseNetworkError(error)) {
        saveLocalAccount(localRecord);
        return { storage: "local" };
      }

      if (error.code === "23505") {
        throw new Error("This email is already registered.");
      }

      throw new Error(error.message || "Unable to save sign up details.");
    }

    saveLocalAccount(localRecord);
    return { storage: "supabase" };
  } catch (err) {
    if (isSupabaseNetworkError(err)) {
      saveLocalAccount(localRecord);
      return { storage: "local" };
    }
    throw err;
  }
}

export async function getSignupPanByEmail(email: string): Promise<string | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("get_signup_pan_by_email", {
        input_email: normalizedEmail,
      });

      if (!error && data) {
        return String(data).trim().toUpperCase();
      }
    } catch {
      // Fall back to local account store when Supabase is unreachable.
    }
  }

  return findLocalAccountByEmail(normalizedEmail)?.pan ?? null;
}

export async function getSignupProfileByEmail(email: string): Promise<SignupProfile | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  if (supabase) {
    try {
      // Primary path: read profile directly from signups table.
      const { data: tableData, error: tableError } = await supabase
        .from("signups")
        .select("first_name,last_name,email,phone,pan")
        .ilike("email", normalizedEmail)
        .maybeSingle<SignupRow>();

      if (!tableError) {
        const mappedFromTable = mapSignupRow(tableData, normalizedEmail);
        if (mappedFromTable) {
          return mappedFromTable;
        }
      }

      // Fallback path: RPC for environments where table select is restricted by RLS.
      const { data: rpcData, error: rpcError } = await supabase.rpc("get_signup_profile_by_email", {
        input_email: normalizedEmail,
      });

      if (!rpcError && rpcData) {
        const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as SignupRow | undefined;
        const mapped = mapSignupRow(row, normalizedEmail);
        if (mapped) return mapped;
      }
    } catch {
      // Fall back to locally stored profile.
    }
  }

  return findLocalAccountByEmail(normalizedEmail);
}

export async function getSignupProfileByPan(pan: string): Promise<SignupProfile | null> {
  const normalizedPan = pan.trim().toUpperCase();
  if (!normalizedPan) return null;

  if (supabase) {
    try {
      // Primary path: read profile directly from signups table.
      const { data: tableData, error: tableError } = await supabase
        .from("signups")
        .select("first_name,last_name,email,phone,pan")
        .eq("pan", normalizedPan)
        .maybeSingle<SignupRow>();

      if (!tableError) {
        const mappedFromTable = mapSignupRow(tableData, "");
        if (mappedFromTable) {
          return mappedFromTable;
        }
      }

      // Fallback path: RPC for environments where table select is restricted by RLS.
      const { data: rpcData, error: rpcError } = await supabase.rpc("get_signup_profile_by_pan", {
        input_pan: normalizedPan,
      });

      if (!rpcError && rpcData) {
        const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as SignupRow | undefined;
        const mapped = mapSignupRow(row, "");
        if (mapped) return mapped;
      }
    } catch {
      // Fall back to locally stored profile.
    }
  }

  return findLocalAccountByPan(normalizedPan);
}
