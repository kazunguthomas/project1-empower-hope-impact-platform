/*
# Add operations_manager enum value

Adds the `operations_manager` value to the `user_role` enum.
This must be committed before any policy references it.
*/

DO $$ BEGIN
  ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'operations_manager';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
