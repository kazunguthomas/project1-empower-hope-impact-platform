/*
# Auto-create profile on user signup

## Overview
Adds a database trigger that automatically creates a profile row in `public.profiles`
whenever a new user signs up via Supabase Auth (email/password or OAuth provider like Google).

## Why
Previously the profile was inserted client-side after `signUp()`. This fails when:
1. Email confirmation is enabled — no session is returned, so `auth.uid()` is null and RLS blocks the insert.
2. A race condition between `onAuthStateChange` firing and the manual insert.

The trigger runs with SECURITY DEFINER (as the postgres user), so it bypasses RLS and
always succeeds regardless of session state.

## Changes
1. Creates function `public.handle_new_user()` — inserts a profile row from the new user's metadata.
2. Creates trigger `on_auth_user_created` on `auth.users` — fires AFTER INSERT, calls the function.
3. Both are idempotent — uses `ON CONFLICT (id) DO NOTHING` so re-runs are safe.

## Notes
1. The function reads `raw_user_meta_data` for `full_name` and `role` (set by the frontend `signUp` options.data).
2. For Google OAuth, it reads `user_metadata.name` and `user_metadata.avatar_url`.
3. Default role is `beneficiary` if not specified.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'role',
      'beneficiary'
    )::user_role,
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture',
      NULL
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
