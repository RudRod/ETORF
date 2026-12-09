// =====================================================================
// ETORF — Types Supabase
//
// ⚠️ PLACEHOLDER
// Ce fichier sera régénéré automatiquement via :
//   npm run db:generate-types
//
// Commande sous-jacente :
//   supabase gen types typescript --project-id <PROJECT_ID> > src/lib/supabase/types.ts
//
// Ne pas éditer manuellement — toute modification sera écrasée.
// =====================================================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

// Helpers de commodité (utilisés par les clients Supabase)
type PublicSchema = Database['public'];

export type Tables<
  PublicTableNameOrOptions extends keyof PublicSchema['Tables']
> = PublicTableNameOrOptions extends keyof PublicSchema['Tables']
  ? PublicSchema['Tables'][PublicTableNameOrOptions]
  : never;

export type TablesInsert<
  PublicTableNameOrOptions extends keyof PublicSchema['Tables']
> = PublicTableNameOrOptions extends keyof PublicSchema['Tables']
  ? PublicSchema['Tables'][PublicTableNameOrOptions] extends { Insert: infer I }
    ? I
    : never
  : never;

export type TablesUpdate<
  PublicTableNameOrOptions extends keyof PublicSchema['Tables']
> = PublicTableNameOrOptions extends keyof PublicSchema['Tables']
  ? PublicSchema['Tables'][PublicTableNameOrOptions] extends { Update: infer U }
    ? U
    : never
  : never;

export type Enums<
  PublicEnumNameOrOptions extends keyof PublicSchema['Enums']
> = PublicEnumNameOrOptions extends keyof PublicSchema['Enums']
  ? PublicSchema['Enums'][PublicEnumNameOrOptions]
  : never;
