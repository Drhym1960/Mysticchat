import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: 'client' | 'legacy';
          display_name: string | null;
          avatar_url: string | null;
          advisor_available: boolean;
          is_online: boolean;
          has_used_free_reading: boolean;
          stripe_customer_id: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['profiles']['Row'], 'created_at'>;
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
      };
      services: {
        Row: {
          id: string;
          slug: string;
          title: string;
          description: string | null;
          base_price: number;
          type: 'order' | 'live' | 'video';
          is_active: boolean;
        };
      };
      pricing_livechat: {
        Row: {
          id: string;
          minutes: number;
          price: number;
        };
      };
      orders: {
        Row: {
          id: string;
          client_id: string;
          service_id: string;
          status: 'pending' | 'in_progress' | 'delivered' | 'expired' | 'cancelled';
          question_text: string | null;
          base_price: number;
          express_fee: number;
          total_price: number;
          express_selected: boolean;
          paid: boolean;
          payment_intent_id: string | null;
          due_at: string | null;
          delivered_at: string | null;
          delivered_video_url: string | null;
          created_at: string;
        };
      };
      order_messages: {
        Row: {
          id: string;
          order_id: string;
          sender_role: 'client' | 'legacy';
          message_text: string;
          created_at: string;
        };
      };
      live_chat_sessions: {
        Row: {
          id: string;
          client_id: string;
          status: 'pending' | 'accepted' | 'declined' | 'ended' | 'timeout';
          minutes_purchased: number;
          total_paid: number;
          started_at: string | null;
          ends_at: string | null;
          grace_ends_at: string | null;
          paid: boolean;
          payment_intent_id: string | null;
          created_at: string;
        };
      };
      live_chat_messages: {
        Row: {
          id: string;
          session_id: string;
          sender_role: 'client' | 'legacy';
          message_text: string;
          created_at: string;
        };
      };
    };
    Functions: {
      get_advisor_status: {
        Returns: { advisor_available: boolean; is_online: boolean };
      };
    };
  };
};
