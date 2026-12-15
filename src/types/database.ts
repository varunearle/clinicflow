
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "appointments": {
                  Row: {
                    "admin_notes": string | null,"clinic_id": string,"consent_at": string,"created_at": string,"email": string | null,"id": string,"message": string | null,"patient_name": string,"phone": string,"preferred_date": string,"preferred_time": string,"service_id": string | null,"status": Database["public"]['Enums']["appointment_status"],"submission_fingerprint": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_notes"?: string | null,"clinic_id": string,"consent_at": string,"created_at"?: string,"email"?: string | null,"id"?: string,"message"?: string | null,"patient_name": string,"phone": string,"preferred_date": string,"preferred_time": string,"service_id"?: string | null,"status"?: Database["public"]['Enums']["appointment_status"],"submission_fingerprint"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "admin_notes"?: string | null,"clinic_id"?: string,"consent_at"?: string,"created_at"?: string,"email"?: string | null,"id"?: string,"message"?: string | null,"patient_name"?: string,"phone"?: string,"preferred_date"?: string,"preferred_time"?: string,"service_id"?: string | null,"status"?: Database["public"]['Enums']["appointment_status"],"submission_fingerprint"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_clinic_id_service_id_fkey"
      columns: ["clinic_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["clinic_id","id"]
    }
                  ]
                },"clinic_gallery": {
                  Row: {
                    "caption": string,"category": string | null,"clinic_id": string,"created_at": string,"display_order": number,"id": string,"image_url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption": string,"category"?: string | null,"clinic_id": string,"created_at"?: string,"display_order"?: number,"id"?: string,"image_url": string
                  }
                  Update: {
                    "caption"?: string,"category"?: string | null,"clinic_id"?: string,"created_at"?: string,"display_order"?: number,"id"?: string,"image_url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinic_gallery_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"clinic_users": {
                  Row: {
                    "clinic_id": string,"created_at": string,"id": string,"role": Database["public"]['Enums']["clinic_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"created_at"?: string,"id"?: string,"role"?: Database["public"]['Enums']["clinic_role"],"user_id": string
                  }
                  Update: {
                    "clinic_id"?: string,"created_at"?: string,"id"?: string,"role"?: Database["public"]['Enums']["clinic_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinic_users_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"clinics": {
                  Row: {
                    "address": string | null,"brand_color": string | null,"care_approach": string | null,"city": string | null,"country": string,"created_at": string,"description": string | null,"email": string | null,"facilities": (string)[],"hero_image_url": string | null,"id": string,"is_demo": boolean,"logo_url": string | null,"maps_embed_url": string | null,"maps_url": string | null,"mission": string | null,"name": string,"opening_hours": NonNullable<Json>,"phone": string | null,"postal_code": string | null,"slug": string,"state": string | null,"tagline": string | null,"timezone": string,"updated_at": string,"whatsapp_message": string | null,"whatsapp_number": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"brand_color"?: string | null,"care_approach"?: string | null,"city"?: string | null,"country"?: string,"created_at"?: string,"description"?: string | null,"email"?: string | null,"facilities"?: (string)[],"hero_image_url"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_url"?: string | null,"maps_embed_url"?: string | null,"maps_url"?: string | null,"mission"?: string | null,"name": string,"opening_hours"?: NonNullable<Json>,"phone"?: string | null,"postal_code"?: string | null,"slug": string,"state"?: string | null,"tagline"?: string | null,"timezone"?: string,"updated_at"?: string,"whatsapp_message"?: string | null,"whatsapp_number"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"brand_color"?: string | null,"care_approach"?: string | null,"city"?: string | null,"country"?: string,"created_at"?: string,"description"?: string | null,"email"?: string | null,"facilities"?: (string)[],"hero_image_url"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_url"?: string | null,"maps_embed_url"?: string | null,"maps_url"?: string | null,"mission"?: string | null,"name"?: string,"opening_hours"?: NonNullable<Json>,"phone"?: string | null,"postal_code"?: string | null,"slug"?: string,"state"?: string | null,"tagline"?: string | null,"timezone"?: string,"updated_at"?: string,"whatsapp_message"?: string | null,"whatsapp_number"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"doctors": {
                  Row: {
                    "biography": string | null,"clinic_id": string,"created_at": string,"display_order": number,"experience_years": number | null,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"qualifications": string | null,"specialization": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "biography"?: string | null,"clinic_id": string,"created_at"?: string,"display_order"?: number,"experience_years"?: number | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"qualifications"?: string | null,"specialization"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "biography"?: string | null,"clinic_id"?: string,"created_at"?: string,"display_order"?: number,"experience_years"?: number | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"qualifications"?: string | null,"specialization"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctors_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"services": {
                  Row: {
                    "clinic_id": string,"created_at": string,"currency": string,"description": string | null,"display_order": number,"duration_minutes": number | null,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"price_max": number | null,"price_min": number | null,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"created_at"?: string,"currency"?: string,"description"?: string | null,"display_order"?: number,"duration_minutes"?: number | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"price_max"?: number | null,"price_min"?: number | null,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "clinic_id"?: string,"created_at"?: string,"currency"?: string,"description"?: string | null,"display_order"?: number,"duration_minutes"?: number | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"price_max"?: number | null,"price_min"?: number | null,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                },"testimonials": {
                  Row: {
                    "clinic_id": string,"content": string,"created_at": string,"id": string,"is_approved": boolean,"patient_display_name": string,"permission_confirmed": boolean,"rating": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "clinic_id": string,"content": string,"created_at"?: string,"id"?: string,"is_approved"?: boolean,"patient_display_name": string,"permission_confirmed"?: boolean,"rating"?: number | null
                  }
                  Update: {
                    "clinic_id"?: string,"content"?: string,"created_at"?: string,"id"?: string,"is_approved"?: boolean,"patient_display_name"?: string,"permission_confirmed"?: boolean,"rating"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "testimonials_clinic_id_fkey"
      columns: ["clinic_id"]
isOneToOne: false
      referencedRelation: "clinics"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "appointment_stats":
{ Args: { "p_clinic_id": string }; Returns: {
              "status": Database["public"]['Enums']["appointment_status"],"total": number
            }[]
                           },
"check_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"has_clinic_role":
{ Args: { "p_clinic_id": string,"p_roles": (Database["public"]['Enums']["clinic_role"])[] }; Returns: boolean
                           },
"is_clinic_member":
{ Args: { "p_clinic_id": string }; Returns: boolean
                           },
"provision_staff_user":
{ Args: { "p_clinic_slug": string,"p_email": string,"p_password": string,"p_role"?: Database["public"]['Enums']["clinic_role"] }; Returns: string
                           },
"rate_limit_hit":
{ Args: { "p_bucket": string,"p_identifier": string }; Returns: boolean
                           },
"storage_clinic_id":
{ Args: { "p_name": string }; Returns: string
                           },
"submit_appointment":
{ Args: { "p_client_key": string,"p_clinic_slug": string,"p_email": string,"p_message": string,"p_patient_name": string,"p_phone": string,"p_preferred_date": string,"p_preferred_time": string,"p_service_id": string }; Returns: string
                           }
          }
          Enums: {
            "appointment_status": "NEW"|"CONTACTED"|"CONFIRMED"|"COMPLETED"|"CANCELLED","clinic_role": "OWNER"|"ADMIN"|"STAFF"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "appointment_status": ["NEW", "CONTACTED", "CONFIRMED", "COMPLETED", "CANCELLED"],"clinic_role": ["OWNER", "ADMIN", "STAFF"]
          }
        }
} as const
