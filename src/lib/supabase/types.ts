export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      ad_iterations: {
        Row: {
          created_at: string | null
          generation_id: string | null
          id: string
          iteration_type: string
          parent_ad_id: string | null
          performance_vs_parent: number | null
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          generation_id?: string | null
          id?: string
          iteration_type: string
          parent_ad_id?: string | null
          performance_vs_parent?: number | null
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          generation_id?: string | null
          id?: string
          iteration_type?: string
          parent_ad_id?: string | null
          performance_vs_parent?: number | null
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_iterations_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_iterations_parent_ad_id_fkey"
            columns: ["parent_ad_id"]
            isOneToOne: false
            referencedRelation: "user_winning_ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_iterations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_iterations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_research: {
        Row: {
          ai_analysis: string | null
          aspiration_language: Json | null
          created_at: string | null
          demographics: Json | null
          emotional_triggers: Json | null
          failed_solutions: Json | null
          id: string
          influencer_id: string | null
          keywords: string[] | null
          niche: string
          objections: Json | null
          pain_language: Json | null
          psychographics: Json | null
          raw_research: string | null
          research_sources: Json | null
          status: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          ai_analysis?: string | null
          aspiration_language?: Json | null
          created_at?: string | null
          demographics?: Json | null
          emotional_triggers?: Json | null
          failed_solutions?: Json | null
          id?: string
          influencer_id?: string | null
          keywords?: string[] | null
          niche: string
          objections?: Json | null
          pain_language?: Json | null
          psychographics?: Json | null
          raw_research?: string | null
          research_sources?: Json | null
          status?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          ai_analysis?: string | null
          aspiration_language?: Json | null
          created_at?: string | null
          demographics?: Json | null
          emotional_triggers?: Json | null
          failed_solutions?: Json | null
          id?: string
          influencer_id?: string | null
          keywords?: string[] | null
          niche?: string
          objections?: Json | null
          pain_language?: Json | null
          psychographics?: Json | null
          raw_research?: string | null
          research_sources?: Json | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avatar_research_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avatar_research_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_productions: {
        Row: {
          batch_id: string
          position: number | null
          production_id: string
        }
        Insert: {
          batch_id: string
          position?: number | null
          production_id: string
        }
        Update: {
          batch_id?: string
          position?: number | null
          production_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_productions_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "production_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "batch_productions_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "influencer_productions"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_kits: {
        Row: {
          accent_color: string
          brand_names: string[] | null
          business_description: string | null
          business_name: string | null
          business_type: string | null
          callouts: string[] | null
          created_at: string
          ctas: string[] | null
          font_primary: string
          font_secondary: string
          guidelines: string | null
          headlines: string[] | null
          id: string
          is_default: boolean
          logo_dark_url: string | null
          logo_url: string | null
          name: string
          negative_audience_tones: string[] | null
          offers: string[] | null
          price_points: string[] | null
          primary_color: string
          reference_images: string[] | null
          secondary_color: string
          style_notes: string | null
          subheadlines: string[] | null
          taglines: string[] | null
          target_audience: string | null
          tone_of_voice: string | null
          unique_value_proposition: string | null
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          accent_color?: string
          brand_names?: string[] | null
          business_description?: string | null
          business_name?: string | null
          business_type?: string | null
          callouts?: string[] | null
          created_at?: string
          ctas?: string[] | null
          font_primary?: string
          font_secondary?: string
          guidelines?: string | null
          headlines?: string[] | null
          id?: string
          is_default?: boolean
          logo_dark_url?: string | null
          logo_url?: string | null
          name: string
          negative_audience_tones?: string[] | null
          offers?: string[] | null
          price_points?: string[] | null
          primary_color?: string
          reference_images?: string[] | null
          secondary_color?: string
          style_notes?: string | null
          subheadlines?: string[] | null
          taglines?: string[] | null
          target_audience?: string | null
          tone_of_voice?: string | null
          unique_value_proposition?: string | null
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          accent_color?: string
          brand_names?: string[] | null
          business_description?: string | null
          business_name?: string | null
          business_type?: string | null
          callouts?: string[] | null
          created_at?: string
          ctas?: string[] | null
          font_primary?: string
          font_secondary?: string
          guidelines?: string | null
          headlines?: string[] | null
          id?: string
          is_default?: boolean
          logo_dark_url?: string | null
          logo_url?: string | null
          name?: string
          negative_audience_tones?: string[] | null
          offers?: string[] | null
          price_points?: string[] | null
          primary_color?: string
          reference_images?: string[] | null
          secondary_color?: string
          style_notes?: string | null
          subheadlines?: string[] | null
          taglines?: string[] | null
          target_audience?: string | null
          tone_of_voice?: string | null
          unique_value_proposition?: string | null
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_kits_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_briefs: {
        Row: {
          brand_colors: string[] | null
          brand_fonts: string[] | null
          business_description: string | null
          business_name: string | null
          business_type: string
          callouts: string[] | null
          campaign_id: string
          created_at: string | null
          ctas: string[] | null
          headlines: string[] | null
          id: string
          offers: string[] | null
          price_points: string[] | null
          product_description: string | null
          product_images: string[] | null
          product_name: string | null
          reference_images: string[] | null
          service_description: string | null
          service_name: string | null
          style_notes: string | null
          subheadlines: string[] | null
          target_audience: string | null
          tone_of_voice: string | null
          unique_value_proposition: string | null
          updated_at: string | null
        }
        Insert: {
          brand_colors?: string[] | null
          brand_fonts?: string[] | null
          business_description?: string | null
          business_name?: string | null
          business_type?: string
          callouts?: string[] | null
          campaign_id: string
          created_at?: string | null
          ctas?: string[] | null
          headlines?: string[] | null
          id?: string
          offers?: string[] | null
          price_points?: string[] | null
          product_description?: string | null
          product_images?: string[] | null
          product_name?: string | null
          reference_images?: string[] | null
          service_description?: string | null
          service_name?: string | null
          style_notes?: string | null
          subheadlines?: string[] | null
          target_audience?: string | null
          tone_of_voice?: string | null
          unique_value_proposition?: string | null
          updated_at?: string | null
        }
        Update: {
          brand_colors?: string[] | null
          brand_fonts?: string[] | null
          business_description?: string | null
          business_name?: string | null
          business_type?: string
          callouts?: string[] | null
          campaign_id?: string
          created_at?: string | null
          ctas?: string[] | null
          headlines?: string[] | null
          id?: string
          offers?: string[] | null
          price_points?: string[] | null
          product_description?: string | null
          product_images?: string[] | null
          product_name?: string | null
          reference_images?: string[] | null
          service_description?: string | null
          service_name?: string | null
          style_notes?: string | null
          subheadlines?: string[] | null
          target_audience?: string | null
          tone_of_voice?: string | null
          unique_value_proposition?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_briefs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_characters: {
        Row: {
          campaign_id: string
          character_id: string
          created_at: string | null
          id: string
          is_active: boolean | null
          voice_id: string | null
          weight: number | null
        }
        Insert: {
          campaign_id: string
          character_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          voice_id?: string | null
          weight?: number | null
        }
        Update: {
          campaign_id?: string
          character_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          voice_id?: string | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_characters_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_characters_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_characters_voice_id_fkey"
            columns: ["voice_id"]
            isOneToOne: false
            referencedRelation: "character_voices"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_daily_stats: {
        Row: {
          campaign_id: string
          created_at: string | null
          date: string
          id: string
          productions_completed: number | null
          productions_failed: number | null
          productions_started: number | null
          scripts_approved: number | null
          scripts_generated: number | null
          scripts_rejected: number | null
          updated_at: string | null
          videos_posted: number | null
        }
        Insert: {
          campaign_id: string
          created_at?: string | null
          date: string
          id?: string
          productions_completed?: number | null
          productions_failed?: number | null
          productions_started?: number | null
          scripts_approved?: number | null
          scripts_generated?: number | null
          scripts_rejected?: number | null
          updated_at?: string | null
          videos_posted?: number | null
        }
        Update: {
          campaign_id?: string
          created_at?: string | null
          date?: string
          id?: string
          productions_completed?: number | null
          productions_failed?: number | null
          productions_started?: number | null
          scripts_approved?: number | null
          scripts_generated?: number | null
          scripts_rejected?: number | null
          updated_at?: string | null
          videos_posted?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_daily_stats_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          auto_approve_enabled: boolean | null
          auto_approve_threshold: number | null
          color: string
          created_at: string | null
          daily_quota: number | null
          default_aspect_ratio: string | null
          default_character_id: string | null
          default_video_provider: string | null
          default_voice_id: string | null
          description: string | null
          generation_count: number | null
          guardrails: Json | null
          id: string
          name: string
          niche: string | null
          product_url: string | null
          schedule_days: number[] | null
          schedule_times: string[] | null
          schedule_timezone: string | null
          status: string
          target_audience: string | null
          target_platforms: string[] | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          auto_approve_enabled?: boolean | null
          auto_approve_threshold?: number | null
          color?: string
          created_at?: string | null
          daily_quota?: number | null
          default_aspect_ratio?: string | null
          default_character_id?: string | null
          default_video_provider?: string | null
          default_voice_id?: string | null
          description?: string | null
          generation_count?: number | null
          guardrails?: Json | null
          id?: string
          name: string
          niche?: string | null
          product_url?: string | null
          schedule_days?: number[] | null
          schedule_times?: string[] | null
          schedule_timezone?: string | null
          status?: string
          target_audience?: string | null
          target_platforms?: string[] | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          auto_approve_enabled?: boolean | null
          auto_approve_threshold?: number | null
          color?: string
          created_at?: string | null
          daily_quota?: number | null
          default_aspect_ratio?: string | null
          default_character_id?: string | null
          default_video_provider?: string | null
          default_voice_id?: string | null
          description?: string | null
          generation_count?: number | null
          guardrails?: Json | null
          id?: string
          name?: string
          niche?: string | null
          product_url?: string | null
          schedule_days?: number[] | null
          schedule_times?: string[] | null
          schedule_timezone?: string | null
          status?: string
          target_audience?: string | null
          target_platforms?: string[] | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_default_character_id_fkey"
            columns: ["default_character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_default_voice_id_fkey"
            columns: ["default_voice_id"]
            isOneToOne: false
            referencedRelation: "character_voices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      character_presets: {
        Row: {
          age_build: Json | null
          age_range: string | null
          best_for: string[] | null
          created_at: string | null
          distinctive_features: Json | null
          eyes: Json | null
          face_shape: Json | null
          full_character_prompt: string | null
          gender: string | null
          hair: Json | null
          id: string
          mouth_lips: Json | null
          name: string
          nose: Json | null
          overall_impression: string[] | null
          preview_image_url: string | null
          skin: Json | null
          style_keywords: string[] | null
        }
        Insert: {
          age_build?: Json | null
          age_range?: string | null
          best_for?: string[] | null
          created_at?: string | null
          distinctive_features?: Json | null
          eyes?: Json | null
          face_shape?: Json | null
          full_character_prompt?: string | null
          gender?: string | null
          hair?: Json | null
          id?: string
          mouth_lips?: Json | null
          name: string
          nose?: Json | null
          overall_impression?: string[] | null
          preview_image_url?: string | null
          skin?: Json | null
          style_keywords?: string[] | null
        }
        Update: {
          age_build?: Json | null
          age_range?: string | null
          best_for?: string[] | null
          created_at?: string | null
          distinctive_features?: Json | null
          eyes?: Json | null
          face_shape?: Json | null
          full_character_prompt?: string | null
          gender?: string | null
          hair?: Json | null
          id?: string
          mouth_lips?: Json | null
          name?: string
          nose?: Json | null
          overall_impression?: string[] | null
          preview_image_url?: string | null
          skin?: Json | null
          style_keywords?: string[] | null
        }
        Relationships: []
      }
      character_voices: {
        Row: {
          character_id: string
          created_at: string | null
          creation_method: string | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          name: string
          provider: string
          provider_voice_id: string | null
          sample_audio_url: string | null
          sample_duration_seconds: number | null
          settings: Json | null
          status: string | null
          updated_at: string | null
          user_id: string
          voice_description: string | null
          voice_design_prompt: string | null
          workspace_id: string | null
        }
        Insert: {
          character_id: string
          created_at?: string | null
          creation_method?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name: string
          provider: string
          provider_voice_id?: string | null
          sample_audio_url?: string | null
          sample_duration_seconds?: number | null
          settings?: Json | null
          status?: string | null
          updated_at?: string | null
          user_id: string
          voice_description?: string | null
          voice_design_prompt?: string | null
          workspace_id?: string | null
        }
        Update: {
          character_id?: string
          created_at?: string | null
          creation_method?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name?: string
          provider?: string
          provider_voice_id?: string | null
          sample_audio_url?: string | null
          sample_duration_seconds?: number | null
          settings?: Json | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
          voice_description?: string | null
          voice_design_prompt?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "character_voices_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_voices_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      client_review_tokens: {
        Row: {
          campaign_id: string
          client_email: string | null
          client_name: string | null
          created_at: string | null
          expires_at: string
          id: string
          is_active: boolean | null
          token: string
          user_id: string
        }
        Insert: {
          campaign_id: string
          client_email?: string | null
          client_name?: string | null
          created_at?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean | null
          token?: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          client_email?: string | null
          client_name?: string | null
          created_at?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_review_tokens_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_daily_metrics: {
        Row: {
          account_id: string
          ad_id: string
          ad_name: string | null
          clicks: number | null
          cpl: number | null
          cpm: number | null
          created_at: string | null
          ctr: number | null
          date: string
          frequency: number | null
          id: string
          impressions: number | null
          leads: number | null
          spend: number | null
          user_id: string
        }
        Insert: {
          account_id: string
          ad_id: string
          ad_name?: string | null
          clicks?: number | null
          cpl?: number | null
          cpm?: number | null
          created_at?: string | null
          ctr?: number | null
          date: string
          frequency?: number | null
          id?: string
          impressions?: number | null
          leads?: number | null
          spend?: number | null
          user_id: string
        }
        Update: {
          account_id?: string
          ad_id?: string
          ad_name?: string | null
          clicks?: number | null
          cpl?: number | null
          cpm?: number | null
          created_at?: string | null
          ctr?: number | null
          date?: string
          frequency?: number | null
          id?: string
          impressions?: number | null
          leads?: number | null
          spend?: number | null
          user_id?: string
        }
        Relationships: []
      }
      creative_library: {
        Row: {
          account_id: string
          ad_id: string
          ad_name: string
          adset_id: string | null
          adset_name: string | null
          ai_creative_type: string | null
          ai_hook_tactic: string | null
          ai_messaging_angle: string | null
          ai_tagged_at: string | null
          ai_tags_json: Json | null
          ai_target_audience: string | null
          ai_visual_style: string | null
          best_cpl: number | null
          best_cpm: number | null
          best_ctr: number | null
          campaign_id: string
          campaign_name: string
          creative_type: string | null
          first_seen: string | null
          id: string
          last_seen: string | null
          last_synced: string | null
          status: string | null
          thumbnail_url: string | null
          total_impressions: number | null
          total_leads: number | null
          total_spend: number | null
          user_id: string
        }
        Insert: {
          account_id: string
          ad_id: string
          ad_name: string
          adset_id?: string | null
          adset_name?: string | null
          ai_creative_type?: string | null
          ai_hook_tactic?: string | null
          ai_messaging_angle?: string | null
          ai_tagged_at?: string | null
          ai_tags_json?: Json | null
          ai_target_audience?: string | null
          ai_visual_style?: string | null
          best_cpl?: number | null
          best_cpm?: number | null
          best_ctr?: number | null
          campaign_id: string
          campaign_name: string
          creative_type?: string | null
          first_seen?: string | null
          id?: string
          last_seen?: string | null
          last_synced?: string | null
          status?: string | null
          thumbnail_url?: string | null
          total_impressions?: number | null
          total_leads?: number | null
          total_spend?: number | null
          user_id: string
        }
        Update: {
          account_id?: string
          ad_id?: string
          ad_name?: string
          adset_id?: string | null
          adset_name?: string | null
          ai_creative_type?: string | null
          ai_hook_tactic?: string | null
          ai_messaging_angle?: string | null
          ai_tagged_at?: string | null
          ai_tags_json?: Json | null
          ai_target_audience?: string | null
          ai_visual_style?: string | null
          best_cpl?: number | null
          best_cpm?: number | null
          best_ctr?: number | null
          campaign_id?: string
          campaign_name?: string
          creative_type?: string | null
          first_seen?: string | null
          id?: string
          last_seen?: string | null
          last_synced?: string | null
          status?: string | null
          thumbnail_url?: string | null
          total_impressions?: number | null
          total_leads?: number | null
          total_spend?: number | null
          user_id?: string
        }
        Relationships: []
      }
      creative_tags: {
        Row: {
          account_id: string
          ad_id: string
          ad_name: string | null
          ai_tagged_at: string | null
          avg_cpl: number | null
          avg_ctr: number | null
          created_at: string | null
          first_active_date: string | null
          hook_tactic: string | null
          id: string
          last_active_date: string | null
          messaging_angle: string | null
          status: string | null
          target_audience: string | null
          thumbnail_url: string | null
          total_impressions: number | null
          total_leads: number | null
          total_spend: number | null
          updated_at: string | null
          user_id: string
          visual_style: string | null
        }
        Insert: {
          account_id: string
          ad_id: string
          ad_name?: string | null
          ai_tagged_at?: string | null
          avg_cpl?: number | null
          avg_ctr?: number | null
          created_at?: string | null
          first_active_date?: string | null
          hook_tactic?: string | null
          id?: string
          last_active_date?: string | null
          messaging_angle?: string | null
          status?: string | null
          target_audience?: string | null
          thumbnail_url?: string | null
          total_impressions?: number | null
          total_leads?: number | null
          total_spend?: number | null
          updated_at?: string | null
          user_id: string
          visual_style?: string | null
        }
        Update: {
          account_id?: string
          ad_id?: string
          ad_name?: string | null
          ai_tagged_at?: string | null
          avg_cpl?: number | null
          avg_ctr?: number | null
          created_at?: string | null
          first_active_date?: string | null
          hook_tactic?: string | null
          id?: string
          last_active_date?: string | null
          messaging_angle?: string | null
          status?: string | null
          target_audience?: string | null
          thumbnail_url?: string | null
          total_impressions?: number | null
          total_leads?: number | null
          total_spend?: number | null
          updated_at?: string | null
          user_id?: string
          visual_style?: string | null
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          description: string | null
          id: string
          reference_id: string | null
          reference_type: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      credits: {
        Row: {
          balance: number
          created_at: string
          id: string
          lifetime_purchased: number
          lifetime_used: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          lifetime_purchased?: number
          lifetime_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          lifetime_purchased?: number
          lifetime_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      generations: {
        Row: {
          config: Json | null
          created_at: string | null
          credits_used: number | null
          duration: number | null
          error: string | null
          expires_at: string | null
          id: string
          model: string
          output_url: string | null
          prompt: string
          status: string | null
          thumbnail_url: string | null
          type: string
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          credits_used?: number | null
          duration?: number | null
          error?: string | null
          expires_at?: string | null
          id?: string
          model: string
          output_url?: string | null
          prompt: string
          status?: string | null
          thumbnail_url?: string | null
          type: string
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          credits_used?: number | null
          duration?: number | null
          error?: string | null
          expires_at?: string | null
          id?: string
          model?: string
          output_url?: string | null
          prompt?: string
          status?: string | null
          thumbnail_url?: string | null
          type?: string
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "generations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      hook_templates: {
        Row: {
          best_for: string[] | null
          created_at: string | null
          energy_level: number | null
          examples: Json | null
          formula: string
          hook_type: string
          id: string
          name: string
          variation_levers: Json | null
          why_it_works: string | null
        }
        Insert: {
          best_for?: string[] | null
          created_at?: string | null
          energy_level?: number | null
          examples?: Json | null
          formula: string
          hook_type: string
          id?: string
          name: string
          variation_levers?: Json | null
          why_it_works?: string | null
        }
        Update: {
          best_for?: string[] | null
          created_at?: string | null
          energy_level?: number | null
          examples?: Json | null
          formula?: string
          hook_type?: string
          id?: string
          name?: string
          variation_levers?: Json | null
          why_it_works?: string | null
        }
        Relationships: []
      }
      ig_scrape_cache: {
        Row: {
          expires_at: string
          id: string
          image_count: number
          images: Json
          profile_username: string
          scraped_at: string
          user_id: string
        }
        Insert: {
          expires_at?: string
          id?: string
          image_count?: number
          images?: Json
          profile_username: string
          scraped_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string
          id?: string
          image_count?: number
          images?: Json
          profile_username?: string
          scraped_at?: string
          user_id?: string
        }
        Relationships: []
      }
      influencer_character_images: {
        Row: {
          character_id: string
          created_at: string | null
          id: string
          image_type: string | null
          image_url: string
          is_primary: boolean | null
          metadata: Json | null
          prompt: string | null
          prompt_template: string | null
          thumbnail_url: string | null
        }
        Insert: {
          character_id: string
          created_at?: string | null
          id?: string
          image_type?: string | null
          image_url: string
          is_primary?: boolean | null
          metadata?: Json | null
          prompt?: string | null
          prompt_template?: string | null
          thumbnail_url?: string | null
        }
        Update: {
          character_id?: string
          created_at?: string | null
          id?: string
          image_type?: string | null
          image_url?: string
          is_primary?: boolean | null
          metadata?: Json | null
          prompt?: string | null
          prompt_template?: string | null
          thumbnail_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_character_images_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_characters: {
        Row: {
          authority_signals: string[] | null
          character_bible: string | null
          concept: string | null
          created_at: string | null
          demographics: Json | null
          energy_presence: Json | null
          id: string
          influencer_id: string
          is_active: boolean | null
          name: string
          physical_appearance: Json | null
          settings: Json | null
          style: Json | null
          unique_angle: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          authority_signals?: string[] | null
          character_bible?: string | null
          concept?: string | null
          created_at?: string | null
          demographics?: Json | null
          energy_presence?: Json | null
          id?: string
          influencer_id: string
          is_active?: boolean | null
          name: string
          physical_appearance?: Json | null
          settings?: Json | null
          style?: Json | null
          unique_angle?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          authority_signals?: string[] | null
          character_bible?: string | null
          concept?: string | null
          created_at?: string | null
          demographics?: Json | null
          energy_presence?: Json | null
          id?: string
          influencer_id?: string
          is_active?: boolean | null
          name?: string
          physical_appearance?: Json | null
          settings?: Json | null
          style?: Json | null
          unique_angle?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_characters_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_characters_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_productions: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          aspect_ratio: string | null
          audio_credits_used: number | null
          audio_duration_seconds: number | null
          audio_generated_at: string | null
          audio_url: string | null
          campaign_id: string | null
          caption_style: Json | null
          character_id: string | null
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          final_video_size_bytes: number | null
          final_video_url: string | null
          fps: number | null
          generation_config: Json | null
          has_captions: boolean | null
          has_music: boolean | null
          id: string
          influencer_id: string | null
          music_track: string | null
          music_volume: number | null
          queued_at: string | null
          resolution: string | null
          retry_count: number | null
          script_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["production_status"] | null
          thumbnail_url: string | null
          title: string
          total_credits_used: number | null
          updated_at: string | null
          user_id: string
          video_credits_used: number | null
          video_duration_seconds: number | null
          video_generated_at: string | null
          video_job_id: string | null
          video_provider: string | null
          video_url: string | null
          voice_id: string | null
          workspace_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          aspect_ratio?: string | null
          audio_credits_used?: number | null
          audio_duration_seconds?: number | null
          audio_generated_at?: string | null
          audio_url?: string | null
          campaign_id?: string | null
          caption_style?: Json | null
          character_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          final_video_size_bytes?: number | null
          final_video_url?: string | null
          fps?: number | null
          generation_config?: Json | null
          has_captions?: boolean | null
          has_music?: boolean | null
          id?: string
          influencer_id?: string | null
          music_track?: string | null
          music_volume?: number | null
          queued_at?: string | null
          resolution?: string | null
          retry_count?: number | null
          script_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["production_status"] | null
          thumbnail_url?: string | null
          title: string
          total_credits_used?: number | null
          updated_at?: string | null
          user_id: string
          video_credits_used?: number | null
          video_duration_seconds?: number | null
          video_generated_at?: string | null
          video_job_id?: string | null
          video_provider?: string | null
          video_url?: string | null
          voice_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          aspect_ratio?: string | null
          audio_credits_used?: number | null
          audio_duration_seconds?: number | null
          audio_generated_at?: string | null
          audio_url?: string | null
          campaign_id?: string | null
          caption_style?: Json | null
          character_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          final_video_size_bytes?: number | null
          final_video_url?: string | null
          fps?: number | null
          generation_config?: Json | null
          has_captions?: boolean | null
          has_music?: boolean | null
          id?: string
          influencer_id?: string | null
          music_track?: string | null
          music_volume?: number | null
          queued_at?: string | null
          resolution?: string | null
          retry_count?: number | null
          script_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["production_status"] | null
          thumbnail_url?: string | null
          title?: string
          total_credits_used?: number | null
          updated_at?: string | null
          user_id?: string
          video_credits_used?: number | null
          video_duration_seconds?: number | null
          video_generated_at?: string | null
          video_job_id?: string | null
          video_provider?: string | null
          video_url?: string | null
          voice_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_productions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_productions_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_productions_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_productions_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "influencer_scripts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_productions_voice_id_fkey"
            columns: ["voice_id"]
            isOneToOne: false
            referencedRelation: "character_voices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_productions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_scripts: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          avg_engagement_rate: number | null
          avg_views: number | null
          body: string
          campaign_id: string | null
          character_id: string | null
          close: string | null
          created_at: string | null
          cta_text: string | null
          cta_type: string | null
          emotion_score: number | null
          estimated_duration_seconds: number | null
          full_script: string | null
          generation_slot: Json | null
          hook: string
          hook_score: number | null
          id: string
          influencer_id: string | null
          life_force_appeals:
            | Database["public"]["Enums"]["life_force_desire"][]
            | null
          mental_movie_score: number | null
          mental_movies: string[] | null
          niche: string | null
          offer_id: string | null
          overall_score: number | null
          reframe_score: number | null
          reframe_used: string | null
          rejection_reason: string | null
          script_batch_id: string | null
          script_type: Database["public"]["Enums"]["script_type"]
          status: string | null
          target_emotion: string | null
          times_used: number | null
          title: string
          updated_at: string | null
          user_id: string
          validation_notes: Json | null
          voice_match_score: number | null
          word_count: number | null
          workspace_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          avg_engagement_rate?: number | null
          avg_views?: number | null
          body: string
          campaign_id?: string | null
          character_id?: string | null
          close?: string | null
          created_at?: string | null
          cta_text?: string | null
          cta_type?: string | null
          emotion_score?: number | null
          estimated_duration_seconds?: number | null
          full_script?: string | null
          generation_slot?: Json | null
          hook: string
          hook_score?: number | null
          id?: string
          influencer_id?: string | null
          life_force_appeals?:
            | Database["public"]["Enums"]["life_force_desire"][]
            | null
          mental_movie_score?: number | null
          mental_movies?: string[] | null
          niche?: string | null
          offer_id?: string | null
          overall_score?: number | null
          reframe_score?: number | null
          reframe_used?: string | null
          rejection_reason?: string | null
          script_batch_id?: string | null
          script_type: Database["public"]["Enums"]["script_type"]
          status?: string | null
          target_emotion?: string | null
          times_used?: number | null
          title: string
          updated_at?: string | null
          user_id: string
          validation_notes?: Json | null
          voice_match_score?: number | null
          word_count?: number | null
          workspace_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          avg_engagement_rate?: number | null
          avg_views?: number | null
          body?: string
          campaign_id?: string | null
          character_id?: string | null
          close?: string | null
          created_at?: string | null
          cta_text?: string | null
          cta_type?: string | null
          emotion_score?: number | null
          estimated_duration_seconds?: number | null
          full_script?: string | null
          generation_slot?: Json | null
          hook?: string
          hook_score?: number | null
          id?: string
          influencer_id?: string | null
          life_force_appeals?:
            | Database["public"]["Enums"]["life_force_desire"][]
            | null
          mental_movie_score?: number | null
          mental_movies?: string[] | null
          niche?: string | null
          offer_id?: string | null
          overall_score?: number | null
          reframe_score?: number | null
          reframe_used?: string | null
          rejection_reason?: string | null
          script_batch_id?: string | null
          script_type?: Database["public"]["Enums"]["script_type"]
          status?: string | null
          target_emotion?: string | null
          times_used?: number | null
          title?: string
          updated_at?: string | null
          user_id?: string
          validation_notes?: Json | null
          voice_match_score?: number | null
          word_count?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_scripts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_scripts_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_scripts_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_scripts_script_batch_id_fkey"
            columns: ["script_batch_id"]
            isOneToOne: false
            referencedRelation: "script_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_scripts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_templates: {
        Row: {
          created_at: string | null
          generation_settings: Json
          id: string
          name: string
          reference_images: Json
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          generation_settings?: Json
          id?: string
          name: string
          reference_images?: Json
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          generation_settings?: Json
          id?: string
          name?: string
          reference_images?: Json
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      influencers: {
        Row: {
          avatar_research: Json | null
          avatar_url: string | null
          bio: string | null
          brand_voice: string | null
          content_pillars: string[] | null
          created_at: string | null
          follower_count: number | null
          handle: string | null
          id: string
          is_active: boolean | null
          name: string
          niche: string
          niche_category: string | null
          niche_validation: Json | null
          platform: string | null
          status: string | null
          sub_niche: string | null
          target_audience: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          avatar_research?: Json | null
          avatar_url?: string | null
          bio?: string | null
          brand_voice?: string | null
          content_pillars?: string[] | null
          created_at?: string | null
          follower_count?: number | null
          handle?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          niche: string
          niche_category?: string | null
          niche_validation?: Json | null
          platform?: string | null
          status?: string | null
          sub_niche?: string | null
          target_audience?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          avatar_research?: Json | null
          avatar_url?: string | null
          bio?: string | null
          brand_voice?: string | null
          content_pillars?: string[] | null
          created_at?: string | null
          follower_count?: number | null
          handle?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          niche?: string
          niche_category?: string | null
          niche_validation?: Json | null
          platform?: string | null
          status?: string | null
          sub_niche?: string | null
          target_audience?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      intelligence_cache: {
        Row: {
          account_id: string
          cache_type: string
          computed_at: string
          data: Json
          expires_at: string
          id: string
          user_id: string
        }
        Insert: {
          account_id: string
          cache_type: string
          computed_at?: string
          data?: Json
          expires_at?: string
          id?: string
          user_id: string
        }
        Update: {
          account_id?: string
          cache_type?: string
          computed_at?: string
          data?: Json
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      lighting_presets: {
        Row: {
          best_for: string[] | null
          color_temperature: string | null
          created_at: string | null
          description: string
          display_name: string
          id: string
          mood: string | null
          name: string
        }
        Insert: {
          best_for?: string[] | null
          color_temperature?: string | null
          created_at?: string | null
          description: string
          display_name: string
          id?: string
          mood?: string | null
          name: string
        }
        Update: {
          best_for?: string[] | null
          color_temperature?: string | null
          created_at?: string | null
          description?: string
          display_name?: string
          id?: string
          mood?: string | null
          name?: string
        }
        Relationships: []
      }
      media: {
        Row: {
          campaign_id: string | null
          created_at: string | null
          duration: number | null
          file_size: number
          file_url: string
          id: string
          name: string
          tags: string[] | null
          thumbnail_url: string | null
          type: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          campaign_id?: string | null
          created_at?: string | null
          duration?: number | null
          file_size?: number
          file_url: string
          id?: string
          name: string
          tags?: string[] | null
          thumbnail_url?: string | null
          type: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string | null
          duration?: number | null
          file_size?: number
          file_url?: string
          id?: string
          name?: string
          tags?: string[] | null
          thumbnail_url?: string | null
          type?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      niche_validations: {
        Row: {
          age_demographic_score: number | null
          ai_feedback: string | null
          audience_size: number | null
          category: string | null
          competitor_analysis: Json | null
          created_at: string | null
          daily_pain_score: number | null
          existing_audience: boolean | null
          id: string
          influencer_id: string | null
          monetization_score: number | null
          niche_idea: string
          offer_fit_score: number | null
          opportunities: string[] | null
          overall_score: number | null
          price_point: string | null
          recommended_angles: string[] | null
          specific_transformation_score: number | null
          status: string | null
          strengths: string[] | null
          target_audience: string | null
          transformation_promise: string | null
          updated_at: string | null
          user_id: string
          validated_at: string | null
          validation_result: Json | null
          verdict: string | null
          weaknesses: string[] | null
          workspace_id: string | null
        }
        Insert: {
          age_demographic_score?: number | null
          ai_feedback?: string | null
          audience_size?: number | null
          category?: string | null
          competitor_analysis?: Json | null
          created_at?: string | null
          daily_pain_score?: number | null
          existing_audience?: boolean | null
          id?: string
          influencer_id?: string | null
          monetization_score?: number | null
          niche_idea: string
          offer_fit_score?: number | null
          opportunities?: string[] | null
          overall_score?: number | null
          price_point?: string | null
          recommended_angles?: string[] | null
          specific_transformation_score?: number | null
          status?: string | null
          strengths?: string[] | null
          target_audience?: string | null
          transformation_promise?: string | null
          updated_at?: string | null
          user_id: string
          validated_at?: string | null
          validation_result?: Json | null
          verdict?: string | null
          weaknesses?: string[] | null
          workspace_id?: string | null
        }
        Update: {
          age_demographic_score?: number | null
          ai_feedback?: string | null
          audience_size?: number | null
          category?: string | null
          competitor_analysis?: Json | null
          created_at?: string | null
          daily_pain_score?: number | null
          existing_audience?: boolean | null
          id?: string
          influencer_id?: string | null
          monetization_score?: number | null
          niche_idea?: string
          offer_fit_score?: number | null
          opportunities?: string[] | null
          overall_score?: number | null
          price_point?: string | null
          recommended_angles?: string[] | null
          specific_transformation_score?: number | null
          status?: string | null
          strengths?: string[] | null
          target_audience?: string | null
          transformation_promise?: string | null
          updated_at?: string | null
          user_id?: string
          validated_at?: string | null
          validation_result?: Json | null
          verdict?: string | null
          weaknesses?: string[] | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "niche_validations_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "niche_validations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          message: string
          read: boolean
          title: string
          type: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          message: string
          read?: boolean
          title: string
          type: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          message?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      production_batches: {
        Row: {
          completed_at: string | null
          completed_productions: number | null
          created_at: string | null
          default_aspect_ratio: string | null
          default_character_id: string | null
          default_video_provider: string | null
          default_voice_id: string | null
          description: string | null
          failed_productions: number | null
          id: string
          influencer_id: string | null
          name: string
          started_at: string | null
          status: string | null
          total_productions: number | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          completed_at?: string | null
          completed_productions?: number | null
          created_at?: string | null
          default_aspect_ratio?: string | null
          default_character_id?: string | null
          default_video_provider?: string | null
          default_voice_id?: string | null
          description?: string | null
          failed_productions?: number | null
          id?: string
          influencer_id?: string | null
          name: string
          started_at?: string | null
          status?: string | null
          total_productions?: number | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          completed_at?: string | null
          completed_productions?: number | null
          created_at?: string | null
          default_aspect_ratio?: string | null
          default_character_id?: string | null
          default_video_provider?: string | null
          default_voice_id?: string | null
          description?: string | null
          failed_productions?: number | null
          id?: string
          influencer_id?: string | null
          name?: string
          started_at?: string | null
          status?: string | null
          total_productions?: number | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_batches_default_character_id_fkey"
            columns: ["default_character_id"]
            isOneToOne: false
            referencedRelation: "influencer_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_batches_default_voice_id_fkey"
            columns: ["default_voice_id"]
            isOneToOne: false
            referencedRelation: "character_voices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_batches_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_batches_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      production_exports: {
        Row: {
          created_at: string | null
          error_message: string | null
          export_url: string | null
          exported_at: string | null
          file_size_bytes: number | null
          id: string
          platform: Database["public"]["Enums"]["export_platform"]
          production_id: string
          settings: Json | null
          status: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          export_url?: string | null
          exported_at?: string | null
          file_size_bytes?: number | null
          id?: string
          platform: Database["public"]["Enums"]["export_platform"]
          production_id: string
          settings?: Json | null
          status?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          export_url?: string | null
          exported_at?: string | null
          file_size_bytes?: number | null
          id?: string
          platform?: Database["public"]["Enums"]["export_platform"]
          production_id?: string
          settings?: Json | null
          status?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_exports_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "influencer_productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_exports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      production_queue: {
        Row: {
          created_at: string | null
          id: string
          position: number | null
          priority: number | null
          production_id: string
          scheduled_for: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          position?: number | null
          priority?: number | null
          production_id: string
          scheduled_for?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          position?: number | null
          priority?: number | null
          production_id?: string
          scheduled_for?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_queue_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "influencer_productions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_queue_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_workspace_id: string | null
          avatar_url: string | null
          created_at: string
          credits: number
          credits_topup: number
          email: string
          full_name: string | null
          id: string
        }
        Insert: {
          active_workspace_id?: string | null
          avatar_url?: string | null
          created_at?: string
          credits?: number
          credits_topup?: number
          email: string
          full_name?: string | null
          id: string
        }
        Update: {
          active_workspace_id?: string | null
          avatar_url?: string | null
          created_at?: string
          credits?: number
          credits_topup?: number
          email?: string
          full_name?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_active_workspace_id_fkey"
            columns: ["active_workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      project_scripts: {
        Row: {
          content: string
          created_at: string
          estimated_length: number
          hook_type: string
          id: string
          order_index: number
          original_content: string | null
          project_id: string
          status: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          estimated_length?: number
          hook_type: string
          id?: string
          order_index?: number
          original_content?: string | null
          project_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          estimated_length?: number
          hook_type?: string
          id?: string
          order_index?: number
          original_content?: string | null
          project_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_scripts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_templates: {
        Row: {
          context: Json
          created_at: string
          default_settings: Json
          id: string
          name: string
          script_settings: Json
          type: string
          updated_at: string
          use_count: number
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          context?: Json
          created_at?: string
          default_settings?: Json
          id?: string
          name: string
          script_settings?: Json
          type: string
          updated_at?: string
          use_count?: number
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          context?: Json
          created_at?: string
          default_settings?: Json
          id?: string
          name?: string
          script_settings?: Json
          type?: string
          updated_at?: string
          use_count?: number
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      project_videos: {
        Row: {
          created_at: string
          duration: number | null
          generation_id: string | null
          id: string
          output_url: string | null
          platform_versions: Json
          project_id: string
          rejection_reason: string | null
          script_id: string
          settings: Json
          status: string
          thumbnail_url: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          duration?: number | null
          generation_id?: string | null
          id?: string
          output_url?: string | null
          platform_versions?: Json
          project_id: string
          rejection_reason?: string | null
          script_id: string
          settings?: Json
          status?: string
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration?: number | null
          generation_id?: string | null
          id?: string
          output_url?: string | null
          platform_versions?: Json
          project_id?: string
          rejection_reason?: string | null
          script_id?: string
          settings?: Json
          status?: string
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_videos_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_videos_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "project_scripts"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          approved_count: number
          context: Json
          created_at: string
          default_settings: Json
          id: string
          name: string
          published_count: number
          script_count: number
          status: string
          type: string
          updated_at: string
          user_id: string
          video_count: number
          workspace_id: string | null
        }
        Insert: {
          approved_count?: number
          context?: Json
          created_at?: string
          default_settings?: Json
          id?: string
          name: string
          published_count?: number
          script_count?: number
          status?: string
          type: string
          updated_at?: string
          user_id: string
          video_count?: number
          workspace_id?: string | null
        }
        Update: {
          approved_count?: number
          context?: Json
          created_at?: string
          default_settings?: Json
          id?: string
          name?: string
          published_count?: number
          script_count?: number
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
          video_count?: number
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      report_configs: {
        Row: {
          account_id: string
          agency_logo_url: string | null
          agency_name: string | null
          brand_color: string | null
          created_at: string | null
          id: string
          metrics_included: string[] | null
          refresh_mode: string | null
          show_ai_summary: boolean | null
          show_creative_thumbnails: boolean | null
          slug: string
          user_id: string
        }
        Insert: {
          account_id: string
          agency_logo_url?: string | null
          agency_name?: string | null
          brand_color?: string | null
          created_at?: string | null
          id?: string
          metrics_included?: string[] | null
          refresh_mode?: string | null
          show_ai_summary?: boolean | null
          show_creative_thumbnails?: boolean | null
          slug: string
          user_id: string
        }
        Update: {
          account_id?: string
          agency_logo_url?: string | null
          agency_name?: string | null
          brand_color?: string | null
          created_at?: string | null
          id?: string
          metrics_included?: string[] | null
          refresh_mode?: string | null
          show_ai_summary?: boolean | null
          show_creative_thumbnails?: boolean | null
          slug?: string
          user_id?: string
        }
        Relationships: []
      }
      report_notes: {
        Row: {
          created_at: string | null
          created_by: string
          id: string
          note_text: string
          period_end: string
          period_start: string
          report_config_id: string | null
        }
        Insert: {
          created_at?: string | null
          created_by: string
          id?: string
          note_text: string
          period_end: string
          period_start: string
          report_config_id?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          id?: string
          note_text?: string
          period_end?: string
          period_start?: string
          report_config_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_notes_report_config_id_fkey"
            columns: ["report_config_id"]
            isOneToOne: false
            referencedRelation: "report_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      report_schedules: {
        Row: {
          created_at: string | null
          enabled: boolean | null
          frequency: string
          id: string
          last_sent_at: string | null
          recipient_emails: string[] | null
          report_config_id: string | null
          send_day: number | null
          send_time: string | null
        }
        Insert: {
          created_at?: string | null
          enabled?: boolean | null
          frequency: string
          id?: string
          last_sent_at?: string | null
          recipient_emails?: string[] | null
          report_config_id?: string | null
          send_day?: number | null
          send_time?: string | null
        }
        Update: {
          created_at?: string | null
          enabled?: boolean | null
          frequency?: string
          id?: string
          last_sent_at?: string | null
          recipient_emails?: string[] | null
          report_config_id?: string | null
          send_day?: number | null
          send_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_schedules_report_config_id_fkey"
            columns: ["report_config_id"]
            isOneToOne: false
            referencedRelation: "report_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      rule_triggers: {
        Row: {
          account_id: string
          applied_at: string | null
          applied_by: string | null
          created_at: string | null
          dismissed_at: string | null
          entity_id: string
          entity_name: string | null
          entity_type: string
          estimated_impact: number | null
          id: string
          rule_id: string | null
          snapshot: Json
          snooze_until: string | null
          status: string
          suggested_action: string | null
          suggested_params: Json | null
          user_id: string
        }
        Insert: {
          account_id: string
          applied_at?: string | null
          applied_by?: string | null
          created_at?: string | null
          dismissed_at?: string | null
          entity_id: string
          entity_name?: string | null
          entity_type: string
          estimated_impact?: number | null
          id?: string
          rule_id?: string | null
          snapshot: Json
          snooze_until?: string | null
          status?: string
          suggested_action?: string | null
          suggested_params?: Json | null
          user_id: string
        }
        Update: {
          account_id?: string
          applied_at?: string | null
          applied_by?: string | null
          created_at?: string | null
          dismissed_at?: string | null
          entity_id?: string
          entity_name?: string | null
          entity_type?: string
          estimated_impact?: number | null
          id?: string
          rule_id?: string | null
          snapshot?: Json
          snooze_until?: string | null
          status?: string
          suggested_action?: string | null
          suggested_params?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rule_triggers_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "rules"
            referencedColumns: ["id"]
          },
        ]
      }
      rules: {
        Row: {
          account_id: string
          action_params: Json | null
          action_type: string
          conditions: Json
          cooldown_hours: number | null
          created_at: string | null
          description: string | null
          enabled: boolean | null
          id: string
          last_evaluated_at: string | null
          max_daily_spend_impact: number | null
          mode: string | null
          name: string
          playbook: string | null
          priority: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          account_id: string
          action_params?: Json | null
          action_type: string
          conditions: Json
          cooldown_hours?: number | null
          created_at?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          last_evaluated_at?: string | null
          max_daily_spend_impact?: number | null
          mode?: string | null
          name: string
          playbook?: string | null
          priority?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          account_id?: string
          action_params?: Json | null
          action_type?: string
          conditions?: Json
          cooldown_hours?: number | null
          created_at?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          last_evaluated_at?: string | null
          max_daily_spend_impact?: number | null
          mode?: string | null
          name?: string
          playbook?: string | null
          priority?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      saved_avatars: {
        Row: {
          created_at: string | null
          id: string
          image_urls: string[]
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          image_urls?: string[]
          name: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          image_urls?: string[]
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      script_batches: {
        Row: {
          campaign_id: string
          completed_at: string | null
          created_at: string | null
          diversity_config: Json | null
          error_message: string | null
          id: string
          max_regeneration_attempts: number | null
          started_at: string | null
          status: string
          total_failed_validation: number | null
          total_generated: number | null
          total_passed: number | null
          total_regenerated: number | null
          total_requested: number
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          campaign_id: string
          completed_at?: string | null
          created_at?: string | null
          diversity_config?: Json | null
          error_message?: string | null
          id?: string
          max_regeneration_attempts?: number | null
          started_at?: string | null
          status?: string
          total_failed_validation?: number | null
          total_generated?: number | null
          total_passed?: number | null
          total_regenerated?: number | null
          total_requested?: number
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          campaign_id?: string
          completed_at?: string | null
          created_at?: string | null
          diversity_config?: Json | null
          error_message?: string | null
          id?: string
          max_regeneration_attempts?: number | null
          started_at?: string | null
          status?: string
          total_failed_validation?: number | null
          total_generated?: number | null
          total_passed?: number | null
          total_regenerated?: number | null
          total_requested?: number
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "script_batches_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "script_batches_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      script_generation_logs: {
        Row: {
          additional_context: string | null
          created_at: string | null
          generation_time_ms: number | null
          id: string
          influencer_id: string | null
          script_type: Database["public"]["Enums"]["script_type"]
          scripts_generated: number | null
          topic: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          additional_context?: string | null
          created_at?: string | null
          generation_time_ms?: number | null
          id?: string
          influencer_id?: string | null
          script_type: Database["public"]["Enums"]["script_type"]
          scripts_generated?: number | null
          topic: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          additional_context?: string | null
          created_at?: string | null
          generation_time_ms?: number | null
          id?: string
          influencer_id?: string | null
          script_type?: Database["public"]["Enums"]["script_type"]
          scripts_generated?: number | null
          topic?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "script_generation_logs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "script_generation_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      script_variations: {
        Row: {
          avg_performance_score: number | null
          content: string
          created_at: string | null
          id: string
          is_original: boolean | null
          script_id: string
          times_used: number | null
          variation_type: string
        }
        Insert: {
          avg_performance_score?: number | null
          content: string
          created_at?: string | null
          id?: string
          is_original?: boolean | null
          script_id: string
          times_used?: number | null
          variation_type: string
        }
        Update: {
          avg_performance_score?: number | null
          content?: string
          created_at?: string | null
          id?: string
          is_original?: boolean | null
          script_id?: string
          times_used?: number | null
          variation_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "script_variations_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "influencer_scripts"
            referencedColumns: ["id"]
          },
        ]
      }
      setting_presets: {
        Row: {
          best_for: string[] | null
          category: string | null
          created_at: string | null
          description: string
          display_name: string
          id: string
          lighting_suggestion: string | null
          name: string
        }
        Insert: {
          best_for?: string[] | null
          category?: string | null
          created_at?: string | null
          description: string
          display_name: string
          id?: string
          lighting_suggestion?: string | null
          name: string
        }
        Update: {
          best_for?: string[] | null
          category?: string | null
          created_at?: string | null
          description?: string
          display_name?: string
          id?: string
          lighting_suggestion?: string | null
          name?: string
        }
        Relationships: []
      }
      shared_reports: {
        Row: {
          account_id: string
          account_name: string
          created_at: string | null
          data: Json
          date_label: string
          date_since: string | null
          date_until: string | null
          expires_at: string | null
          id: string
          token: string
          user_id: string
        }
        Insert: {
          account_id: string
          account_name: string
          created_at?: string | null
          data: Json
          date_label: string
          date_since?: string | null
          date_until?: string | null
          expires_at?: string | null
          id?: string
          token?: string
          user_id: string
        }
        Update: {
          account_id?: string
          account_name?: string
          created_at?: string | null
          data?: Json
          date_label?: string
          date_since?: string | null
          date_until?: string | null
          expires_at?: string | null
          id?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          accepted_at: string | null
          account_ids: string[] | null
          created_at: string | null
          id: string
          invite_status: string
          invite_token: string | null
          member_email: string
          member_user_id: string | null
          owner_user_id: string
          role: string
        }
        Insert: {
          accepted_at?: string | null
          account_ids?: string[] | null
          created_at?: string | null
          id?: string
          invite_status?: string
          invite_token?: string | null
          member_email: string
          member_user_id?: string | null
          owner_user_id: string
          role: string
        }
        Update: {
          accepted_at?: string | null
          account_ids?: string[] | null
          created_at?: string | null
          id?: string
          invite_status?: string
          invite_token?: string | null
          member_email?: string
          member_user_id?: string | null
          owner_user_id?: string
          role?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          created_at: string
          credits: number
          credits_topup: number
          current_period_end: string | null
          id: string
          name: string
          owner_id: string
          plan: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          credits?: number
          credits_topup?: number
          current_period_end?: string | null
          id?: string
          name: string
          owner_id: string
          plan?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          credits?: number
          credits_topup?: number
          current_period_end?: string | null
          id?: string
          name?: string
          owner_id?: string
          plan?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ugc_actors: {
        Row: {
          created_at: string | null
          id: string
          image_url: string
          is_favorite: boolean | null
          name: string
          updated_at: string | null
          user_id: string
          voice_id: string | null
          voice_name: string | null
          voice_provider: string | null
          voice_sample_url: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          image_url: string
          is_favorite?: boolean | null
          name: string
          updated_at?: string | null
          user_id: string
          voice_id?: string | null
          voice_name?: string | null
          voice_provider?: string | null
          voice_sample_url?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          image_url?: string
          is_favorite?: boolean | null
          name?: string
          updated_at?: string | null
          user_id?: string
          voice_id?: string | null
          voice_name?: string | null
          voice_provider?: string | null
          voice_sample_url?: string | null
        }
        Relationships: []
      }
      user_api_keys: {
        Row: {
          anthropic_key: string | null
          created_at: string
          elevenlabs_key: string | null
          fal_key: string | null
          id: string
          kie_key: string | null
          minimax_key: string | null
          openai_key: string | null
          resemble_key: string | null
          updated_at: string
          user_id: string
          wavespeed_key: string | null
        }
        Insert: {
          anthropic_key?: string | null
          created_at?: string
          elevenlabs_key?: string | null
          fal_key?: string | null
          id?: string
          kie_key?: string | null
          minimax_key?: string | null
          openai_key?: string | null
          resemble_key?: string | null
          updated_at?: string
          user_id: string
          wavespeed_key?: string | null
        }
        Update: {
          anthropic_key?: string | null
          created_at?: string
          elevenlabs_key?: string | null
          fal_key?: string | null
          id?: string
          kie_key?: string | null
          minimax_key?: string | null
          openai_key?: string | null
          resemble_key?: string | null
          updated_at?: string
          user_id?: string
          wavespeed_key?: string | null
        }
        Relationships: []
      }
      user_winning_ads: {
        Row: {
          angle_used: string | null
          clicks: number | null
          conversions: number | null
          cpa: number | null
          created_at: string | null
          generation_id: string | null
          hook_used: string | null
          id: string
          impressions: number | null
          is_winner: boolean | null
          notes: string | null
          revenue: number | null
          roas: number | null
          spend: number | null
          updated_at: string | null
          user_id: string | null
          visual_style: string | null
          winner_threshold: number | null
          workspace_id: string | null
        }
        Insert: {
          angle_used?: string | null
          clicks?: number | null
          conversions?: number | null
          cpa?: number | null
          created_at?: string | null
          generation_id?: string | null
          hook_used?: string | null
          id?: string
          impressions?: number | null
          is_winner?: boolean | null
          notes?: string | null
          revenue?: number | null
          roas?: number | null
          spend?: number | null
          updated_at?: string | null
          user_id?: string | null
          visual_style?: string | null
          winner_threshold?: number | null
          workspace_id?: string | null
        }
        Update: {
          angle_used?: string | null
          clicks?: number | null
          conversions?: number | null
          cpa?: number | null
          created_at?: string | null
          generation_id?: string | null
          hook_used?: string | null
          id?: string
          impressions?: number | null
          is_winner?: boolean | null
          notes?: string | null
          revenue?: number | null
          roas?: number | null
          spend?: number | null
          updated_at?: string | null
          user_id?: string | null
          visual_style?: string | null
          winner_threshold?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_winning_ads_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_winning_ads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_winning_ads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      visual_styles: {
        Row: {
          created_at: string | null
          display_name: string
          example_prompts: Json | null
          id: string
          industries: string[] | null
          preview_image_url: string | null
          prompt_template: string | null
          style_name: string
          visual_signature: Json | null
          when_to_use: string | null
        }
        Insert: {
          created_at?: string | null
          display_name: string
          example_prompts?: Json | null
          id?: string
          industries?: string[] | null
          preview_image_url?: string | null
          prompt_template?: string | null
          style_name: string
          visual_signature?: Json | null
          when_to_use?: string | null
        }
        Update: {
          created_at?: string | null
          display_name?: string
          example_prompts?: Json | null
          id?: string
          industries?: string[] | null
          preview_image_url?: string | null
          prompt_template?: string | null
          style_name?: string
          visual_signature?: Json | null
          when_to_use?: string | null
        }
        Relationships: []
      }
      voice_audio_generations: {
        Row: {
          audio_url: string | null
          character_count: number | null
          completed_at: string | null
          cost_cents: number | null
          created_at: string | null
          duration_seconds: number | null
          error_message: string | null
          id: string
          provider: string
          provider_response: Json | null
          script_id: string | null
          status: string | null
          text: string
          user_id: string
          voice_id: string
          workspace_id: string | null
        }
        Insert: {
          audio_url?: string | null
          character_count?: number | null
          completed_at?: string | null
          cost_cents?: number | null
          created_at?: string | null
          duration_seconds?: number | null
          error_message?: string | null
          id?: string
          provider: string
          provider_response?: Json | null
          script_id?: string | null
          status?: string | null
          text: string
          user_id: string
          voice_id: string
          workspace_id?: string | null
        }
        Update: {
          audio_url?: string | null
          character_count?: number | null
          completed_at?: string | null
          cost_cents?: number | null
          created_at?: string | null
          duration_seconds?: number | null
          error_message?: string | null
          id?: string
          provider?: string
          provider_response?: Json | null
          script_id?: string | null
          status?: string | null
          text?: string
          user_id?: string
          voice_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_audio_generations_voice_id_fkey"
            columns: ["voice_id"]
            isOneToOne: false
            referencedRelation: "character_voices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_audio_generations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      winning_patterns: {
        Row: {
          audience_temps: string[] | null
          avg_cpa: number | null
          category: string
          conversion_rate: number | null
          created_at: string | null
          description: string
          example_copy: Json | null
          example_hooks: Json | null
          example_visuals: Json | null
          formula: string | null
          id: string
          industries: string[] | null
          name: string
          pattern_type: string
          price_points: string[] | null
          revenue_range: unknown
          updated_at: string | null
          visual_direction: string | null
          when_to_use: string | null
        }
        Insert: {
          audience_temps?: string[] | null
          avg_cpa?: number | null
          category: string
          conversion_rate?: number | null
          created_at?: string | null
          description: string
          example_copy?: Json | null
          example_hooks?: Json | null
          example_visuals?: Json | null
          formula?: string | null
          id?: string
          industries?: string[] | null
          name: string
          pattern_type: string
          price_points?: string[] | null
          revenue_range?: unknown
          updated_at?: string | null
          visual_direction?: string | null
          when_to_use?: string | null
        }
        Update: {
          audience_temps?: string[] | null
          avg_cpa?: number | null
          category?: string
          conversion_rate?: number | null
          created_at?: string | null
          description?: string
          example_copy?: Json | null
          example_hooks?: Json | null
          example_visuals?: Json | null
          formula?: string | null
          id?: string
          industries?: string[] | null
          name?: string
          pattern_type?: string
          price_points?: string[] | null
          revenue_range?: unknown
          updated_at?: string | null
          visual_direction?: string | null
          when_to_use?: string | null
        }
        Relationships: []
      }
      workflow_collaborators: {
        Row: {
          created_at: string | null
          id: string
          invited_by: string | null
          role: string
          user_id: string
          workflow_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          invited_by?: string | null
          role?: string
          user_id: string
          workflow_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          invited_by?: string | null
          role?: string
          user_id?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_collaborators_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_run_nodes: {
        Row: {
          completed_at: string | null
          duration_ms: number | null
          error: string | null
          id: string
          node_id: string
          node_label: string
          node_type: string
          output_summary: Json | null
          retry_count: number
          run_id: string
          started_at: string | null
          status: string
        }
        Insert: {
          completed_at?: string | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          node_id: string
          node_label: string
          node_type: string
          output_summary?: Json | null
          retry_count?: number
          run_id: string
          started_at?: string | null
          status: string
        }
        Update: {
          completed_at?: string | null
          duration_ms?: number | null
          error?: string | null
          id?: string
          node_id?: string
          node_label?: string
          node_type?: string
          output_summary?: Json | null
          retry_count?: number
          run_id?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_run_nodes_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "workflow_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_runs: {
        Row: {
          completed_at: string | null
          completed_nodes: number
          created_at: string
          duration_ms: number | null
          error: string | null
          failed_nodes: number
          id: string
          skipped_nodes: number
          started_at: string
          status: string
          total_nodes: number
          trigger_type: string
          user_id: string
          workflow_id: string
        }
        Insert: {
          completed_at?: string | null
          completed_nodes?: number
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          failed_nodes?: number
          id?: string
          skipped_nodes?: number
          started_at?: string
          status: string
          total_nodes?: number
          trigger_type?: string
          user_id: string
          workflow_id: string
        }
        Update: {
          completed_at?: string | null
          completed_nodes?: number
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          failed_nodes?: number
          id?: string
          skipped_nodes?: number
          started_at?: string
          status?: string
          total_nodes?: number
          trigger_type?: string
          user_id?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_runs_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_schedules: {
        Row: {
          consecutive_failures: number
          created_at: string
          days_of_week: number[] | null
          frequency: string
          id: string
          interval_minutes: number | null
          is_active: boolean
          last_run_at: string | null
          max_consecutive_failures: number
          max_runs_per_day: number
          next_run_at: string | null
          run_times: string[]
          runs_today: number
          runs_today_date: string | null
          timezone: string
          total_runs: number
          updated_at: string
          user_id: string
          workflow_id: string
          workspace_id: string | null
        }
        Insert: {
          consecutive_failures?: number
          created_at?: string
          days_of_week?: number[] | null
          frequency?: string
          id?: string
          interval_minutes?: number | null
          is_active?: boolean
          last_run_at?: string | null
          max_consecutive_failures?: number
          max_runs_per_day?: number
          next_run_at?: string | null
          run_times?: string[]
          runs_today?: number
          runs_today_date?: string | null
          timezone?: string
          total_runs?: number
          updated_at?: string
          user_id: string
          workflow_id: string
          workspace_id?: string | null
        }
        Update: {
          consecutive_failures?: number
          created_at?: string
          days_of_week?: number[] | null
          frequency?: string
          id?: string
          interval_minutes?: number | null
          is_active?: boolean
          last_run_at?: string | null
          max_consecutive_failures?: number
          max_runs_per_day?: number
          next_run_at?: string | null
          run_times?: string[]
          runs_today?: number
          runs_today_date?: string | null
          timezone?: string
          total_runs?: number
          updated_at?: string
          user_id?: string
          workflow_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workflow_schedules_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: true
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_schedules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_versions: {
        Row: {
          created_at: string | null
          edges: Json
          id: string
          name: string | null
          nodes: Json
          user_id: string
          version_number: number
          workflow_id: string
        }
        Insert: {
          created_at?: string | null
          edges?: Json
          id?: string
          name?: string | null
          nodes?: Json
          user_id: string
          version_number: number
          workflow_id: string
        }
        Update: {
          created_at?: string | null
          edges?: Json
          id?: string
          name?: string | null
          nodes?: Json
          user_id?: string
          version_number?: number
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_versions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflows: {
        Row: {
          campaign_id: string | null
          created_at: string
          description: string | null
          edges: Json
          id: string
          name: string
          nodes: Json
          source_template_id: string | null
          thumbnail: string | null
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          campaign_id?: string | null
          created_at?: string
          description?: string | null
          edges?: Json
          id?: string
          name: string
          nodes?: Json
          source_template_id?: string | null
          thumbnail?: string | null
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          description?: string | null
          edges?: Json
          id?: string
          name?: string
          nodes?: Json
          source_template_id?: string | null
          thumbnail?: string | null
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workflows_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflows_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invites: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          role: string
          team_id: string
        }
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          role?: string
          team_id: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          role?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invites_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          id: string
          invited_by: string | null
          joined_at: string
          role: string
          team_id: string
          user_id: string
        }
        Insert: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_products: {
        Row: {
          benefits: string[] | null
          brand_kit_id: string | null
          created_at: string
          description: string | null
          features: string[] | null
          id: string
          images: string[] | null
          name: string
          price: string | null
          product_url: string | null
          target_audience: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          benefits?: string[] | null
          brand_kit_id?: string | null
          created_at?: string
          description?: string | null
          features?: string[] | null
          id?: string
          images?: string[] | null
          name: string
          price?: string | null
          product_url?: string | null
          target_audience?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          benefits?: string[] | null
          brand_kit_id?: string | null
          created_at?: string
          description?: string | null
          features?: string[] | null
          id?: string
          images?: string[] | null
          name?: string
          price?: string | null
          product_url?: string | null
          target_audience?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_products_brand_kit_id_fkey"
            columns: ["brand_kit_id"]
            isOneToOne: false
            referencedRelation: "brand_kits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_products_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_operators: {
        Row: {
          created_at: string
          description: string | null
          id: string
          model: string
          name: string
          output_format: string
          provider: string
          system_prompt: string
          updated_at: string
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          model?: string
          name: string
          output_format?: string
          provider?: string
          system_prompt?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          model?: string
          name?: string
          output_format?: string
          provider?: string
          system_prompt?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_operators_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_credits: {
        Args: {
          p_amount: number
          p_description?: string
          p_reference_id?: string
          p_reference_type?: string
          p_type?: string
          p_user_id: string
        }
        Returns: Json
      }
      can_access_workflow: { Args: { wf_id: string }; Returns: boolean }
      get_template_previews: {
        Args: Record<string, never>
        Returns: {
          template_id: string
          video_url: string
          workflow_id: string
          run_id: string
          completed_at: string | null
        }[]
      }
      deduct_credits: {
        Args: { p_amount: number; p_user_id: string }
        Returns: Json
      }
      deduct_workspace_credits: {
        Args: { p_amount: number; p_workspace_id: string }
        Returns: Json
      }
      increment_template_use_count: {
        Args: { template_id: string }
        Returns: undefined
      }
      is_workflow_owner: { Args: { wf_id: string }; Returns: boolean }
    }
    Enums: {
      export_platform:
        | "tiktok"
        | "instagram_reels"
        | "youtube_shorts"
        | "facebook_reels"
        | "twitter"
        | "linkedin"
        | "raw"
      life_force_desire:
        | "survival_life_extension"
        | "food_beverages"
        | "freedom_from_fear"
        | "sexual_companionship"
        | "comfortable_living"
        | "superiority_winning"
        | "care_protection_loved_ones"
        | "social_approval"
      production_status:
        | "draft"
        | "queued"
        | "generating_audio"
        | "generating_video"
        | "post_processing"
        | "completed"
        | "failed"
        | "cancelled"
      script_type:
        | "affirmation_vision"
        | "problem_solution"
        | "quiet_truth"
        | "pattern_interrupt"
        | "story_based"
        | "soft_bridge"
        | "testimonial_bridge"
        | "direct_ask"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      export_platform: [
        "tiktok",
        "instagram_reels",
        "youtube_shorts",
        "facebook_reels",
        "twitter",
        "linkedin",
        "raw",
      ],
      life_force_desire: [
        "survival_life_extension",
        "food_beverages",
        "freedom_from_fear",
        "sexual_companionship",
        "comfortable_living",
        "superiority_winning",
        "care_protection_loved_ones",
        "social_approval",
      ],
      production_status: [
        "draft",
        "queued",
        "generating_audio",
        "generating_video",
        "post_processing",
        "completed",
        "failed",
        "cancelled",
      ],
      script_type: [
        "affirmation_vision",
        "problem_solution",
        "quiet_truth",
        "pattern_interrupt",
        "story_based",
        "soft_bridge",
        "testimonial_bridge",
        "direct_ask",
      ],
    },
  },
} as const

// ── Type aliases ─────────────────────────────────────────────────────────
export type Workflow = Tables<"workflows">
export type Profile = Tables<"profiles">
export type Generation = Tables<"generations">
export type Campaign = Tables<"campaigns">
export type CampaignBrief = Tables<"campaign_briefs">
export type Influencer = Tables<"influencers">
export type InfluencerCharacter = Tables<"influencer_characters">
export type InfluencerCharacterImage = Tables<"influencer_character_images">
export type CharacterVoice = Tables<"character_voices">
export type InfluencerScript = Tables<"influencer_scripts">
export type InfluencerProduction = Tables<"influencer_productions">
export type ProductionBatch = Tables<"production_batches">
export type ProductionExport = Tables<"production_exports">
export type ProductionQueue = Tables<"production_queue">
export type NicheValidation = Tables<"niche_validations">
export type AvatarResearch = Tables<"avatar_research">
export type VoiceAudioGeneration = Tables<"voice_audio_generations">
export type ScriptVariation = Tables<"script_variations">
export type UserApiKeys = Tables<"user_api_keys">
export type UserWinningAd = Tables<"user_winning_ads">
export type AdIteration = Tables<"ad_iterations">
export type CharacterPreset = Tables<"character_presets">
export type HookTemplate = Tables<"hook_templates">
export type LightingPreset = Tables<"lighting_presets">
export type SettingPreset = Tables<"setting_presets">
export type VisualStyle = Tables<"visual_styles">
export type WinningPattern = Tables<"winning_patterns">
export type Media = Tables<"media">
export type Project = Tables<"projects">
export type ProjectScript = Tables<"project_scripts">
export type ProjectTemplate = Tables<"project_templates">
export type ProjectVideo = Tables<"project_videos">
export type ScriptGenerationLog = Tables<"script_generation_logs">
export type BrandKit = Tables<"brand_kits">
export type Team = Tables<"teams">
export type WorkspaceMember = Tables<"workspace_members">
export type WorkspaceInvite = Tables<"workspace_invites">
export type WorkspaceProduct = Tables<"workspace_products">

// Insert aliases
export type GenerationInsert = TablesInsert<"generations">
export type WorkflowInsert = TablesInsert<"workflows">
export type BrandKitInsert = TablesInsert<"brand_kits">
export type TeamInsert = TablesInsert<"teams">
export type WorkspaceProductInsert = TablesInsert<"workspace_products">

// Legacy placeholder type aliases (used by some pages)
export type Notification = {
  id: string
  user_id: string
  type: NotificationType
  title: string
  message: string
  data: unknown
  read: boolean
  created_at: string
}
export type NotificationType = 'generation_complete' | 'generation_failed' | 'credits_low' | 'team_invite' | 'post_published' | 'system'

export type Template = {
  id: string
  user_id: string | null
  name: string
  description: string | null
  category: TemplateCategory
  prompt_template: string
  settings: Record<string, unknown>
  variables: Record<string, string>
  thumbnail_url: string | null
  is_public: boolean
  use_count: number
  created_at: string
  updated_at: string
}
export type TemplateInsert = Partial<Template> & { name: string; category: TemplateCategory; prompt_template: string }
export type TemplateCategory = 'product_demo' | 'testimonial' | 'before_after' | 'unboxing' | 'problem_solution' | 'tutorial' | 'lifestyle' | 'custom'
export type Collection = {
  id: string
  user_id: string
  name: string
  description: string | null
  cover_url: string | null
  is_public: boolean
  item_count: number
  created_at: string
  updated_at: string
}
export type CollectionInsert = Partial<Collection> & { user_id: string; name: string }
export type Asset = {
  id: string
  user_id: string
  type: 'image' | 'video' | 'audio' | 'document'
  name: string
  url: string
  thumbnail_url: string | null
  file_size: number | null
  mime_type: string | null
  metadata: Record<string, unknown> | null
  collection_id: string | null
  created_at: string
  updated_at: string
}
export type AssetInsert = Partial<Asset> & { user_id: string; type: Asset['type']; name: string; url: string }
export type ABTest = {
  id: string
  user_id: string
  name: string
  description: string | null
  status: 'draft' | 'running' | 'completed'
  winner_id: string | null
  created_at: string
  updated_at: string
}
export type ABTestVariant = {
  id: string
  ab_test_id: string
  generation_id: string
  name: string
  impressions: number
  clicks: number
  conversions: number
  notes: string | null
  created_at: string
}

// Enum type aliases
export type ExportPlatform = Database["public"]["Enums"]["export_platform"]
export type LifeForceDesire = Database["public"]["Enums"]["life_force_desire"]
export type ProductionStatus = Database["public"]["Enums"]["production_status"]
export type ScriptType = Database["public"]["Enums"]["script_type"]

// Workspace type helpers
export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer'
export type WorkspaceMembership = WorkspaceMember & {
  teams?: Team
}
