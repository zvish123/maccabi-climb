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
      admin_account: {
        Row: {
          email: string | null
          id: boolean
          must_change_password: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          id?: boolean
          must_change_password?: boolean
          user_id: string
        }
        Update: {
          email?: string | null
          id?: boolean
          must_change_password?: boolean
          user_id?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_competitor_id: string | null
          actor_label: string
          actor_type: string
          competitor_id: string | null
          competitor_label: string | null
          created_at: string
          entity: string
          id: number
          new_value: Json | null
          old_value: Json | null
          route_number: number | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_competitor_id?: string | null
          actor_label: string
          actor_type: string
          competitor_id?: string | null
          competitor_label?: string | null
          created_at?: string
          entity: string
          id?: never
          new_value?: Json | null
          old_value?: Json | null
          route_number?: number | null
        }
        Update: {
          action?: string
          actor_competitor_id?: string | null
          actor_label?: string
          actor_type?: string
          competitor_id?: string | null
          competitor_label?: string | null
          created_at?: string
          entity?: string
          id?: never
          new_value?: Json | null
          old_value?: Json | null
          route_number?: number | null
        }
        Relationships: []
      }
      competition_settings: {
        Row: {
          active_categories: Database["public"]["Enums"]["competitor_category"][]
          closes_at: string | null
          id: boolean
          opens_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_categories?: Database["public"]["Enums"]["competitor_category"][]
          closes_at?: string | null
          id?: boolean
          opens_at?: string | null
          updated_at?: string
        }
        Update: {
          active_categories?: Database["public"]["Enums"]["competitor_category"][]
          closes_at?: string | null
          id?: boolean
          opens_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      competitor_identities: {
        Row: {
          competitor_id: string
          national_id: string
        }
        ComputedFields: never
        Insert: {
          competitor_id: string
          national_id: string
        }
        Update: {
          competitor_id?: string
          national_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competitor_identities_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: true
            referencedRelation: "competitors"
            referencedColumns: ["id"]
          },
        ]
      }
      competitors: {
        Row: {
          category: Database["public"]["Enums"]["competitor_category"]
          created_at: string
          first_name: string
          id: string
          id_last4: string
          last_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["competitor_category"]
          created_at?: string
          first_name: string
          id: string
          id_last4: string
          last_name: string
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["competitor_category"]
          created_at?: string
          first_name?: string
          id?: string
          id_last4?: string
          last_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      login_attempts: {
        Row: {
          created_at: string
          id: number
          key: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          key: string
          kind: string
        }
        Update: {
          created_at?: string
          id?: never
          key?: string
          kind?: string
        }
        Relationships: []
      }
      results: {
        Row: {
          attempts: number
          competitor_id: string
          created_at: string
          id: string
          result_type: Database["public"]["Enums"]["result_type"]
          route_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          competitor_id: string
          created_at?: string
          id?: string
          result_type: Database["public"]["Enums"]["result_type"]
          route_number: number
          updated_at?: string
        }
        Update: {
          attempts?: number
          competitor_id?: string
          created_at?: string
          id?: string
          result_type?: Database["public"]["Enums"]["result_type"]
          route_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "results_competitor_id_fkey"
            columns: ["competitor_id"]
            isOneToOne: false
            referencedRelation: "competitors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "results_route_number_fkey"
            columns: ["route_number"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["route_number"]
          },
        ]
      }
      routes: {
        Row: {
          color: string
          grade: string
          route_number: number
          top_points: number
          zone_points: number
        }
        ComputedFields: never
        Insert: {
          color: string
          grade: string
          route_number: number
          top_points: number
          zone_points: number
        }
        Update: {
          color?: string
          grade?: string
          route_number?: number
          top_points?: number
          zone_points?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_competition_open: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_operator: { Args: Record<PropertyKey, never>; Returns: boolean }
      srv_admin_lock_seconds: { Args: { _key: string }; Returns: number }
      srv_admin_login_failed: { Args: { _key: string }; Returns: undefined }
      srv_admin_login_ok: { Args: { _key: string }; Returns: undefined }
      srv_create_competitor: {
        Args: {
          _actor_id: string
          _actor_type: string
          _category: Database["public"]["Enums"]["competitor_category"]
          _first_name: string
          _id: string
          _last_name: string
          _national_id: string
        }
        Returns: undefined
      }
      srv_delete_competitor: { Args: { _id: string }; Returns: undefined }
      srv_rate_limit: {
        Args: {
          _key: string
          _kind: string
          _max: number
          _window_seconds: number
        }
        Returns: boolean
      }
      srv_update_competitor: {
        Args: {
          _category: Database["public"]["Enums"]["competitor_category"]
          _first_name: string
          _id: string
          _last_name: string
          _national_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin"
      competitor_category:
        | "masters_men"
        | "masters_women"
        | "u30_men"
        | "u30_women"
        | "u40_men"
        | "u40_women"
        | "seniors_men"
        | "seniors_women"
      result_type: "top" | "zone"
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
    Enums: {
      app_role: ["admin"],
      competitor_category: [
        "masters_men",
        "masters_women",
        "u30_men",
        "u30_women",
        "u40_men",
        "u40_women",
        "seniors_men",
        "seniors_women",
      ],
      result_type: ["top", "zone"],
    },
  },
} as const
