import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://kkslqxfhoxdwfwsarwja.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1qC0LKv56ke9T2JLPKlNtg_Mu8skgl5';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
