import { supabase } from "../lib/supabase";
import { findLocalAccountByEmail, isSupabaseNetworkError, SignupProfile } from "./signupApi";

export type LoginRequestResult =
  | { mode: "otp" }
  | { mode: "local"; profile: SignupProfile };

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function assertSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.");
  }

  return supabase;
}

function getLoginRedirectUrl(): string {
  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return `${window.location.origin}${normalizedBase}login`;
}

async function sendMagicLinkEmail(email: string): Promise<void> {
  const client = assertSupabase();
  const normalizedEmail = normalizeEmail(email);

  const { error } = await client.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: getLoginRedirectUrl(),
    },
  });

  if (error) {
    throw new Error(error.message || "Unable to send login link.");
  }
}

export async function requestLoginOtp(email: string): Promise<LoginRequestResult> {
  const normalizedEmail = normalizeEmail(email);

  if (!supabase) {
    const localProfile = findLocalAccountByEmail(normalizedEmail);
    if (localProfile) {
      return { mode: "local", profile: localProfile };
    }
    throw new Error("No account found for this email. Please sign up first.");
  }

  try {
    const { data: exists, error: existsError } = await supabase.rpc("is_signup_email_exists", {
      input_email: normalizedEmail,
    });

    if (existsError) {
      if (isSupabaseNetworkError(existsError)) {
        const localProfile = findLocalAccountByEmail(normalizedEmail);
        if (localProfile) {
          return { mode: "local", profile: localProfile };
        }
        throw new Error(
          "Authentication server is currently unreachable. Sign up on this device to continue, or open the sample report."
        );
      }

      throw new Error(
        "Unable to validate email access. Check that RPC is_signup_email_exists is set up in Supabase."
      );
    }

    if (!exists) {
      const localProfile = findLocalAccountByEmail(normalizedEmail);
      if (localProfile) {
        return { mode: "local", profile: localProfile };
      }
      throw new Error("No account found for this email. Please sign up first.");
    }

    await sendMagicLinkEmail(normalizedEmail);
    return { mode: "otp" };
  } catch (err) {
    if (isSupabaseNetworkError(err)) {
      const localProfile = findLocalAccountByEmail(normalizedEmail);
      if (localProfile) {
        return { mode: "local", profile: localProfile };
      }
      throw new Error(
        "Authentication server is currently unreachable. Sign up on this device to continue, or open the sample report."
      );
    }
    throw err;
  }
}

export async function sendSignupConfirmationMagicLink(email: string): Promise<void> {
  await sendMagicLinkEmail(email);
}

export async function verifyLoginOtp(email: string, otp: string): Promise<void> {
  const client = assertSupabase();
  const normalizedEmail = normalizeEmail(email);

  const { error } = await client.auth.verifyOtp({
    email: normalizedEmail,
    token: otp.trim(),
    type: "email",
  });

  if (error) {
    if (isSupabaseNetworkError(error)) {
      throw new Error("Authentication server is unreachable right now. Please try again later.");
    }
    throw new Error(error.message || "Invalid or expired verification code.");
  }
}
