import { supabase } from "../lib/supabase";

export type SignUpPayload = {
  email: string;
  firstName: string;
  lastName: string;
  pan: string;
  dob: string;
  pinCode: string;
  phone: string;
};

export async function saveSignup(payload: SignUpPayload): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.");
  }

  const { error } = await supabase.from("signups").insert({
    email: payload.email.trim(),
    first_name: payload.firstName.trim(),
    last_name: payload.lastName.trim(),
    pan: payload.pan.trim().toUpperCase(),
    dob: payload.dob || null,
    pin_code: payload.pinCode.trim() || null,
    phone: payload.phone.trim() || null,
  });

  if (error) {
    if (error.code === "23505") {
      throw new Error("This email is already registered.");
    }

    throw new Error(error.message || "Unable to save sign up details.");
  }
}

export async function getSignupPanByEmail(email: string): Promise<string | null> {
  if (!supabase) {
    throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.");
  }

  const { data, error } = await supabase.rpc("get_signup_pan_by_email", {
    input_email: email.trim().toLowerCase(),
  });

  if (error) {
    throw new Error("Unable to find PAN for this account.");
  }

  if (!data) {
    return null;
  }

  return String(data).trim().toUpperCase();
}
