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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      achievement_definitions: {
        Row: {
          code: string
          coin_reward: number
          description: string
          icon_path: string | null
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          coin_reward?: number
          description: string
          icon_path?: string | null
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          code?: string
          coin_reward?: number
          description?: string
          icon_path?: string | null
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_state: Json | null
          before_state: Json | null
          created_at: string
          id: string
          resource_id: string | null
          resource_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          resource_id?: string | null
          resource_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          resource_id?: string | null
          resource_type?: string
        }
        Relationships: []
      }
      admin_permissions: {
        Row: {
          area: string
          can_edit: boolean
          can_view: boolean
          created_at: string
          expires_at: string | null
          id: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          area: string
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          expires_at?: string | null
          id?: string
          role_id: string
        }
        Update: {
          area?: string
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          expires_at?: string | null
          id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "admin_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_roles: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_owner: boolean
          role_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_owner?: boolean
          role_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_owner?: boolean
          role_name?: string
          user_id?: string
        }
        Relationships: []
      }
      anime_requests: {
        Row: {
          admin_note: string | null
          alternate_title: string | null
          created_at: string
          details: string | null
          id: string
          reason: string | null
          requested_title: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          alternate_title?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason?: string | null
          requested_title: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          alternate_title?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason?: string | null
          requested_title?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anime_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      anime_seasons: {
        Row: {
          anime_id: string
          created_at: string
          id: string
          release_year: number | null
          season_number: number
          synopsis: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          anime_id: string
          created_at?: string
          id?: string
          release_year?: number | null
          season_number: number
          synopsis?: string | null
          title?: string | null
        }
        Update: {
          anime_id?: string
          created_at?: string
          id?: string
          release_year?: number | null
          season_number?: number
          synopsis?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anime_seasons_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      anime_titles: {
        Row: {
          age_rating: string | null
          average_rating: number | null
          banner_asset_id: string | null
          content_type: string
          created_at: string
          genres: string[]
          id: string
          metadata: NonNullable<Json>
          metadata_provider: string | null
          metadata_provider_id: string | null
          poster_asset_id: string | null
          release_status: string | null
          release_year: number | null
          season_label: string | null
          slug: string
          status: string
          studios: string[]
          synopsis: string | null
          title: string
          title_english: string | null
          title_native: string | null
          trailer_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_rating?: string | null
          average_rating?: number | null
          banner_asset_id?: string | null
          content_type: string
          created_at?: string
          genres?: string[]
          id?: string
          metadata?: NonNullable<Json>
          metadata_provider?: string | null
          metadata_provider_id?: string | null
          poster_asset_id?: string | null
          release_status?: string | null
          release_year?: number | null
          season_label?: string | null
          slug: string
          status?: string
          studios?: string[]
          synopsis?: string | null
          title: string
          title_english?: string | null
          title_native?: string | null
          trailer_url?: string | null
          updated_at?: string
        }
        Update: {
          age_rating?: string | null
          average_rating?: number | null
          banner_asset_id?: string | null
          content_type?: string
          created_at?: string
          genres?: string[]
          id?: string
          metadata?: NonNullable<Json>
          metadata_provider?: string | null
          metadata_provider_id?: string | null
          poster_asset_id?: string | null
          release_status?: string | null
          release_year?: number | null
          season_label?: string | null
          slug?: string
          status?: string
          studios?: string[]
          synopsis?: string | null
          title?: string
          title_english?: string | null
          title_native?: string | null
          trailer_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      club_members: {
        Row: {
          club_id: string
          joined_at: string
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          club_id: string
          joined_at?: string
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          club_id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          banner_path: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          owner_id: string
          slug: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          banner_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          owner_id: string
          slug: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          banner_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          owner_id?: string
          slug?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "clubs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coin_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string
          reason: string
          reference_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          idempotency_key: string
          reason: string
          reference_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          reason?: string
          reference_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coin_wallets: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          anime_id: string | null
          body: string
          created_at: string
          id: string
          is_hidden: boolean
          media_paths: string[]
          post_type: string
          updated_at: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          anime_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          media_paths?: string[]
          post_type?: string
          updated_at?: string
          user_id: string
          visibility?: string
        }
        Update: {
          anime_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          media_paths?: string[]
          post_type?: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cosmetics: {
        Row: {
          asset_path: string | null
          available_from: string | null
          available_until: string | null
          code: string
          coin_price: number
          cosmetic_type: string
          description: string | null
          id: string
          is_active: boolean
          is_limited: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          asset_path?: string | null
          available_from?: string | null
          available_until?: string | null
          code: string
          coin_price: number
          cosmetic_type: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_limited?: boolean
          name: string
        }
        Update: {
          asset_path?: string | null
          available_from?: string | null
          available_until?: string | null
          code?: string
          coin_price?: number
          cosmetic_type?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_limited?: boolean
          name?: string
        }
        Relationships: []
      }
      distribution_rights: {
        Row: {
          anime_id: string
          contract_reference: string | null
          created_at: string
          ends_at: string | null
          episode_id: string | null
          id: string
          platform: string
          rights_type: string
          starts_at: string | null
          status: string
          territory_codes: string[]
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          anime_id: string
          contract_reference?: string | null
          created_at?: string
          ends_at?: string | null
          episode_id?: string | null
          id?: string
          platform?: string
          rights_type: string
          starts_at?: string | null
          status?: string
          territory_codes?: string[]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          anime_id?: string
          contract_reference?: string | null
          created_at?: string
          ends_at?: string | null
          episode_id?: string | null
          id?: string
          platform?: string
          rights_type?: string
          starts_at?: string | null
          status?: string
          territory_codes?: string[]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "distribution_rights_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "distribution_rights_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          anime_id: string
          created_at: string
          duration_seconds: number | null
          episode_number: number
          id: string
          intro_end_seconds: number | null
          intro_start_seconds: number | null
          outro_end_seconds: number | null
          outro_start_seconds: number | null
          release_at: string | null
          season_id: string | null
          status: string
          synopsis: string | null
          thumbnail_asset_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anime_id: string
          created_at?: string
          duration_seconds?: number | null
          episode_number: number
          id?: string
          intro_end_seconds?: number | null
          intro_start_seconds?: number | null
          outro_end_seconds?: number | null
          outro_start_seconds?: number | null
          release_at?: string | null
          season_id?: string | null
          status?: string
          synopsis?: string | null
          thumbnail_asset_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          anime_id?: string
          created_at?: string
          duration_seconds?: number | null
          episode_number?: number
          id?: string
          intro_end_seconds?: number | null
          intro_start_seconds?: number | null
          outro_end_seconds?: number | null
          outro_start_seconds?: number | null
          release_at?: string | null
          season_id?: string | null
          status?: string
          synopsis?: string | null
          thumbnail_asset_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "episodes_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "anime_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_thumbnail_asset_id_fkey"
            columns: ["thumbnail_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_id_fkey"
            columns: ["followed_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_event_messages: {
        Row: {
          body: string
          created_at: string
          event_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          event_id: string
          id?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          event_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_event_messages_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "live_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_event_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_events: {
        Row: {
          anime_id: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          event_type: string
          host_name: string
          id: string
          rights_verified: boolean
          starts_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          anime_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_type?: string
          host_name: string
          id?: string
          rights_verified?: boolean
          starts_at?: string | null
          status?: string
          title: string
        }
        Update: {
          anime_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          event_type?: string
          host_name?: string
          id?: string
          rights_verified?: boolean
          starts_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_events_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          anime_id: string | null
          asset_type: string
          attribution: string | null
          bucket_name: string | null
          created_at: string
          episode_id: string | null
          external_url: string | null
          id: string
          locale: string | null
          object_path: string | null
          rights_status: string
          storage_provider: string
        }
        ComputedFields: never
        Insert: {
          anime_id?: string | null
          asset_type: string
          attribution?: string | null
          bucket_name?: string | null
          created_at?: string
          episode_id?: string | null
          external_url?: string | null
          id?: string
          locale?: string | null
          object_path?: string | null
          rights_status?: string
          storage_provider: string
        }
        Update: {
          anime_id?: string | null
          asset_type?: string
          attribution?: string | null
          bucket_name?: string | null
          created_at?: string
          episode_id?: string | null
          external_url?: string | null
          id?: string
          locale?: string | null
          object_path?: string | null
          rights_status?: string
          storage_provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_episode_fk"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: string
          created_at: string
          expires_at: string | null
          id: string
          moderator_id: string | null
          reason: string
          target_id: string | null
          target_type: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          expires_at?: string | null
          id?: string
          moderator_id?: string | null
          reason: string
          target_id?: string | null
          target_type: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          moderator_id?: string | null
          reason?: string
          target_id?: string | null
          target_type?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: string
          email: boolean
          in_app: boolean
          push: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          email?: boolean
          in_app?: boolean
          push?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          email?: boolean
          in_app?: boolean
          push?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          category: string
          created_at: string
          id: string
          read_at: string | null
          target_path: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category: string
          created_at?: string
          id?: string
          read_at?: string | null
          target_path?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          id?: string
          read_at?: string | null
          target_path?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      playback_sources: {
        Row: {
          audio_formats: string[]
          audio_languages: string[]
          available_resolutions: string[]
          codec: string | null
          created_at: string
          drm_systems: string[]
          episode_id: string
          id: string
          manifest_path: string | null
          provider: string
          source_reference: string
          status: string
          subtitle_languages: string[]
        }
        ComputedFields: never
        Insert: {
          audio_formats?: string[]
          audio_languages?: string[]
          available_resolutions?: string[]
          codec?: string | null
          created_at?: string
          drm_systems?: string[]
          episode_id: string
          id?: string
          manifest_path?: string | null
          provider: string
          source_reference: string
          status?: string
          subtitle_languages?: string[]
        }
        Update: {
          audio_formats?: string[]
          audio_languages?: string[]
          available_resolutions?: string[]
          codec?: string | null
          created_at?: string
          drm_systems?: string[]
          episode_id?: string
          id?: string
          manifest_path?: string | null
          provider?: string
          source_reference?: string
          status?: string
          subtitle_languages?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "playback_sources_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          is_hidden: boolean
          parent_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          parent_id?: string | null
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          parent_id?: string | null
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction?: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_preferences: {
        Row: {
          audio_output: string
          audio_quality: string
          autoplay_next: boolean
          playback_speed: number
          player_layout: NonNullable<Json>
          player_mode: string
          preferred_audio_language: string | null
          preferred_quality: string
          preferred_subtitle_language: string | null
          skip_intro: boolean
          skip_outro: boolean
          subtitle_enabled: boolean
          subtitle_style: NonNullable<Json>
          updated_at: string
          user_id: string
          volume_normalization: boolean
        }
        ComputedFields: never
        Insert: {
          audio_output?: string
          audio_quality?: string
          autoplay_next?: boolean
          playback_speed?: number
          player_layout?: NonNullable<Json>
          player_mode?: string
          preferred_audio_language?: string | null
          preferred_quality?: string
          preferred_subtitle_language?: string | null
          skip_intro?: boolean
          skip_outro?: boolean
          subtitle_enabled?: boolean
          subtitle_style?: NonNullable<Json>
          updated_at?: string
          user_id: string
          volume_normalization?: boolean
        }
        Update: {
          audio_output?: string
          audio_quality?: string
          autoplay_next?: boolean
          playback_speed?: number
          player_layout?: NonNullable<Json>
          player_mode?: string
          preferred_audio_language?: string | null
          preferred_quality?: string
          preferred_subtitle_language?: string | null
          skip_intro?: boolean
          skip_outro?: boolean
          subtitle_enabled?: boolean
          subtitle_style?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          volume_normalization?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profile_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activity_visibility: string
          avatar_path: string | null
          banner_path: string | null
          bio: string
          created_at: string
          display_name: string | null
          id: string
          is_public: boolean
          updated_at: string
          username: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          activity_visibility?: string
          avatar_path?: string | null
          banner_path?: string | null
          bio?: string
          created_at?: string
          display_name?: string | null
          id: string
          is_public?: boolean
          updated_at?: string
          username: string
          website_url?: string | null
        }
        Update: {
          activity_visibility?: string
          avatar_path?: string | null
          banner_path?: string | null
          bio?: string
          created_at?: string
          display_name?: string | null
          id?: string
          is_public?: boolean
          updated_at?: string
          username?: string
          website_url?: string | null
        }
        Relationships: []
      }
      ratings: {
        Row: {
          anime_id: string
          reaction: string | null
          score: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anime_id: string
          reaction?: string | null
          score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          anime_id?: string
          reaction?: string | null
          score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratings_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      review_comments: {
        Row: {
          body: string
          contains_spoilers: boolean
          created_at: string
          id: string
          parent_id: string | null
          review_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          contains_spoilers?: boolean
          created_at?: string
          id?: string
          parent_id?: string | null
          review_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          contains_spoilers?: boolean
          created_at?: string
          id?: string
          parent_id?: string | null
          review_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "review_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_comments_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          anime_id: string
          body: string
          contains_spoilers: boolean
          created_at: string
          id: string
          is_visible: boolean
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anime_id: string
          body: string
          contains_spoilers?: boolean
          created_at?: string
          id?: string
          is_visible?: boolean
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          anime_id?: string
          body?: string
          contains_spoilers?: boolean
          created_at?: string
          id?: string
          is_visible?: boolean
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          earned_at: string
          is_displayed: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_id: string
          earned_at?: string
          is_displayed?: boolean
          user_id: string
        }
        Update: {
          achievement_id?: string
          earned_at?: string
          is_displayed?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievement_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_achievements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_cosmetics: {
        Row: {
          acquired_at: string
          cosmetic_id: string
          equipped: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          cosmetic_id: string
          equipped?: boolean
          user_id: string
        }
        Update: {
          acquired_at?: string
          cosmetic_id?: string
          equipped?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_cosmetics_cosmetic_id_fkey"
            columns: ["cosmetic_id"]
            isOneToOne: false
            referencedRelation: "cosmetics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_cosmetics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_downloads: {
        Row: {
          anime_id: string | null
          created_at: string
          device_id: string
          episode_id: string | null
          estimated_bytes: number | null
          id: string
          license_expires_at: string | null
          quality: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anime_id?: string | null
          created_at?: string
          device_id: string
          episode_id?: string | null
          estimated_bytes?: number | null
          id?: string
          license_expires_at?: string | null
          quality: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          anime_id?: string | null
          created_at?: string
          device_id?: string
          episode_id?: string | null
          estimated_bytes?: number | null
          id?: string
          license_expires_at?: string | null
          quality?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_downloads_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_downloads_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_list_items: {
        Row: {
          added_at: string
          anime_id: string
          id: string
          list_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          anime_id: string
          id?: string
          list_id: string
          sort_order?: number
        }
        Update: {
          added_at?: string
          anime_id?: string
          id?: string
          list_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_list_items_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "user_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      user_lists: {
        Row: {
          cover_asset_path: string | null
          created_at: string
          description: string | null
          id: string
          is_system: boolean
          name: string
          sort_order: number
          updated_at: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          cover_asset_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
          sort_order?: number
          updated_at?: string
          user_id: string
          visibility?: string
        }
        Update: {
          cover_asset_path?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_lists_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_history: {
        Row: {
          created_at: string
          device_type: string | null
          episode_id: string
          id: string
          started_at: string
          user_id: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_type?: string | null
          episode_id: string
          id?: string
          started_at?: string
          user_id: string
          watched_seconds?: number
        }
        Update: {
          created_at?: string
          device_type?: string | null
          episode_id?: string
          id?: string
          started_at?: string
          user_id?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "watch_history_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_parties: {
        Row: {
          anime_id: string
          created_at: string
          episode_id: string | null
          host_id: string
          id: string
          scheduled_at: string | null
          status: string
          title: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          anime_id: string
          created_at?: string
          episode_id?: string | null
          host_id: string
          id?: string
          scheduled_at?: string | null
          status?: string
          title?: string | null
          visibility?: string
        }
        Update: {
          anime_id?: string
          created_at?: string
          episode_id?: string | null
          host_id?: string
          id?: string
          scheduled_at?: string | null
          status?: string
          title?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_parties_anime_id_fkey"
            columns: ["anime_id"]
            isOneToOne: false
            referencedRelation: "anime_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_parties_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_parties_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_party_members: {
        Row: {
          joined_at: string
          party_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          party_id: string
          role?: string
          user_id: string
        }
        Update: {
          joined_at?: string
          party_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_party_members_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "watch_parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_party_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_progress: {
        Row: {
          completed: boolean
          duration_seconds: number | null
          episode_id: string
          last_watched_at: string
          position_seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          duration_seconds?: number | null
          episode_id: string
          last_watched_at?: string
          position_seconds?: number
          user_id: string
        }
        Update: {
          completed?: boolean
          duration_seconds?: number | null
          episode_id?: string
          last_watched_at?: string
          position_seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_progress_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
