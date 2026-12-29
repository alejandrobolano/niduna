export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type FeedbackSubmission = {
  category: 'ideas' | 'q-a' | 'general';
  subject: string;
  message: string;
  contact_name: string | null;
  contact_email: string | null;
};

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type BabyLifeStage = 'expected' | 'born';
type BabyDocumentCategory = 'report' | 'authorization' | 'card' | 'other';
type BabyContactCategory =
  | 'health'
  | 'nutrition'
  | 'education'
  | 'activity'
  | 'emergency'
  | 'other';
type BabyExpenseCategory =
  | 'feeding'
  | 'diapers'
  | 'health'
  | 'clothing'
  | 'hygiene'
  | 'equipment'
  | 'childcare'
  | 'other';
type BabyMedicationCategory = 'medication' | 'vaccine' | 'supplement' | 'other' | 'vitamin';
type BabyMedicationStatus = 'active' | 'inactive';
type BloodGroup = 'A' | 'B' | 'AB' | 'O';
type BreastSide = 'left' | 'right' | 'both';
type CareEventType = 'feeding' | 'diaper' | 'sleep';
type DiaperCondition = 'wet' | 'dirty' | 'both';
type FeedingMethod = 'breast' | 'expressed_milk' | 'formula' | 'mixed';
type FamilyRelationship =
  | 'mother'
  | 'father'
  | 'parent'
  | 'guardian'
  | 'grandparent'
  | 'relative'
  | 'professional_caregiver'
  | 'other';
type FamilyRole = 'owner' | 'admin' | 'caregiver' | 'viewer';
type RhesusFactor = 'positive' | 'negative';
type SexAtBirth = 'female' | 'male' | 'intersex' | 'unknown';
type MemberAvatarKey = 'rabbit' | 'bear' | 'fox' | 'koala' | 'otter' | 'owl';
type BabyAvatarKey = MemberAvatarKey | 'chick' | 'lamb' | 'seal';
type FamilyStoryReaction =
  | 'heart'
  | 'tender'
  | 'celebrate'
  | 'laugh'
  | 'surprise'
  | 'silly';

export type Database = {
  public: {
    Tables: {
      product_feedback: Table<
        FeedbackSubmission & { id: string; created_at: string; author_id: string; status: string;
          public_title: string | null; public_body: string | null; discussion_url: string | null },
        FeedbackSubmission,
        never
      >;
      product_announcements: Table<
        {
          action_label: string | null;
          created_at: string;
          delivery: 'in_app' | 'push_and_in_app';
          description: string;
          expires_at: string | null;
          id: string;
          minimum_native_version: string | null;
          platforms: string[];
          published_at: string | null;
          source_commit: string | null;
          status: 'draft' | 'published' | 'archived';
          target_route: string | null;
          title: string;
          updated_at: string;
          web_display_mode: 'standalone' | null;
        },
        {
          action_label?: string | null;
          delivery?: 'in_app' | 'push_and_in_app';
          description: string;
          expires_at?: string | null;
          id: string;
          minimum_native_version?: string | null;
          platforms: string[];
          published_at?: string | null;
          source_commit?: string | null;
          status?: 'draft' | 'published' | 'archived';
          target_route?: string | null;
          title: string;
          web_display_mode?: 'standalone' | null;
        },
        Record<string, never>
      >;
      product_announcement_reads: Table<
        { announcement_id: string; seen_at: string; user_id: string },
        { announcement_id: string; seen_at?: string; user_id: string },
        { seen_at?: string }
      >;
      profiles: Table<
        {
          avatar_key: MemberAvatarKey | null;
          avatar_path: string | null;
          created_at: string;
          display_name: string | null;
          expense_display_currency: 'EUR' | 'USD' | 'GBP' | 'CAD' | 'MXN';
          feeding_volume_unit: 'ml' | 'us_oz';
          id: string;
          updated_at: string;
        },
        {
          avatar_key?: MemberAvatarKey | null;
          avatar_path?: string | null;
          display_name?: string | null;
          expense_display_currency?: 'EUR' | 'USD' | 'GBP' | 'CAD' | 'MXN';
          feeding_volume_unit?: 'ml' | 'us_oz';
          id: string;
        },
        {
          avatar_key?: MemberAvatarKey | null;
          avatar_path?: string | null;
          display_name?: string | null;
          expense_display_currency?: 'EUR' | 'USD' | 'GBP' | 'CAD' | 'MXN';
          feeding_volume_unit?: 'ml' | 'us_oz';
        }
      >;
      families: Table<
        {
          created_at: string;
          created_by: string;
          expense_currency: string;
          id: string;
          name: string;
          updated_at: string;
        },
        {
          expense_currency?: string;
          name: string;
        },
        {
          expense_currency?: string;
          name?: string;
        }
      >;
      family_members: Table<
        {
          created_at: string;
          created_by: string;
          family_id: string;
          id: string;
          relationship: FamilyRelationship;
          role: FamilyRole;
          updated_at: string;
          user_id: string;
        },
        {
          created_by: string;
          family_id: string;
          relationship: FamilyRelationship;
          role: FamilyRole;
          user_id: string;
        },
        {
          relationship?: FamilyRelationship;
          role?: FamilyRole;
        }
      >;
      family_stories: Table<
        {
          author_user_id: string;
          baby_id: string;
          cleanup_attempts: number;
          cleanup_claimed_at: string | null;
          cleanup_last_error: string | null;
          cleanup_status: 'not_due' | 'pending' | 'processing' | 'failed';
          created_at: string;
          duration_ms: number | null;
          expires_at: string;
          family_id: string;
          file_size_bytes: number;
          id: string;
          media_type: 'image' | 'video';
          mime_type:
            | 'image/jpeg'
            | 'image/png'
            | 'image/webp'
            | 'video/mp4'
            | 'video/quicktime'
            | 'video/webm';
          published_at: string | null;
          removed_at: string | null;
          storage_path: string;
        },
        Record<string, never>,
        {
          cleanup_claimed_at?: string | null;
          cleanup_last_error?: string | null;
          cleanup_status?: 'not_due' | 'pending' | 'processing' | 'failed';
          removed_at?: string | null;
        }
      >;
      family_story_views: Table<
        {
          story_id: string;
          user_id: string;
          viewed_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      family_story_reactions: Table<
        {
          created_at: string;
          reaction: FamilyStoryReaction;
          story_id: string;
          updated_at: string;
          user_id: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      baby_followers: Table<
        {
          baby_id: string;
          created_at: string;
          family_id: string;
          user_id: string;
        },
        {
          baby_id: string;
          family_id: string;
          user_id: string;
        },
        Record<string, never>
      >;
      push_devices: Table<
        {
          created_at: string;
          expo_push_token: string;
          id: string;
          is_active: boolean;
          last_registered_at: string;
          platform: 'android' | 'ios';
          updated_at: string;
          user_id: string;
        },
        {
          expo_push_token: string;
          platform: 'android' | 'ios';
          user_id: string;
        },
        {
          is_active?: boolean;
          last_registered_at?: string;
          platform?: 'android' | 'ios';
          user_id?: string;
        }
      >;
      web_push_devices: Table<
        {
          created_at: string;
          firebase_installation_id: string;
          id: string;
          is_active: boolean;
          last_registered_at: string;
          updated_at: string;
          user_id: string;
        },
        {
          firebase_installation_id: string;
          user_id: string;
        },
        {
          firebase_installation_id?: string;
          is_active?: boolean;
          last_registered_at?: string;
          user_id?: string;
        }
      >;
      web_notification_deliveries: Table<
        {
          care_event_id: string;
          created_at: string;
          error_code: string | null;
          fcm_message_id: string | null;
          id: string;
          status: 'pending' | 'sent' | 'failed';
          updated_at: string;
          web_push_device_id: string;
        },
        {
          care_event_id: string;
          web_push_device_id: string;
        },
        {
          error_code?: string | null;
          fcm_message_id?: string | null;
          status?: 'pending' | 'sent' | 'failed';
        }
      >;
      family_activity_notification_deliveries: Table<
        {
          channel: 'native' | 'web';
          created_at: string;
          device_id: string;
          error_code: string | null;
          id: string;
          provider_message_id: string | null;
          source_id: string;
          source_type: 'note' | 'measurement' | 'story';
          status: 'pending' | 'sent' | 'delivered' | 'failed';
          updated_at: string;
        },
        {
          channel: 'native' | 'web';
          device_id: string;
          source_id: string;
          source_type: 'note' | 'measurement' | 'story';
        },
        {
          error_code?: string | null;
          provider_message_id?: string | null;
          status?: 'pending' | 'sent' | 'delivered' | 'failed';
        }
      >;
      app_releases: Table<
        {
          app_build_version: string;
          app_version: string;
          artifact_url: string;
          build_details_url: string;
          build_profile: string;
          completed_at: string;
          created_at: string;
          distribution: string;
          eas_build_id: string;
          git_commit_hash: string | null;
          platform: 'android' | 'ios';
        },
        {
          app_build_version: string;
          app_version: string;
          artifact_url: string;
          build_details_url: string;
          build_profile: string;
          completed_at: string;
          distribution: string;
          eas_build_id: string;
          git_commit_hash?: string | null;
          platform: 'android' | 'ios';
        },
        {
          app_build_version?: string;
          app_version?: string;
          artifact_url?: string;
          build_details_url?: string;
          build_profile?: string;
          completed_at?: string;
          distribution?: string;
          git_commit_hash?: string | null;
          platform?: 'android' | 'ios';
        }
      >;
      app_release_notification_deliveries: Table<
        {
          created_at: string;
          eas_build_id: string;
          error_code: string | null;
          expo_receipt_id: string | null;
          id: string;
          push_device_id: string;
          status: 'pending' | 'sent' | 'failed';
          updated_at: string;
        },
        {
          eas_build_id: string;
          push_device_id: string;
        },
        {
          error_code?: string | null;
          expo_receipt_id?: string | null;
          status?: 'pending' | 'sent' | 'failed';
        }
      >;
      notification_preferences: Table<
        {
          created_at: string;
          diaper_enabled: boolean;
          family_id: string;
          feeding_enabled: boolean;
          measurement_enabled: boolean;
          note_enabled: boolean;
          paused_until: string | null;
          sleep_enabled: boolean;
          story_enabled: boolean;
          updated_at: string;
          user_id: string;
        },
        {
          diaper_enabled?: boolean;
          family_id: string;
          feeding_enabled?: boolean;
          measurement_enabled?: boolean;
          note_enabled?: boolean;
          paused_until?: string | null;
          sleep_enabled?: boolean;
          story_enabled?: boolean;
          user_id: string;
        },
        {
          diaper_enabled?: boolean;
          feeding_enabled?: boolean;
          measurement_enabled?: boolean;
          note_enabled?: boolean;
          paused_until?: string | null;
          sleep_enabled?: boolean;
          story_enabled?: boolean;
        }
      >;
      family_invitations: Table<
        {
          accepted_at: string | null;
          accepted_by: string | null;
          code_hash: string;
          created_at: string;
          created_by: string;
          expires_at: string;
          family_id: string;
          id: string;
          revoked_at: string | null;
          role: Exclude<FamilyRole, 'owner'>;
        },
        {
          code_hash: string;
          expires_at: string;
          family_id: string;
          role: Exclude<FamilyRole, 'owner'>;
        },
        {
          revoked_at?: string | null;
        }
      >;
      babies: Table<
        {
          avatar_key: BabyAvatarKey | null;
          archived_at: string | null;
          archived_by: string | null;
          birth_date: string | null;
          blood_group: BloodGroup | null;
          created_at: string;
          created_by: string;
          expected_due_date: string | null;
          family_id: string;
          gestational_days: number | null;
          gestational_weeks: number | null;
          id: string;
          life_stage: BabyLifeStage;
          name: string;
          notes: string | null;
          photo_path: string | null;
          rhesus_factor: RhesusFactor | null;
          sex_at_birth: SexAtBirth | null;
          updated_at: string;
        },
        {
          avatar_key?: BabyAvatarKey | null;
          birth_date?: string | null;
          blood_group?: BloodGroup | null;
          expected_due_date?: string | null;
          family_id: string;
          gestational_days?: number | null;
          gestational_weeks?: number | null;
          life_stage: BabyLifeStage;
          name: string;
          notes?: string | null;
          photo_path?: string | null;
          rhesus_factor?: RhesusFactor | null;
          sex_at_birth?: SexAtBirth | null;
        },
        {
          avatar_key?: BabyAvatarKey | null;
          birth_date?: string | null;
          blood_group?: BloodGroup | null;
          expected_due_date?: string | null;
          gestational_days?: number | null;
          gestational_weeks?: number | null;
          life_stage?: BabyLifeStage;
          name?: string;
          notes?: string | null;
          photo_path?: string | null;
          rhesus_factor?: RhesusFactor | null;
          sex_at_birth?: SexAtBirth | null;
        }
      >;
      baby_measurements: Table<
        {
          baby_id: string;
          created_at: string;
          deleted_at: string | null;
          deleted_by: string | null;
          head_circumference_millimeters: number | null;
          id: string;
          length_millimeters: number | null;
          measured_at: string;
          notes: string | null;
          recorded_by: string;
          source: string | null;
          updated_at: string;
          updated_by: string;
          weight_grams: number | null;
        },
        {
          baby_id: string;
          head_circumference_millimeters?: number | null;
          length_millimeters?: number | null;
          measured_at: string;
          notes?: string | null;
          source?: string | null;
          weight_grams?: number | null;
        },
        {
          head_circumference_millimeters?: number | null;
          length_millimeters?: number | null;
          measured_at?: string;
          notes?: string | null;
          source?: string | null;
          weight_grams?: number | null;
        }
      >;
      baby_notes: Table<
        {
          baby_id: string;
          content: string;
          created_at: string;
          deleted_at: string | null;
          deleted_by: string | null;
          id: string;
          occurred_at: string;
          recorded_by: string;
          updated_at: string;
          updated_by: string;
        },
        {
          baby_id: string;
          content: string;
          occurred_at?: string;
        },
        {
          content?: string;
          occurred_at?: string;
        }
      >;
      baby_documents: Table<
        {
          author_user_id: string | null;
          baby_id: string;
          category: BabyDocumentCategory;
          created_at: string;
          description: string | null;
          display_name: string;
          document_date: string | null;
          family_id: string;
          file_size_bytes: number;
          id: string;
          mime_type: 'application/pdf' | 'image/jpeg' | 'image/png';
          original_file_name: string;
          published_at: string | null;
          retired_at: string | null;
          retired_by: string | null;
          status: 'draft' | 'published';
          storage_path: string;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      baby_contacts: Table<
        {
          address: string | null;
          author_user_id: string | null;
          baby_id: string;
          category: BabyContactCategory;
          contact_person: string | null;
          created_at: string;
          family_id: string;
          id: string;
          is_featured: boolean;
          name: string;
          notes: string | null;
          phone: string | null;
          retired_at: string | null;
          retired_by: string | null;
          updated_at: string;
          website_url: string | null;
        },
        Record<string, never>,
        Record<string, never>
      >;
      baby_contractions: Table<
        {
          baby_id: string;
          created_at: string;
          ended_at: string | null;
          family_id: string;
          id: string;
          recorded_by: string;
          started_at: string;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      baby_expenses: Table<
        {
          amount_minor: number;
          baby_id: string;
          category: BabyExpenseCategory;
          concept: string;
          created_at: string;
          created_by: string;
          currency: string;
          expense_date: string;
          family_id: string;
          id: string;
          notes: string | null;
          paid_by_user_id: string;
          retired_at: string | null;
          retired_by: string | null;
          updated_at: string;
          updated_by: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      baby_medications: Table<
        {
          administration_route: string | null;
          baby_id: string;
          category: BabyMedicationCategory;
          created_at: string;
          created_by: string;
          end_date: string | null;
          family_id: string;
          id: string;
          indicated_by: string | null;
          indicated_dose_amount: number | null;
          indicated_dose_unit: string | null;
          instructions: string | null;
          name: string;
          presentation: string | null;
          retired_at: string | null;
          retired_by: string | null;
          start_date: string | null;
          status: BabyMedicationStatus;
          updated_at: string;
          updated_by: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      baby_medication_administrations: Table<
        {
          administered_at: string;
          baby_id: string;
          created_at: string;
          dose_amount: number;
          dose_unit: string;
          family_id: string;
          id: string;
          medication_id: string;
          medication_name: string;
          medication_presentation: string | null;
          notes: string | null;
          recorded_by: string;
          retired_at: string | null;
          retired_by: string | null;
          updated_at: string;
          updated_by: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      family_audit_logs: Table<
        {
          action: 'created' | 'updated' | 'deleted';
          actor_user_id: string | null;
          baby_id: string | null;
          created_at: string;
          details: Json;
          entity_id: string | null;
          entity_type:
            | 'baby'
            | 'baby_contact'
            | 'baby_document'
            | 'baby_expense'
            | 'baby_medication'
            | 'baby_note'
            | 'care_event'
            | 'family_member'
            | 'measurement'
            | 'medication_administration';
          family_id: string;
          id: number;
        },
        Record<string, never>,
        Record<string, never>
      >;
      care_events: Table<
        {
          amount_milliliters: number | null;
          baby_id: string;
          breast_side: BreastSide | null;
          created_at: string;
          deleted_at: string | null;
          deleted_by: string | null;
          diaper_condition: DiaperCondition | null;
          ended_at: string | null;
          event_type: CareEventType;
          feeding_method: FeedingMethod | null;
          id: string;
          notes: string | null;
          occurred_at: string;
          recorded_by: string;
          updated_at: string;
          updated_by: string;
        },
        {
          amount_milliliters?: number | null;
          baby_id: string;
          breast_side?: BreastSide | null;
          diaper_condition?: DiaperCondition | null;
          ended_at?: string | null;
          event_type: CareEventType;
          feeding_method?: FeedingMethod | null;
          notes?: string | null;
          occurred_at?: string;
        },
        {
          ended_at?: string | null;
        }
      >;
    };
    Views: {
      care_timeline: {
        Row: {
          amount_milliliters: number | null;
          baby_id: string;
          breast_side: string | null;
          content: string | null;
          diaper_condition: string | null;
          deleted_at: string | null;
          deleted_by: string | null;
          ended_at: string | null;
          event_type: string;
          feeding_method: string | null;
          head_circumference_millimeters: number | null;
          id: string;
          length_millimeters: number | null;
          measurement_source: string | null;
          notes: string | null;
          occurred_at: string;
          recorded_by: string;
          source_type: 'baby_note' | 'care_event' | 'measurement';
          updated_at: string;
          updated_by: string;
          weight_grams: number | null;
        };
        Relationships: [];
      };
      retired_care_timeline: {
        Row: {
          amount_milliliters: number | null;
          baby_id: string;
          breast_side: string | null;
          content: string | null;
          deleted_at: string | null;
          deleted_by: string | null;
          diaper_condition: string | null;
          ended_at: string | null;
          event_type: string;
          feeding_method: string | null;
          head_circumference_millimeters: number | null;
          id: string;
          length_millimeters: number | null;
          measurement_source: string | null;
          notes: string | null;
          occurred_at: string;
          recorded_by: string;
          source_type: 'baby_note' | 'care_event' | 'measurement';
          updated_at: string;
          updated_by: string;
          weight_grams: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      record_care_and_finish_sleep: {
        Args: {
          target_amount_milliliters?: number | null;
          target_baby_id: string;
          target_breast_side?: BreastSide | null;
          target_diaper_condition?: DiaperCondition | null;
          target_event_type: 'diaper' | 'feeding';
          target_feeding_method?: FeedingMethod | null;
          target_notes?: string | null;
          target_occurred_at: string;
        };
        Returns: string;
      };
      delete_baby_contraction: {
        Args: { target_contraction_id: string };
        Returns: undefined;
      };
      save_baby_contact: {
        Args: {
          target_address: string | null;
          target_baby_id: string;
          target_category: BabyContactCategory;
          target_contact_id: string | null;
          target_contact_person: string | null;
          target_is_featured: boolean;
          target_name: string;
          target_notes: string | null;
          target_phone: string | null;
          target_website_url: string | null;
        };
        Returns: string;
      };
      set_baby_contact_retired: {
        Args: { should_retire: boolean; target_contact_id: string };
        Returns: undefined;
      };
      prepare_baby_document: {
        Args: {
          target_baby_id: string;
          target_category: BabyDocumentCategory;
          target_description: string | null;
          target_display_name: string;
          target_document_date: string | null;
          target_file_size_bytes: number;
          target_mime_type: string;
          target_original_file_name: string;
        };
        Returns: { id: string; storage_path: string }[];
      };
      publish_baby_document: {
        Args: { target_document_id: string };
        Returns: undefined;
      };
      update_baby_document_metadata: {
        Args: {
          target_category: BabyDocumentCategory;
          target_description: string | null;
          target_display_name: string;
          target_document_date: string | null;
          target_document_id: string;
        };
        Returns: undefined;
      };
      prepare_baby_document_replacement: {
        Args: {
          target_document_id: string;
          target_file_size_bytes: number;
          target_mime_type: string;
          target_original_file_name: string;
        };
        Returns: { id: string; storage_path: string }[];
      };
      publish_baby_document_replacement: {
        Args: { target_replacement_id: string };
        Returns: undefined;
      };
      set_baby_document_retired: {
        Args: { should_retire: boolean; target_document_id: string };
        Returns: undefined;
      };
      get_care_range_summary: {
        Args: {
          target_baby_id: string;
          target_range_end: string;
          target_range_start: string;
        };
        Returns: {
          average_feeding_interval_minutes: number | null;
          diaper_both_count: number;
          diaper_dirty_count: number;
          diaper_wet_count: number;
          feeding_amount_count: number;
          feeding_amount_milliliters: number;
          feeding_breast_count: number;
          feeding_count: number;
          feeding_expressed_milk_count: number;
          feeding_formula_count: number;
          feeding_mixed_count: number;
          latest_head_circumference_millimeters: number | null;
          latest_length_millimeters: number | null;
          latest_measurement_at: string | null;
          latest_measurement_source: string | null;
          latest_weight_grams: number | null;
          note_count: number;
          sleep_minutes: number;
        }[];
      };
      get_care_summary_trend: {
        Args: {
          target_baby_id: string;
          target_bucket_minutes: number;
          target_range_end: string;
          target_range_start: string;
        };
        Returns: {
          bucket_start: string;
          diaper_count: number;
          feeding_amount_milliliters: number;
          feeding_count: number;
          note_count: number;
          sleep_minutes: number;
        }[];
      };
      get_measurement_evolution: {
        Args: { target_baby_id: string };
        Returns: {
          head_circumference_millimeters: number | null;
          length_millimeters: number | null;
          measured_at: string;
          measurement_source: string | null;
          weight_grams: number | null;
        }[];
      };
      get_daily_care_summary: {
        Args: {
          target_baby_id: string;
          target_range_end: string;
          target_range_start: string;
        };
        Returns: {
          average_feeding_interval_minutes: number | null;
          diaper_both_count: number;
          diaper_dirty_count: number;
          diaper_wet_count: number;
          feeding_amount_count: number;
          feeding_amount_milliliters: number;
          feeding_count: number;
          latest_head_circumference_millimeters: number | null;
          latest_length_millimeters: number | null;
          latest_measurement_at: string | null;
          latest_measurement_source: string | null;
          latest_weight_grams: number | null;
          note_count: number;
          sleep_minutes: number;
        }[];
      };
      get_baby_expense_total: {
        Args: {
          target_baby_id: string;
          target_category?: BabyExpenseCategory | null;
          target_end_date: string;
          target_paid_by_user_id?: string | null;
          target_retired?: boolean;
          target_start_date: string;
        };
        Returns: number;
      };
      list_baby_text_suggestions: {
        Args: {
          max_results?: number;
          target_baby_id: string;
          target_kind: 'care_note' | 'expense_concept';
          target_query?: string;
        };
        Returns: {
          last_used_at: string;
          occurrence_count: number;
          value: string;
        }[];
      };
      rename_family: {
        Args: {
          target_family_id: string;
          target_name: string;
        };
        Returns: undefined;
      };
      delete_personal_account_data: {
        Args: { target_user_id: string };
        Returns: undefined;
      };
      delete_owned_families_and_personal_account_data: {
        Args: { target_user_id: string };
        Returns: undefined;
      };
      prepare_family_story: {
        Args: {
          target_baby_id: string;
          target_file_size_bytes: number;
          target_mime_type: string;
        };
        Returns: {
          expires_at: string;
          id: string;
          storage_path: string;
        }[];
      };
      prepare_family_story_media: {
        Args: {
          target_baby_id: string;
          target_duration_ms: number | null;
          target_file_size_bytes: number;
          target_mime_type: string;
        };
        Returns: {
          expires_at: string;
          id: string;
          storage_path: string;
        }[];
      };
      publish_family_story: {
        Args: { target_story_id: string };
        Returns: undefined;
      };
      mark_family_story_viewed: {
        Args: { target_story_id: string };
        Returns: undefined;
      };
      set_family_story_reaction: {
        Args: {
          target_reaction: FamilyStoryReaction | null;
          target_story_id: string;
        };
        Returns: undefined;
      };
      save_baby_expense: {
        Args: {
          target_amount_minor: number;
          target_baby_id: string;
          target_category: BabyExpenseCategory;
          target_concept: string;
          target_expense_date: string;
          target_expense_id: string | null;
          target_notes: string | null;
          target_paid_by_user_id: string;
          target_timezone_offset_minutes: number;
        };
        Returns: string;
      };
      save_baby_medication: {
        Args: {
          target_administration_route: string | null;
          target_baby_id: string;
          target_category: BabyMedicationCategory;
          target_end_date: string | null;
          target_indicated_by: string | null;
          target_indicated_dose_amount: number | null;
          target_indicated_dose_unit: string | null;
          target_instructions: string | null;
          target_medication_id: string | null;
          target_name: string;
          target_presentation: string | null;
          target_start_date: string | null;
          target_status: BabyMedicationStatus;
        };
        Returns: string;
      };
      list_medication_administration_filter_options: {
        Args: {
          target_baby_id: string;
          target_end_at?: string | null;
          target_retired?: boolean;
          target_start_at?: string | null;
        };
        Returns: {
          medication_id: string;
          medication_name: string;
          medication_presentation: string | null;
        }[];
      };
      save_medication_administration: {
        Args: {
          target_administered_at: string;
          target_administration_id: string | null;
          target_dose_amount: number;
          target_dose_unit: string;
          target_medication_id: string;
          target_notes: string | null;
        };
        Returns: string;
      };
      set_baby_medication_retired: {
        Args: { should_retire: boolean; target_medication_id: string };
        Returns: undefined;
      };
      set_medication_administration_retired: {
        Args: { should_retire: boolean; target_administration_id: string };
        Returns: undefined;
      };
      set_baby_expense_retired: {
        Args: {
          should_retire: boolean;
          target_expense_id: string;
        };
        Returns: undefined;
      };
      set_family_expense_currency: {
        Args: {
          target_currency: string;
          target_family_id: string;
        };
        Returns: undefined;
      };
      retire_family_story: {
        Args: { target_story_id: string };
        Returns: undefined;
      };
      restore_care_record: {
        Args: {
          target_baby_id: string;
          target_record_id: string;
          target_source_type: string;
        };
        Returns: undefined;
      };
      retire_care_records: {
        Args: {
          target_baby_id: string;
          target_records: Json;
        };
        Returns: number;
      };
      update_care_record: {
        Args: {
          target_baby_id: string;
          target_payload: Json;
          target_record_id: string;
          target_source_type: string;
        };
        Returns: undefined;
      };
      accept_family_invitation: {
        Args: {
          target_code: string;
          target_display_name: string;
          target_relationship: FamilyRelationship;
        };
        Returns: string;
      };
      create_family: {
        Args: {
          target_display_name: string;
          target_name: string;
          target_relationship: FamilyRelationship;
        };
        Returns: string;
      };
      create_family_invitation: {
        Args: {
          target_family_id: string;
          target_role: Exclude<FamilyRole, 'owner'>;
          validity_hours?: number;
        };
        Returns: {
          invitation_code: string;
          invitation_expires_at: string;
          invitation_id: string;
        }[];
      };
      revoke_family_invitation: {
        Args: {
          target_invitation_id: string;
        };
        Returns: undefined;
      };
      list_archived_babies: {
        Args: Record<string, never>;
        Returns: {
          archived_at: string;
          baby_id: string;
          baby_name: string;
          family_id: string;
        }[];
      };
      remove_family_member: {
        Args: {
          target_member_id: string;
        };
        Returns: undefined;
      };
      register_push_device: {
        Args: {
          target_expo_push_token: string;
          target_platform: string;
        };
        Returns: string;
      };
      register_web_push_device: {
        Args: {
          target_firebase_installation_id: string;
        };
        Returns: string;
      };
      finish_baby_contraction: {
        Args: { target_contraction_id: string };
        Returns: undefined;
      };
      set_baby_archived: {
        Args: {
          should_archive: boolean;
          target_baby_id: string;
        };
        Returns: undefined;
      };
      set_baby_following: {
        Args: {
          should_follow: boolean;
          target_baby_id: string;
        };
        Returns: undefined;
      };
      transfer_family_ownership: {
        Args: { target_member_id: string };
        Returns: undefined;
      };
      update_my_family_identity: {
        Args: {
          target_display_name: string;
          target_family_id: string;
          target_relationship: FamilyRelationship;
        };
        Returns: undefined;
      };
      save_baby_profile: {
        Args: {
          target_baby_id: string | null;
          target_family_id: string;
          target_birth_date: string | null;
          target_blood_group: BloodGroup | null;
          target_expected_due_date: string | null;
          target_gestational_days: number | null;
          target_gestational_weeks: number | null;
          target_head_circumference_millimeters: number | null;
          target_length_millimeters: number | null;
          target_life_stage: BabyLifeStage;
          target_name: string;
          target_notes: string | null;
          target_rhesus_factor: RhesusFactor | null;
          target_sex_at_birth: SexAtBirth | null;
          target_weight_grams: number | null;
        };
        Returns: string;
      };
      start_baby_contraction: {
        Args: { target_baby_id: string };
        Returns: string;
      };
    };
    Enums: {
      baby_contact_category: BabyContactCategory;
      baby_document_category: BabyDocumentCategory;
      baby_expense_category: BabyExpenseCategory;
      baby_medication_category: BabyMedicationCategory;
      baby_medication_status: BabyMedicationStatus;
      baby_life_stage: BabyLifeStage;
      blood_group: BloodGroup;
      breast_side: BreastSide;
      care_event_type: CareEventType;
      diaper_condition: DiaperCondition;
      family_relationship: FamilyRelationship;
      family_role: FamilyRole;
      feeding_method: FeedingMethod;
      rhesus_factor: RhesusFactor;
      sex_at_birth: SexAtBirth;
    };
    CompositeTypes: Record<string, never>;
  };
};
