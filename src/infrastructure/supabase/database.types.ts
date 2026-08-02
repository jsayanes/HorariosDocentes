export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      academic_years: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
          year: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          id: string
          name: string
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      base_classes: {
        Row: {
          academic_year_id: string
          color: string | null
          created_at: string
          day_of_week: string
          group_id: string
          id: string
          institution_id: string
          notes: string | null
          start_time: string | null
          end_time: string | null
          subject_id: string
          time_slot_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          academic_year_id: string
          color?: string | null
          created_at?: string
          day_of_week: string
          group_id: string
          id: string
          institution_id: string
          notes?: string | null
          start_time?: string | null
          end_time?: string | null
          subject_id: string
          time_slot_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          academic_year_id?: string
          color?: string | null
          created_at?: string
          day_of_week?: string
          group_id?: string
          id?: string
          institution_id?: string
          notes?: string | null
          start_time?: string | null
          end_time?: string | null
          subject_id?: string
          time_slot_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "base_classes_user_id_academic_year_id_fkey"
            columns: ["user_id", "academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "base_classes_user_id_group_id_fkey"
            columns: ["user_id", "group_id"]
            isOneToOne: false
            referencedRelation: "student_groups"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "base_classes_user_id_institution_id_fkey"
            columns: ["user_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "base_classes_user_id_subject_id_fkey"
            columns: ["user_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "base_classes_user_id_time_slot_id_fkey"
            columns: ["user_id", "time_slot_id"]
            isOneToOne: false
            referencedRelation: "time_slots"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      institutions: {
        Row: {
          abbreviation: string | null
          color: string | null
          created_at: string
          id: string
          location_id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          abbreviation?: string | null
          color?: string | null
          created_at?: string
          id: string
          location_id: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          abbreviation?: string | null
          color?: string | null
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "institutions_user_id_location_id_fkey"
            columns: ["user_id", "location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      locations: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      schedule_grid_settings: {
        Row: {
          active_days: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          active_days: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          active_days?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      student_groups: {
        Row: {
          active: boolean
          color: string | null
          created_at: string
          id: string
          institution_id: string
          name: string
          subject_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          color?: string | null
          created_at?: string
          id: string
          institution_id: string
          name: string
          subject_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          color?: string | null
          created_at?: string
          id?: string
          institution_id?: string
          name?: string
          subject_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_groups_user_id_institution_id_fkey"
            columns: ["user_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "student_groups_user_id_subject_id_fkey"
            columns: ["user_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      subjects: {
        Row: {
          abbreviation: string | null
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          abbreviation?: string | null
          color?: string | null
          created_at?: string
          id: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          abbreviation?: string | null
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      time_slots: {
        Row: {
          active: boolean
          end_time: string
          id: string
          name: string
          period_label: string
          shift: string
          sort_order: number
          start_time: string
          user_id: string
        }
        Insert: {
          active?: boolean
          end_time: string
          id: string
          name: string
          period_label: string
          shift: string
          sort_order: number
          start_time: string
          user_id: string
        }
        Update: {
          active?: boolean
          end_time?: string
          id?: string
          name?: string
          period_label?: string
          shift?: string
          sort_order?: number
          start_time?: string
          user_id?: string
        }
        Relationships: []
      }
      weekly_changes: {
        Row: {
          academic_year_id: string | null
          base_class_id: string | null
          change_type: string
          color: string | null
          created_at: string
          day_of_week: string | null
          group_id: string | null
          id: string
          institution_id: string | null
          notes: string | null
          start_time: string | null
          end_time: string | null
          subject_id: string | null
          time_slot_id: string | null
          updated_at: string
          user_id: string
          week_start: string
        }
        Insert: {
          academic_year_id?: string | null
          base_class_id?: string | null
          change_type: string
          color?: string | null
          created_at?: string
          day_of_week?: string | null
          group_id?: string | null
          id: string
          institution_id?: string | null
          notes?: string | null
          start_time?: string | null
          end_time?: string | null
          subject_id?: string | null
          time_slot_id?: string | null
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          academic_year_id?: string | null
          base_class_id?: string | null
          change_type?: string
          color?: string | null
          created_at?: string
          day_of_week?: string | null
          group_id?: string | null
          id?: string
          institution_id?: string | null
          notes?: string | null
          start_time?: string | null
          end_time?: string | null
          subject_id?: string | null
          time_slot_id?: string | null
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_changes_user_id_academic_year_id_fkey"
            columns: ["user_id", "academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "weekly_changes_user_id_base_class_id_fkey"
            columns: ["user_id", "base_class_id"]
            isOneToOne: false
            referencedRelation: "base_classes"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "weekly_changes_user_id_group_id_fkey"
            columns: ["user_id", "group_id"]
            isOneToOne: false
            referencedRelation: "student_groups"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "weekly_changes_user_id_institution_id_fkey"
            columns: ["user_id", "institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "weekly_changes_user_id_subject_id_fkey"
            columns: ["user_id", "subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "weekly_changes_user_id_time_slot_id_fkey"
            columns: ["user_id", "time_slot_id"]
            isOneToOne: false
            referencedRelation: "time_slots"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_unique_schedule_days: { Args: { p_days: string[] }; Returns: boolean }
      reset_schedule_snapshot: { Args: { p_snapshot: Json }; Returns: undefined }
      restore_week: { Args: { p_week_start: string }; Returns: number }
      save_weekly_change: { Args: { p_change: Json }; Returns: undefined }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
