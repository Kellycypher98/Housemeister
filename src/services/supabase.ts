import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'YOUR_SUPABASE_URL';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY';

export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);

// Types for our data
export interface CleaningSettings {
  id?: string;
  names: string[] | string; // Can be array or JSON string
  phones?: Record<string, string> | string; // { "Name": "telegram_chat_id" }
  start_date: string;
  created_at?: string;
  updated_at?: string;
}

// Database functions
export const supabaseService = {
  async getSettings() {
    const { data, error } = await supabase
      .from('cleaning_settings')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error fetching settings:', error);
      return null;
    }

    return data;
  },

  async saveSettings(settings: Omit<CleaningSettings, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('cleaning_settings')
      .insert([{
        ...settings,
        names: JSON.stringify(settings.names),
        phones: JSON.stringify(settings.phones ?? {}),
      }])
      .select()
      .single();

    if (error) {
      console.error('Error saving settings:', error);
      return null;
    }

    return data;
  },

  async updateSettings(id: string, settings: Omit<CleaningSettings, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('cleaning_settings')
      .update({
        ...settings,
        names: JSON.stringify(settings.names),
        phones: JSON.stringify(settings.phones ?? {}),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating settings:', error);
      return null;
    }

    return data;
  },

  async triggerWhatsAppNotification(supabaseUrl: string, anonKey: string) {
    const fnUrl = `${supabaseUrl}/functions/v1/notify-roster`;
    const res = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    return res.json();
  },
};
