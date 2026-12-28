
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"at": string,"id": number,"member_id": string | null,"new_data": Json | null,"old_data": Json | null,"reason": string | null,"row_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"at"?: string,"id"?: never,"member_id"?: string | null,"new_data"?: Json | null,"old_data"?: Json | null,"reason"?: string | null,"row_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"at"?: string,"id"?: never,"member_id"?: string | null,"new_data"?: Json | null,"old_data"?: Json | null,"reason"?: string | null,"row_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_partner_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"bouquet_products": {
                  Row: {
                    "category": string,"created_at": string,"description": string | null,"id": string,"image_path": string | null,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"image_path"?: string | null,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"image_path"?: string | null,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bouquet_recipe_items": {
                  Row: {
                    "id": string,"item_id": string,"quantity": number,"recipe_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"item_id": string,"quantity": number,"recipe_id": string
                  }
                  Update: {
                    "id"?: string,"item_id"?: string,"quantity"?: number,"recipe_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bouquet_recipe_items_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bouquet_recipe_items_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bouquet_recipe_items_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "bouquet_recipes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bouquet_recipe_items_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "size_overview"
      referencedColumns: ["recipe_id"]
    }
                  ]
                },"bouquet_recipes": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"is_current": boolean,"size_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"is_current"?: boolean,"size_id": string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"is_current"?: boolean,"size_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bouquet_recipes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bouquet_recipes_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "bouquet_sizes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bouquet_recipes_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "size_overview"
      referencedColumns: ["id"]
    }
                  ]
                },"bouquet_sizes": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"product_id": string,"selling_price": number,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"product_id": string,"selling_price": number,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"product_id"?: string,"selling_price"?: number,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bouquet_sizes_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "bouquet_products"
      referencedColumns: ["id"]
    }
                  ]
                },"business_settings": {
                  Row: {
                    "address": string | null,"business_name": string,"closes_at": string,"commencement_date": string,"created_at": string,"currency": string,"gstin": string | null,"id": boolean,"min_margin_pct": number,"opens_at": string,"phone": string | null,"skipped_setup_steps": (string)[],"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_name"?: string,"closes_at"?: string,"commencement_date": string,"created_at"?: string,"currency"?: string,"gstin"?: string | null,"id"?: boolean,"min_margin_pct"?: number,"opens_at"?: string,"phone"?: string | null,"skipped_setup_steps"?: (string)[],"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"business_name"?: string,"closes_at"?: string,"commencement_date"?: string,"created_at"?: string,"currency"?: string,"gstin"?: string | null,"id"?: boolean,"min_margin_pct"?: number,"opens_at"?: string,"phone"?: string | null,"skipped_setup_steps"?: (string)[],"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_accounts": {
                  Row: {
                    "at_counter": boolean,"balance": number,"created_at": string,"id": string,"is_active": boolean,"kind": string,"name": string,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at_counter"?: boolean,"balance"?: number,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": string,"name": string,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "at_counter"?: boolean,"balance"?: number,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: string,"name"?: string,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_transfers": {
                  Row: {
                    "amount": number,"entered_at": string,"entered_by": string,"from_account_id": string,"id": string,"notes": string | null,"to_account_id": string,"transfer_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"entered_at"?: string,"entered_by": string,"from_account_id": string,"id"?: string,"notes"?: string | null,"to_account_id": string,"transfer_date": string
                  }
                  Update: {
                    "amount"?: number,"entered_at"?: string,"entered_by"?: string,"from_account_id"?: string,"id"?: string,"notes"?: string | null,"to_account_id"?: string,"transfer_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_transfers_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_transfers_from_account_id_fkey"
      columns: ["from_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_transfers_to_account_id_fkey"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"birthday": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"birthday"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"birthday"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_closings": {
                  Row: {
                    "business_date": string,"closed_at": string,"closed_by": string,"counted_cash": number,"difference": number | null,"expected_cash": number,"explanation": string | null,"id": string,"reopen_reason": string | null,"reopened_at": string | null,"reopened_by": string | null,"status": string,"summary": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "business_date": string,"closed_at"?: string,"closed_by": string,"counted_cash": number,"difference"?: never,"expected_cash": number,"explanation"?: string | null,"id"?: string,"reopen_reason"?: string | null,"reopened_at"?: string | null,"reopened_by"?: string | null,"status"?: string,"summary": NonNullable<Json>
                  }
                  Update: {
                    "business_date"?: string,"closed_at"?: string,"closed_by"?: string,"counted_cash"?: number,"difference"?: never,"expected_cash"?: number,"explanation"?: string | null,"id"?: string,"reopen_reason"?: string | null,"reopened_at"?: string | null,"reopened_by"?: string | null,"status"?: string,"summary"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_closings_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_closings_reopened_by_fkey"
      columns: ["reopened_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"employee_advances": {
                  Row: {
                    "amount": number,"cash_account_id": string | null,"employee_id": string,"entered_at": string,"entered_by": string,"given_on": string,"id": string,"notes": string | null,"partner_id": string | null,"reversal_reason": string | null,"reversed_on": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cash_account_id"?: string | null,"employee_id": string,"entered_at"?: string,"entered_by": string,"given_on": string,"id"?: string,"notes"?: string | null,"partner_id"?: string | null,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Update: {
                    "amount"?: number,"cash_account_id"?: string | null,"employee_id"?: string,"entered_at"?: string,"entered_by"?: string,"given_on"?: string,"id"?: string,"notes"?: string | null,"partner_id"?: string | null,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "employee_advances_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_advances_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_advances_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_advances_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_advances_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    }
                  ]
                },"employee_attendance": {
                  Row: {
                    "attended_on": string,"employee_id": string,"entered_at": string,"entered_by": string,"hours": number | null,"id": string,"notes": string | null,"shifts": number | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attended_on": string,"employee_id": string,"entered_at"?: string,"entered_by": string,"hours"?: number | null,"id"?: string,"notes"?: string | null,"shifts"?: number | null,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "attended_on"?: string,"employee_id"?: string,"entered_at"?: string,"entered_by"?: string,"hours"?: number | null,"id"?: string,"notes"?: string | null,"shifts"?: number | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "employee_attendance_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_attendance_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"employees": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"is_active": boolean,"joined_on": string,"left_on": string | null,"notes": string | null,"phone": string | null,"role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id"?: string,"is_active"?: boolean,"joined_on": string,"left_on"?: string | null,"notes"?: string | null,"phone"?: string | null,"role": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"joined_on"?: string,"left_on"?: string | null,"notes"?: string | null,"phone"?: string | null,"role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"expense_categories": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"is_payroll": boolean,"name": string,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"is_payroll"?: boolean,"name": string,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"is_payroll"?: boolean,"name"?: string,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"cancel_reason": string | null,"cancelled_on": string | null,"cash_account_id": string | null,"category_id": string,"description": string,"entered_at": string,"entered_by": string,"expense_date": string,"expense_no": string,"id": string,"paid_on": string | null,"partner_id": string | null,"payment_status": string,"receipt_path": string | null,"recurring_id": string | null,"recurring_month": string | null,"status": string,"trip_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cancel_reason"?: string | null,"cancelled_on"?: string | null,"cash_account_id"?: string | null,"category_id": string,"description": string,"entered_at"?: string,"entered_by": string,"expense_date": string,"expense_no"?: string,"id"?: string,"paid_on"?: string | null,"partner_id"?: string | null,"payment_status": string,"receipt_path"?: string | null,"recurring_id"?: string | null,"recurring_month"?: string | null,"status"?: string,"trip_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"cancel_reason"?: string | null,"cancelled_on"?: string | null,"cash_account_id"?: string | null,"category_id"?: string,"description"?: string,"entered_at"?: string,"entered_by"?: string,"expense_date"?: string,"expense_no"?: string,"id"?: string,"paid_on"?: string | null,"partner_id"?: string | null,"payment_status"?: string,"receipt_path"?: string | null,"recurring_id"?: string | null,"recurring_month"?: string | null,"status"?: string,"trip_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_recurring_id_fkey"
      columns: ["recurring_id"]
isOneToOne: false
      referencedRelation: "recurring_due"
      referencedColumns: ["recurring_id"]
    },{
      foreignKeyName: "expenses_recurring_id_fkey"
      columns: ["recurring_id"]
isOneToOne: false
      referencedRelation: "recurring_expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "market_trips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_overview"
      referencedColumns: ["id"]
    }
                  ]
                },"freshness_checks": {
                  Row: {
                    "batch_id": string,"checked_on": string,"entered_at": string,"entered_by": string,"id": string,"new_expiry": string,"notes": string | null,"previous_expiry": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"checked_on": string,"entered_at"?: string,"entered_by": string,"id"?: string,"new_expiry": string,"notes"?: string | null,"previous_expiry"?: string | null
                  }
                  Update: {
                    "batch_id"?: string,"checked_on"?: string,"entered_at"?: string,"entered_by"?: string,"id"?: string,"new_expiry"?: string,"notes"?: string | null,"previous_expiry"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "freshness_checks_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batch_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "freshness_checks_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "inventory_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "freshness_checks_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_batches": {
                  Row: {
                    "batch_no": string,"created_at": string,"expiry_date": string | null,"freshness_days": number | null,"id": string,"item_id": string,"purchase_item_id": string | null,"quantity_received": number,"quantity_remaining": number,"quantity_wasted": number,"received_on": string,"storage_notes": string | null,"supplier_id": string | null,"unit_cost": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_no"?: string,"created_at"?: string,"expiry_date"?: string | null,"freshness_days"?: number | null,"id"?: string,"item_id": string,"purchase_item_id"?: string | null,"quantity_received": number,"quantity_remaining"?: number,"quantity_wasted"?: number,"received_on": string,"storage_notes"?: string | null,"supplier_id"?: string | null,"unit_cost": number,"updated_at"?: string
                  }
                  Update: {
                    "batch_no"?: string,"created_at"?: string,"expiry_date"?: string | null,"freshness_days"?: number | null,"id"?: string,"item_id"?: string,"purchase_item_id"?: string | null,"quantity_received"?: number,"quantity_remaining"?: number,"quantity_wasted"?: number,"received_on"?: string,"storage_notes"?: string | null,"supplier_id"?: string | null,"unit_cost"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_batches_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_purchase_item_id_fkey"
      columns: ["purchase_item_id"]
isOneToOne: false
      referencedRelation: "purchase_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "supplier_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_categories": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"name": string,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"name": string,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"name"?: string,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inventory_item_units": {
                  Row: {
                    "created_at": string,"factor": number,"id": string,"item_id": string,"unit_name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"factor": number,"id"?: string,"item_id": string,"unit_name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"factor"?: number,"id"?: string,"item_id"?: string,"unit_name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_item_units_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_item_units_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_items": {
                  Row: {
                    "avg_cost": number | null,"category_id": string,"created_at": string,"id": string,"is_active": boolean,"look": string | null,"low_stock_threshold": number,"name": string,"on_hand": number,"preferred_supplier_id": string | null,"sell_price": number | null,"shelf_life_days": number | null,"stock_unit": string,"stock_value": number,"storage_notes": string | null,"tint": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_cost"?: number | null,"category_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"look"?: string | null,"low_stock_threshold"?: number,"name": string,"on_hand"?: number,"preferred_supplier_id"?: string | null,"sell_price"?: number | null,"shelf_life_days"?: number | null,"stock_unit": string,"stock_value"?: number,"storage_notes"?: string | null,"tint"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avg_cost"?: number | null,"category_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"look"?: string | null,"low_stock_threshold"?: number,"name"?: string,"on_hand"?: number,"preferred_supplier_id"?: string | null,"sell_price"?: number | null,"shelf_life_days"?: number | null,"stock_unit"?: string,"stock_value"?: number,"storage_notes"?: string | null,"tint"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "inventory_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_items_preferred_supplier_id_fkey"
      columns: ["preferred_supplier_id"]
isOneToOne: false
      referencedRelation: "supplier_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_items_preferred_supplier_id_fkey"
      columns: ["preferred_supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_movements": {
                  Row: {
                    "batch_id": string,"batch_unit_cost": number,"entered_at": string,"entered_by": string,"id": number,"is_reversal": boolean,"item_id": string,"kind": string,"quantity": number,"sale_item_id": string | null,"source_id": string,"source_table": string,"txn_date": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"batch_unit_cost": number,"entered_at"?: string,"entered_by": string,"id"?: never,"is_reversal"?: boolean,"item_id": string,"kind": string,"quantity": number,"sale_item_id"?: string | null,"source_id": string,"source_table": string,"txn_date": string,"value": number
                  }
                  Update: {
                    "batch_id"?: string,"batch_unit_cost"?: number,"entered_at"?: string,"entered_by"?: string,"id"?: never,"is_reversal"?: boolean,"item_id"?: string,"kind"?: string,"quantity"?: number,"sale_item_id"?: string | null,"source_id"?: string,"source_table"?: string,"txn_date"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batch_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "inventory_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_sale_item_id_fkey"
      columns: ["sale_item_id"]
isOneToOne: false
      referencedRelation: "sale_items"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_entries": {
                  Row: {
                    "description": string,"entered_at": string,"entered_by": string,"entry_no": number,"id": string,"is_reversal": boolean,"kind": string,"source_id": string,"source_table": string,"txn_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"entered_at"?: string,"entered_by": string,"entry_no"?: never,"id"?: string,"is_reversal"?: boolean,"kind": string,"source_id": string,"source_table": string,"txn_date": string
                  }
                  Update: {
                    "description"?: string,"entered_at"?: string,"entered_by"?: string,"entry_no"?: never,"id"?: string,"is_reversal"?: boolean,"kind"?: string,"source_id"?: string,"source_table"?: string,"txn_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_entries_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_lines": {
                  Row: {
                    "account_code": string,"cash_account_id": string | null,"credit": number,"debit": number,"employee_id": string | null,"entry_id": string,"expense_category_id": string | null,"id": number,"partner_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_code": string,"cash_account_id"?: string | null,"credit"?: number,"debit"?: number,"employee_id"?: string | null,"entry_id": string,"expense_category_id"?: string | null,"id"?: never,"partner_id"?: string | null
                  }
                  Update: {
                    "account_code"?: string,"cash_account_id"?: string | null,"credit"?: number,"debit"?: number,"employee_id"?: string | null,"entry_id"?: string,"expense_category_id"?: string | null,"id"?: never,"partner_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "journal_lines_account_code_fkey"
      columns: ["account_code"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "journal_lines_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_entry_id_fkey"
      columns: ["entry_id"]
isOneToOne: false
      referencedRelation: "journal_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_expense_category_id_fkey"
      columns: ["expense_category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    }
                  ]
                },"ledger_accounts": {
                  Row: {
                    "code": string,"created_at": string,"kind": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"kind": string,"name": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"kind"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"market_trips": {
                  Row: {
                    "cancel_reason": string | null,"distance_km": number | null,"entered_at": string,"entered_by": string,"id": string,"member_id": string,"notes": string | null,"place": string,"status": string,"trip_date": string,"trip_no": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"distance_km"?: number | null,"entered_at"?: string,"entered_by": string,"id"?: string,"member_id": string,"notes"?: string | null,"place": string,"status"?: string,"trip_date": string,"trip_no"?: string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"distance_km"?: number | null,"entered_at"?: string,"entered_by"?: string,"id"?: string,"member_id"?: string,"notes"?: string | null,"place"?: string,"status"?: string,"trip_date"?: string,"trip_no"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "market_trips_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "market_trips_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"is_active": boolean,"partner_id": string | null,"role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id"?: string,"is_active"?: boolean,"partner_id"?: string | null,"role": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"partner_id"?: string | null,"role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: true
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "members_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: true
      referencedRelation: "partners"
      referencedColumns: ["id"]
    }
                  ]
                },"partner_transactions": {
                  Row: {
                    "allocation_id": string | null,"amount": number,"cash_account_id": string | null,"entered_at": string,"entered_by": string,"id": string,"kind": string,"notes": string | null,"partner_id": string,"reversal_reason": string | null,"reversed_on": string | null,"status": string,"txn_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allocation_id"?: string | null,"amount": number,"cash_account_id"?: string | null,"entered_at"?: string,"entered_by": string,"id"?: string,"kind": string,"notes"?: string | null,"partner_id": string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string,"txn_date": string
                  }
                  Update: {
                    "allocation_id"?: string | null,"amount"?: number,"cash_account_id"?: string | null,"entered_at"?: string,"entered_by"?: string,"id"?: string,"kind"?: string,"notes"?: string | null,"partner_id"?: string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string,"txn_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "partner_transactions_allocation_id_fkey"
      columns: ["allocation_id"]
isOneToOne: false
      referencedRelation: "profit_allocations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    }
                  ]
                },"partners": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"legal_name": string | null,"ownership_pct": number,"phone": string | null,"slot": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id"?: string,"legal_name"?: string | null,"ownership_pct": number,"phone"?: string | null,"slot": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"legal_name"?: string | null,"ownership_pct"?: number,"phone"?: string | null,"slot"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payroll_periods": {
                  Row: {
                    "created_at": string,"id": string,"month": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"month": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"month"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payroll_records": {
                  Row: {
                    "adjustment": number,"advance_recovered": number,"amount_paid": number,"base_amount": number,"bonus": number,"breakdown": NonNullable<Json>,"deduction": number,"employee_id": string,"entered_at": string,"entered_by": string,"gross": number | null,"id": string,"net_payable": number | null,"notes": string | null,"period_id": string,"posted_on": string,"reversal_reason": string | null,"reversed_on": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adjustment"?: number,"advance_recovered"?: number,"amount_paid"?: number,"base_amount": number,"bonus"?: number,"breakdown": NonNullable<Json>,"deduction"?: number,"employee_id": string,"entered_at"?: string,"entered_by": string,"gross"?: never,"id"?: string,"net_payable"?: never,"notes"?: string | null,"period_id": string,"posted_on": string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Update: {
                    "adjustment"?: number,"advance_recovered"?: number,"amount_paid"?: number,"base_amount"?: number,"bonus"?: number,"breakdown"?: NonNullable<Json>,"deduction"?: number,"employee_id"?: string,"entered_at"?: string,"entered_by"?: string,"gross"?: never,"id"?: string,"net_payable"?: never,"notes"?: string | null,"period_id"?: string,"posted_on"?: string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_records_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_records_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_records_period_id_fkey"
      columns: ["period_id"]
isOneToOne: false
      referencedRelation: "payroll_periods"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"member_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"member_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"member_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_member_id_fkey"
      columns: ["member_id"]
isOneToOne: true
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"profit_allocations": {
                  Row: {
                    "allocated_on": string,"entered_at": string,"entered_by": string,"id": string,"net_profit": number,"period_end": string,"period_start": string,"reversal_reason": string | null,"reversed_on": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allocated_on": string,"entered_at"?: string,"entered_by": string,"id"?: string,"net_profit": number,"period_end": string,"period_start": string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Update: {
                    "allocated_on"?: string,"entered_at"?: string,"entered_by"?: string,"id"?: string,"net_profit"?: number,"period_end"?: string,"period_start"?: string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profit_allocations_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_items": {
                  Row: {
                    "base_quantity": number,"id": string,"item_id": string,"line_total": number,"purchase_id": string,"quantity": number,"sort": number,"unit_factor": number,"unit_name": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "base_quantity": number,"id"?: string,"item_id": string,"line_total": number,"purchase_id": string,"quantity": number,"sort"?: number,"unit_factor": number,"unit_name": string,"unit_price": number
                  }
                  Update: {
                    "base_quantity"?: number,"id"?: string,"item_id"?: string,"line_total"?: number,"purchase_id"?: string,"quantity"?: number,"sort"?: number,"unit_factor"?: number,"unit_name"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_items_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_items_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_items_purchase_id_fkey"
      columns: ["purchase_id"]
isOneToOne: false
      referencedRelation: "purchases"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_payments": {
                  Row: {
                    "amount": number,"cash_account_id": string | null,"entered_at": string,"entered_by": string,"id": string,"is_reversed": boolean,"paid_on": string,"partner_id": string | null,"purchase_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cash_account_id"?: string | null,"entered_at"?: string,"entered_by": string,"id"?: string,"is_reversed"?: boolean,"paid_on": string,"partner_id"?: string | null,"purchase_id": string
                  }
                  Update: {
                    "amount"?: number,"cash_account_id"?: string | null,"entered_at"?: string,"entered_by"?: string,"id"?: string,"is_reversed"?: boolean,"paid_on"?: string,"partner_id"?: string | null,"purchase_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_payments_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_payments_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_payments_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_payments_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_payments_purchase_id_fkey"
      columns: ["purchase_id"]
isOneToOne: false
      referencedRelation: "purchases"
      referencedColumns: ["id"]
    }
                  ]
                },"purchases": {
                  Row: {
                    "amount_paid": number,"bill_no": string | null,"cancel_reason": string | null,"cancelled_on": string | null,"entered_at": string,"entered_by": string,"id": string,"notes": string | null,"payment_status": string | null,"purchase_date": string,"purchase_no": string,"replaces_id": string | null,"status": string,"supplier_id": string | null,"total": number,"trip_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid"?: number,"bill_no"?: string | null,"cancel_reason"?: string | null,"cancelled_on"?: string | null,"entered_at"?: string,"entered_by": string,"id"?: string,"notes"?: string | null,"payment_status"?: never,"purchase_date": string,"purchase_no"?: string,"replaces_id"?: string | null,"status"?: string,"supplier_id"?: string | null,"total": number,"trip_id"?: string | null
                  }
                  Update: {
                    "amount_paid"?: number,"bill_no"?: string | null,"cancel_reason"?: string | null,"cancelled_on"?: string | null,"entered_at"?: string,"entered_by"?: string,"id"?: string,"notes"?: string | null,"payment_status"?: never,"purchase_date"?: string,"purchase_no"?: string,"replaces_id"?: string | null,"status"?: string,"supplier_id"?: string | null,"total"?: number,"trip_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchases_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchases_replaces_id_fkey"
      columns: ["replaces_id"]
isOneToOne: false
      referencedRelation: "purchases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchases_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "supplier_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchases_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchases_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "market_trips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchases_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "trip_overview"
      referencedColumns: ["id"]
    }
                  ]
                },"recurring_expenses": {
                  Row: {
                    "amount": number,"category_id": string,"created_at": string,"description": string,"due_day": number,"ends_on": string | null,"id": string,"is_active": boolean,"starts_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category_id": string,"created_at"?: string,"description": string,"due_day"?: number,"ends_on"?: string | null,"id"?: string,"is_active"?: boolean,"starts_on": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"category_id"?: string,"created_at"?: string,"description"?: string,"due_day"?: number,"ends_on"?: string | null,"id"?: string,"is_active"?: boolean,"starts_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_expenses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"salary_payments": {
                  Row: {
                    "amount": number,"cash_account_id": string | null,"employee_id": string,"entered_at": string,"entered_by": string,"id": string,"paid_on": string,"partner_id": string | null,"payroll_record_id": string,"reversal_reason": string | null,"reversed_on": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cash_account_id"?: string | null,"employee_id": string,"entered_at"?: string,"entered_by": string,"id"?: string,"paid_on": string,"partner_id"?: string | null,"payroll_record_id": string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Update: {
                    "amount"?: number,"cash_account_id"?: string | null,"employee_id"?: string,"entered_at"?: string,"entered_by"?: string,"id"?: string,"paid_on"?: string,"partner_id"?: string | null,"payroll_record_id"?: string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "salary_payments_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_payments_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_payments_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_payments_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_payments_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_payments_payroll_record_id_fkey"
      columns: ["payroll_record_id"]
isOneToOne: false
      referencedRelation: "payroll_records"
      referencedColumns: ["id"]
    }
                  ]
                },"salary_structures": {
                  Row: {
                    "basis": string,"created_at": string,"created_by": string,"effective_from": string,"employee_id": string,"id": string,"notes": string | null,"rate": number
                  }
                  ComputedFields: never
                  Insert: {
                    "basis": string,"created_at"?: string,"created_by": string,"effective_from": string,"employee_id": string,"id"?: string,"notes"?: string | null,"rate": number
                  }
                  Update: {
                    "basis"?: string,"created_at"?: string,"created_by"?: string,"effective_from"?: string,"employee_id"?: string,"id"?: string,"notes"?: string | null,"rate"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "salary_structures_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "salary_structures_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_item_materials": {
                  Row: {
                    "cost": number,"id": string,"item_id": string,"item_name": string,"quantity": number,"sale_item_id": string,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost"?: number,"id"?: string,"item_id": string,"item_name": string,"quantity": number,"sale_item_id": string,"unit": string
                  }
                  Update: {
                    "cost"?: number,"id"?: string,"item_id"?: string,"item_name"?: string,"quantity"?: number,"sale_item_id"?: string,"unit"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_item_materials_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_item_materials_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_item_materials_sale_item_id_fkey"
      columns: ["sale_item_id"]
isOneToOne: false
      referencedRelation: "sale_items"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_items": {
                  Row: {
                    "cost": number,"id": string,"kind": string,"line_total": number,"list_price": number | null,"net_total": number,"product_name": string,"quantity": number,"recipe_id": string | null,"sale_id": string,"size_id": string | null,"size_name": string | null,"sort": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cost"?: number,"id"?: string,"kind": string,"line_total": number,"list_price"?: number | null,"net_total": number,"product_name": string,"quantity": number,"recipe_id"?: string | null,"sale_id": string,"size_id"?: string | null,"size_name"?: string | null,"sort"?: number,"unit_price": number
                  }
                  Update: {
                    "cost"?: number,"id"?: string,"kind"?: string,"line_total"?: number,"list_price"?: number | null,"net_total"?: number,"product_name"?: string,"quantity"?: number,"recipe_id"?: string | null,"sale_id"?: string,"size_id"?: string | null,"size_name"?: string | null,"sort"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_items_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "bouquet_recipes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "size_overview"
      referencedColumns: ["recipe_id"]
    },{
      foreignKeyName: "sale_items_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "bouquet_sizes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "size_overview"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_payments": {
                  Row: {
                    "amount": number,"cash_account_id": string,"entered_at": string,"entered_by": string,"id": string,"is_reversed": boolean,"paid_on": string,"sale_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cash_account_id": string,"entered_at"?: string,"entered_by": string,"id"?: string,"is_reversed"?: boolean,"paid_on": string,"sale_id": string
                  }
                  Update: {
                    "amount"?: number,"cash_account_id"?: string,"entered_at"?: string,"entered_by"?: string,"id"?: string,"is_reversed"?: boolean,"paid_on"?: string,"sale_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_payments_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_payments_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_payments_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    }
                  ]
                },"sales": {
                  Row: {
                    "amount_paid": number,"cancel_reason": string | null,"cancelled_on": string | null,"cost": number,"customer_id": string | null,"discount": number,"entered_at": string,"entered_by": string,"id": string,"needs_flowers": boolean,"notes": string | null,"owed_by": string | null,"payment_status": string | null,"replaces_id": string | null,"sale_date": string,"sale_no": string,"served_by": string | null,"sold_at": string | null,"status": string,"stock_returned": boolean | null,"subtotal": number,"total": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid"?: number,"cancel_reason"?: string | null,"cancelled_on"?: string | null,"cost"?: number,"customer_id"?: string | null,"discount"?: number,"entered_at"?: string,"entered_by": string,"id"?: string,"needs_flowers"?: boolean,"notes"?: string | null,"owed_by"?: string | null,"payment_status"?: never,"replaces_id"?: string | null,"sale_date": string,"sale_no"?: string,"served_by"?: string | null,"sold_at"?: string | null,"status"?: string,"stock_returned"?: boolean | null,"subtotal": number,"total": number,"updated_at"?: string
                  }
                  Update: {
                    "amount_paid"?: number,"cancel_reason"?: string | null,"cancelled_on"?: string | null,"cost"?: number,"customer_id"?: string | null,"discount"?: number,"entered_at"?: string,"entered_by"?: string,"id"?: string,"needs_flowers"?: boolean,"notes"?: string | null,"owed_by"?: string | null,"payment_status"?: never,"replaces_id"?: string | null,"sale_date"?: string,"sale_no"?: string,"served_by"?: string | null,"sold_at"?: string | null,"status"?: string,"stock_returned"?: boolean | null,"subtotal"?: number,"total"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customer_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_replaces_id_fkey"
      columns: ["replaces_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_served_by_fkey"
      columns: ["served_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"shift_breaks": {
                  Row: {
                    "ended_at": string | null,"entered_by": string,"id": string,"kind": string,"shift_id": string,"started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ended_at"?: string | null,"entered_by": string,"id"?: string,"kind": string,"shift_id": string,"started_at"?: string
                  }
                  Update: {
                    "ended_at"?: string | null,"entered_by"?: string,"id"?: string,"kind"?: string,"shift_id"?: string,"started_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shift_breaks_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_breaks_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    }
                  ]
                },"shifts": {
                  Row: {
                    "ended_at": string | null,"entered_by": string,"id": string,"member_id": string,"started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ended_at"?: string | null,"entered_by": string,"id"?: string,"member_id": string,"started_at"?: string
                  }
                  Update: {
                    "ended_at"?: string | null,"entered_by"?: string,"id"?: string,"member_id"?: string,"started_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shifts_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"shop_days": {
                  Row: {
                    "closes_at": string | null,"day": string,"is_closed": boolean,"keeper_id": string | null,"opens_at": string | null,"reason": string | null,"second_id": string | null,"swap_at": string | null,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closes_at"?: string | null,"day": string,"is_closed"?: boolean,"keeper_id"?: string | null,"opens_at"?: string | null,"reason"?: string | null,"second_id"?: string | null,"swap_at"?: string | null,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "closes_at"?: string | null,"day"?: string,"is_closed"?: boolean,"keeper_id"?: string | null,"opens_at"?: string | null,"reason"?: string | null,"second_id"?: string | null,"swap_at"?: string | null,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shop_days_keeper_id_fkey"
      columns: ["keeper_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shop_days_second_id_fkey"
      columns: ["second_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shop_days_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_counts": {
                  Row: {
                    "book_quantity": number,"counted_on": string,"counted_quantity": number,"entered_at": string,"entered_by": string,"id": string,"item_id": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_quantity": number,"counted_on": string,"counted_quantity": number,"entered_at"?: string,"entered_by": string,"id"?: string,"item_id": string,"reason": string
                  }
                  Update: {
                    "book_quantity"?: number,"counted_on"?: string,"counted_quantity"?: number,"entered_at"?: string,"entered_by"?: string,"id"?: string,"item_id"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_counts_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_counts_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_counts_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "address": string | null,"created_at": string,"id": string,"is_active": boolean,"name": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"wastage_records": {
                  Row: {
                    "batch_id": string,"employee_id": string | null,"entered_at": string,"entered_by": string,"id": string,"item_id": string,"notes": string | null,"quantity": number,"reason": string,"reversal_reason": string | null,"reversed_on": string | null,"status": string,"value": number,"wasted_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"employee_id"?: string | null,"entered_at"?: string,"entered_by": string,"id"?: string,"item_id": string,"notes"?: string | null,"quantity": number,"reason": string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string,"value": number,"wasted_on": string
                  }
                  Update: {
                    "batch_id"?: string,"employee_id"?: string | null,"entered_at"?: string,"entered_by"?: string,"id"?: string,"item_id"?: string,"notes"?: string | null,"quantity"?: number,"reason"?: string,"reversal_reason"?: string | null,"reversed_on"?: string | null,"status"?: string,"value"?: number,"wasted_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wastage_records_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "batch_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wastage_records_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "inventory_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wastage_records_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wastage_records_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wastage_records_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wastage_records_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "batch_overview": {
                  Row: {
                    "batch_no": string,"created_at": string,"days_left": number | null,"expiry_date": string | null,"freshness": string | null,"freshness_days": number | null,"id": string,"item_id": string,"item_kind": string,"item_name": string,"last_checked_on": string | null,"purchase_item_id": string | null,"quantity_received": number,"quantity_remaining": number,"quantity_wasted": number,"received_on": string,"stock_unit": string,"storage_notes": string | null,"supplier_id": string | null,"supplier_name": string | null,"unit_cost": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "inventory_batches_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "inventory_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "item_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_purchase_item_id_fkey"
      columns: ["purchase_item_id"]
isOneToOne: false
      referencedRelation: "purchase_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "supplier_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_batches_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_movements": {
                  Row: {
                    "amount": number | null,"cash_account_id": string | null,"description": string,"entered_at": string,"entered_by": string,"id": number,"is_reversal": boolean,"kind": string,"source_id": string,"source_table": string,"txn_date": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "journal_entries_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "journal_lines_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_overview": {
                  Row: {
                    "address": string | null,"average_order": number | null,"birthday": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"last_purchase": string | null,"notes": string | null,"orders": number,"owed": number,"phone": string | null,"total_spent": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"item_overview": {
                  Row: {
                    "avg_cost": number | null,"category_id": string,"category_kind": string,"category_name": string,"category_sort": number,"created_at": string,"expired_quantity": number,"id": string,"is_active": boolean,"is_low": boolean | null,"last_purchase_date": string | null,"look": string | null,"low_stock_threshold": number,"name": string,"next_expiry": string | null,"on_hand": number,"preferred_supplier_id": string | null,"sell_price": number | null,"shelf_life_days": number | null,"stock_unit": string,"stock_value": number,"storage_notes": string | null,"supplier_name": string | null,"tint": string | null,"updated_at": string,"usable": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "inventory_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "inventory_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_items_preferred_supplier_id_fkey"
      columns: ["preferred_supplier_id"]
isOneToOne: false
      referencedRelation: "supplier_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_items_preferred_supplier_id_fkey"
      columns: ["preferred_supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"partner_contributions": {
                  Row: {
                    "amount": number,"cash_account_id": string | null,"entered_at": string,"entered_by": string,"id": string,"kind": string,"notes": string | null,"partner_id": string,"txn_date": string
                  }
                  ComputedFields: never
                  Insert: {
                           "amount"?: number | null,"cash_account_id"?: string | null,"entered_at"?: string | null,"entered_by"?: string | null,"id"?: string | null,"kind"?: string | null,"notes"?: string | null,"partner_id"?: string | null,"txn_date"?: string | null
                         }
                        Update: {
                           "amount"?: number | null,"cash_account_id"?: string | null,"entered_at"?: string | null,"entered_by"?: string | null,"id"?: string | null,"kind"?: string | null,"notes"?: string | null,"partner_id"?: string | null,"txn_date"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "partner_transactions_cash_account_id_fkey"
      columns: ["cash_account_id"]
isOneToOne: false
      referencedRelation: "cash_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partner_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "partner_transactions_partner_id_fkey"
      columns: ["partner_id"]
isOneToOne: false
      referencedRelation: "partners"
      referencedColumns: ["id"]
    }
                  ]
                },"partner_overview": {
                  Row: {
                    "capital_balance": number,"contributed": number,"full_name": string,"id": string,"ownership_pct": number,"paid_personally": number,"profit_allocated": number,"profit_distributed": number,"reimbursed": number,"reimbursement_due": number,"slot": number,"withdrawn": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"recurring_due": {
                  Row: {
                    "amount": number,"category_id": string,"description": string,"due_on": string | null,"month": string | null,"recurring_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "recurring_expenses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_facts": {
                  Row: {
                    "fact_date": string | null,"sale_id": string | null,"sign": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"size_overview": {
                  Row: {
                    "can_make": number | null,"category": string,"created_at": string,"id": string,"image_path": string | null,"is_active": boolean,"material_cost": number | null,"missing_cost": boolean,"name": string,"product_active": boolean,"product_id": string,"product_name": string,"recipe": NonNullable<Json>,"recipe_id": string | null,"recipe_version": number | null,"selling_price": number,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "bouquet_sizes_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "bouquet_products"
      referencedColumns: ["id"]
    }
                  ]
                },"supplier_overview": {
                  Row: {
                    "address": string | null,"created_at": string,"id": string,"is_active": boolean,"last_purchase": string | null,"name": string,"notes": string | null,"owed": number,"phone": string | null,"purchases": number,"total_purchased": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"trip_overview": {
                  Row: {
                    "cancel_reason": string | null,"distance_km": number | null,"entered_at": string,"entered_by": string,"goods": number,"id": string,"member_id": string,"notes": string | null,"place": string,"status": string,"travel": number,"trip_date": string,"trip_no": string,"went": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "market_trips_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "market_trips_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "add_sale_flowers":
{ Args: { "p": Json }; Returns: string
                           },
"allocate_profit":
{ Args: { "p": Json }; Returns: string
                           },
"cancel_expense":
{ Args: { "p": Json }; Returns: string
                           },
"cancel_purchase":
{ Args: { "p": Json }; Returns: string
                           },
"cancel_sale":
{ Args: { "p": Json }; Returns: string
                           },
"cancel_trip":
{ Args: { "p": Json }; Returns: string
                           },
"change_commencement_date":
{ Args: { "p": Json }; Returns: string
                           },
"close_day":
{ Args: { "p": Json }; Returns: string
                           },
"close_earlier":
{ Args: { "p": Json }; Returns: string
                           },
"collect_payment":
{ Args: { "p": Json }; Returns: string
                           },
"confirm_payroll":
{ Args: { "p": Json }; Returns: string
                           },
"counter":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"create_expense":
{ Args: { "p": Json }; Returns: string
                           },
"create_purchase":
{ Args: { "p": Json }; Returns: string
                           },
"create_sale":
{ Args: { "p": Json }; Returns: string
                           },
"dashboard":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"day_summary":
{ Args: { "p_date": string }; Returns: Json
                           },
"fix_break":
{ Args: { "p": Json }; Returns: string
                           },
"fix_shift":
{ Args: { "p": Json }; Returns: string
                           },
"give_advance":
{ Args: { "p": Json }; Returns: string
                           },
"insights":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"integrity_check":
{ Args: Record<PropertyKey, never>; Returns: {
              "check_name": string,"ledger": number,"ok": boolean,"records": number
            }[]
                           },
"mark_attendance":
{ Args: { "p": Json }; Returns: number
                           },
"member_list":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"open_sales":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"pay_expense":
{ Args: { "p": Json }; Returns: string
                           },
"pay_purchase":
{ Args: { "p": Json }; Returns: string
                           },
"pay_salary":
{ Args: { "p": Json }; Returns: string
                           },
"payroll_sheet":
{ Args: { "p_month": string }; Returns: Json
                           },
"record_freshness_check":
{ Args: { "p": Json }; Returns: string
                           },
"record_partner_transaction":
{ Args: { "p": Json }; Returns: string
                           },
"record_stock_count":
{ Args: { "p": Json }; Returns: string
                           },
"record_trip":
{ Args: { "p": Json }; Returns: string
                           },
"record_wastage":
{ Args: { "p": Json }; Returns: string
                           },
"reopen_day":
{ Args: { "p": Json }; Returns: string
                           },
"report":
{ Args: { "p_from": string,"p_name": string,"p_to": string }; Returns: Json
                           },
"reverse_advance":
{ Args: { "p": Json }; Returns: string
                           },
"reverse_allocation":
{ Args: { "p": Json }; Returns: string
                           },
"reverse_partner_transaction":
{ Args: { "p": Json }; Returns: string
                           },
"reverse_payroll":
{ Args: { "p": Json }; Returns: string
                           },
"reverse_salary_payment":
{ Args: { "p": Json }; Returns: string
                           },
"reverse_wastage":
{ Args: { "p": Json }; Returns: string
                           },
"save_bouquet":
{ Args: { "p": Json }; Returns: string
                           },
"save_employee":
{ Args: { "p": Json }; Returns: string
                           },
"save_member":
{ Args: { "p": Json }; Returns: string
                           },
"set_counter":
{ Args: { "p": Json }; Returns: string
                           },
"set_my_name":
{ Args: { "p": Json }; Returns: string
                           },
"set_shop_days":
{ Args: { "p": Json }; Returns: string
                           },
"setup_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"shelf":
{ Args: { "p_date": string }; Returns: Json
                           },
"take_break":
{ Args: { "p": Json }; Returns: string
                           },
"transfer_cash":
{ Args: { "p": Json }; Returns: string
                           },
"update_expense_details":
{ Args: { "p": Json }; Returns: string
                           },
"update_sale_details":
{ Args: { "p": Json }; Returns: string
                           },
"whoami":
{ Args: Record<PropertyKey, never>; Returns: Json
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
  "public": {
          Enums: {
            
          }
        }
} as const
