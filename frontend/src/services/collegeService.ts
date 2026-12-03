import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { College, CollegeUpdate } from "@/types/database";
import type { CollegeFormInput } from "@/types";

export const collegeService = {
  /**
   * Fetch the college owned by a specific user.
   */
  async getCollegeByOwner(userId: string): Promise<College | null> {
    if (!isSupabaseConfigured || !userId) return null;

    const { data, error } = await supabase
      .from("colleges")
      .select("*")
      .eq("owner_id", userId)
      .maybeSingle();

    if (error) {
      console.warn("⚠️ Failed to fetch college by owner:", error.message);
      throw new Error(error.message);
    }

    return (data as College | null) ?? null;
  },

  /**
   * Fetch a college by ID (enforced by RLS).
   */
  async getCollegeById(collegeId: string): Promise<College | null> {
    if (!isSupabaseConfigured || !collegeId) return null;

    const { data, error } = await supabase
      .from("colleges")
      .select("*")
      .eq("id", collegeId)
      .maybeSingle();

    if (error) {
      console.warn("⚠️ Failed to fetch college by ID:", error.message);
      throw new Error(error.message);
    }

    return (data as College | null) ?? null;
  },

  /**
   * Create (or update if owner already has one) a college for the authenticated user
   * and link it to their profile.
   */
  async upsertCollegeForOwner(userId: string, input: CollegeFormInput): Promise<College> {
    if (!isSupabaseConfigured || !userId) {
      throw new Error("Supabase is not configured or user is not authenticated.");
    }

    const payload = {
      owner_id: userId,
      institution_name: input.institution_name.trim(),
      institution_type: input.institution_type,
      campus_name: input.campus_name.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      address: input.address.trim(),
      contact_email: input.contact_email.trim(),
      contact_phone: input.contact_phone.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const existing = await this.getCollegeByOwner(userId);

    let savedCollege: College;
    if (existing) {
      const { data, error } = await supabase
        .from("colleges")
        .update(payload)
        .eq("id", existing.id)
        .eq("owner_id", userId)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message || "Failed to update institution profile.");
      }
      savedCollege = data as College;
    } else {
      const { data, error } = await supabase
        .from("colleges")
        .insert({
          ...payload,
          created_at: new Date().toISOString(),
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message || "Failed to create institution profile.");
      }
      savedCollege = data as College;
    }

    // Link college_id on profiles table
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        college_id: savedCollege.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (profileError) {
      console.warn("⚠️ Could not link college_id on profile:", profileError.message);
    }

    return savedCollege;
  },

  /**
   * Update an existing college's details.
   */
  async updateCollege(collegeId: string, ownerId: string, updates: CollegeUpdate): Promise<College> {
    if (!isSupabaseConfigured || !collegeId || !ownerId) {
      throw new Error("Supabase is not configured or invalid college/owner ID.");
    }

    const payload: CollegeUpdate = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("colleges")
      .update(payload)
      .eq("id", collegeId)
      .eq("owner_id", ownerId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to update institution details.");
    }

    return data as College;
  },
};
