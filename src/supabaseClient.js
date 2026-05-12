import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://hbdzscxstcyqoludymcw.supabase.co'  // ← ta Project URL
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhiZHpzY3hzdGN5cW9sdWR5bWN3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2MTkwNTMsImV4cCI6MjA5NDE5NTA1M30.XpM9m35GovXifnYX715uPiOecp87epKY_O4T2bPju8I'                   // ← ta anon public key

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)