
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
            "business_settings": {
                  Row: {
                    "address": string,"default_low_stock": number,"id": number,"name": string,"phone": string,"receipt_footer": string,"receipt_prefix": string,"tagline": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"default_low_stock"?: number,"id"?: number,"name"?: string,"phone"?: string,"receipt_footer"?: string,"receipt_prefix"?: string,"tagline"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string,"default_low_stock"?: number,"id"?: number,"name"?: string,"phone"?: string,"receipt_footer"?: string,"receipt_prefix"?: string,"tagline"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_movements": {
                  Row: {
                    "amount": number,"client_ref": string,"comment": string | null,"created_at": string,"created_by": string | null,"created_by_name": string,"id": string,"shift_id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"client_ref": string,"comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"id"?: string,"shift_id": string,"type": string
                  }
                  Update: {
                    "amount"?: number,"client_ref"?: string,"comment"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"id"?: string,"shift_id"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_movements_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"payment_methods": {
                  Row: {
                    "active": boolean,"code": string,"label": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"label": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"label"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"archived": boolean,"category_id": string,"created_at": string,"id": string,"image_url": string | null,"low_stock_threshold": number,"name": string,"price": number,"stock": number,"tint": string,"topping": string | null,"track_stock": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"archived"?: boolean,"category_id": string,"created_at"?: string,"id"?: string,"image_url"?: string | null,"low_stock_threshold"?: number,"name": string,"price": number,"stock"?: number,"tint"?: string,"topping"?: string | null,"track_stock"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"archived"?: boolean,"category_id"?: string,"created_at"?: string,"id"?: string,"image_url"?: string | null,"low_stock_threshold"?: number,"name"?: string,"price"?: number,"stock"?: number,"tint"?: string,"topping"?: string | null,"track_stock"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"email": string,"full_name": string,"id": string,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"email"?: string,"full_name"?: string,"id": string,"role"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"role"?: string
                  }
                  Relationships: [
                    
                  ]
                },"refund_items": {
                  Row: {
                    "amount": number,"id": string,"name": string,"product_id": string | null,"quantity": number,"refund_id": string,"transaction_item_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"id"?: string,"name": string,"product_id"?: string | null,"quantity": number,"refund_id": string,"transaction_item_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"id"?: string,"name"?: string,"product_id"?: string | null,"quantity"?: number,"refund_id"?: string,"transaction_item_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "refund_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refund_items_refund_id_fkey"
      columns: ["refund_id"]
isOneToOne: false
      referencedRelation: "refunds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refund_items_transaction_item_id_fkey"
      columns: ["transaction_item_id"]
isOneToOne: false
      referencedRelation: "transaction_items"
      referencedColumns: ["id"]
    }
                  ]
                },"refunds": {
                  Row: {
                    "amount": number,"client_ref": string,"created_at": string,"created_by": string | null,"created_by_name": string,"id": string,"is_sample": boolean,"method": string,"reason": string | null,"receipt_no": string,"refund_no": string,"shift_id": string | null,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"client_ref": string,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"id"?: string,"is_sample"?: boolean,"method": string,"reason"?: string | null,"receipt_no": string,"refund_no": string,"shift_id"?: string | null,"transaction_id": string
                  }
                  Update: {
                    "amount"?: number,"client_ref"?: string,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"id"?: string,"is_sample"?: boolean,"method"?: string,"reason"?: string | null,"receipt_no"?: string,"refund_no"?: string,"shift_id"?: string | null,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"shifts": {
                  Row: {
                    "closed_at": string | null,"closed_by": string | null,"closed_by_name": string | null,"counted_cash": number | null,"id": string,"is_sample": boolean,"note": string | null,"opened_at": string,"opened_by": string | null,"opened_by_name": string,"opening_cash": number,"shift_no": number,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"closed_by_name"?: string | null,"counted_cash"?: number | null,"id"?: string,"is_sample"?: boolean,"note"?: string | null,"opened_at"?: string,"opened_by"?: string | null,"opened_by_name"?: string,"opening_cash": number,"shift_no": number,"status"?: string
                  }
                  Update: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"closed_by_name"?: string | null,"counted_cash"?: number | null,"id"?: string,"is_sample"?: boolean,"note"?: string | null,"opened_at"?: string,"opened_by"?: string | null,"opened_by_name"?: string,"opening_cash"?: number,"shift_no"?: number,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shifts_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "balance_after": number,"created_at": string,"created_by": string | null,"created_by_name": string,"id": string,"note": string | null,"product_id": string,"quantity": number,"transaction_id": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "balance_after": number,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"id"?: string,"note"?: string | null,"product_id": string,"quantity": number,"transaction_id"?: string | null,"type": string
                  }
                  Update: {
                    "balance_after"?: number,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"id"?: string,"note"?: string | null,"product_id"?: string,"quantity"?: number,"transaction_id"?: string | null,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transaction_items": {
                  Row: {
                    "id": string,"line_total": number,"name": string,"product_id": string | null,"quantity": number,"refunded_qty": number,"transaction_id": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"line_total": number,"name": string,"product_id"?: string | null,"quantity": number,"refunded_qty"?: number,"transaction_id": string,"unit_price": number
                  }
                  Update: {
                    "id"?: string,"line_total"?: number,"name"?: string,"product_id"?: string | null,"quantity"?: number,"refunded_qty"?: number,"transaction_id"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transaction_items_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "cash_received": number | null,"cashier_id": string | null,"cashier_name": string,"change_due": number | null,"client_ref": string,"created_at": string,"discount": number,"id": string,"is_sample": boolean,"payment_method": string,"qr_amount": number | null,"receipt_no": string,"recorded_at": string,"refunded_total": number,"shift_id": string | null,"status": string,"subtotal": number,"synced_late": boolean,"total": number,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cash_received"?: number | null,"cashier_id"?: string | null,"cashier_name"?: string,"change_due"?: number | null,"client_ref": string,"created_at"?: string,"discount"?: number,"id"?: string,"is_sample"?: boolean,"payment_method": string,"qr_amount"?: number | null,"receipt_no": string,"recorded_at"?: string,"refunded_total"?: number,"shift_id"?: string | null,"status"?: string,"subtotal": number,"synced_late"?: boolean,"total": number,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "cash_received"?: number | null,"cashier_id"?: string | null,"cashier_name"?: string,"change_due"?: number | null,"client_ref"?: string,"created_at"?: string,"discount"?: number,"id"?: string,"is_sample"?: boolean,"payment_method"?: string,"qr_amount"?: number | null,"receipt_no"?: string,"recorded_at"?: string,"refunded_total"?: number,"shift_id"?: string | null,"status"?: string,"subtotal"?: number,"synced_late"?: boolean,"total"?: number,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_cashier_id_fkey"
      columns: ["cashier_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_payment_method_fkey"
      columns: ["payment_method"]
isOneToOne: false
      referencedRelation: "payment_methods"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "transactions_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_cash_movement":
{ Args: { "p_amount": number,"p_client_ref": string,"p_comment"?: string,"p_is_sample"?: boolean,"p_type": string }; Returns: string
                           },
"adjust_stock":
{ Args: { "p_amount": number,"p_note"?: string,"p_product_id": string,"p_type": string }; Returns: number
                           },
"business_today_start":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"close_shift":
{ Args: { "p_counted_cash"?: number,"p_note"?: string,"p_shift_id": string }; Returns: Json
                           },
"complete_sale":
{ Args: { "p_cash_received"?: number,"p_client_ref": string,"p_created_at"?: string,"p_discount_type"?: string,"p_discount_value"?: number,"p_is_sample"?: boolean,"p_items": Json,"p_offline"?: boolean,"p_payment_method": string,"p_qr_amount"?: number }; Returns: string
                           },
"current_role_name":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"delete_sample_data":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"generate_sample_sales":
{ Args: { "p_days"?: number }; Returns: number
                           },
"is_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"open_shift":
{ Args: { "p_is_sample"?: boolean,"p_opening_cash": number }; Returns: string
                           },
"refund_sale":
{ Args: { "p_client_ref": string,"p_items": Json,"p_method": string,"p_reason"?: string,"p_transaction_id": string }; Returns: string
                           },
"shift_summary":
{ Args: { "p_shift_id": string }; Returns: Json
                           },
"void_sale":
{ Args: { "p_transaction_id": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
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
            
          }
        }
} as const
