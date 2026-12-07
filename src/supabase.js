import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export const complaintToDatabaseRow = (complaint, institutionId) => ({
  id: complaint.id,
  institution_id: institutionId,
  title: complaint.title,
  description: complaint.description,
  category: complaint.category,
  department: complaint.department,
  building: complaint.building,
  floor: complaint.floor,
  room: complaint.room,
  priority: complaint.priority,
  status: complaint.status,
  student_name: complaint.student,
  assignee_name: complaint.assignedTo,
  duplicate_count: complaint.duplicateCount || 1,
  created_at: complaint.createdAt,
  resolved_at: complaint.resolvedAt || null,
})

export const databaseRowToComplaint = (row) => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  department: row.department,
  building: row.building,
  floor: row.floor,
  room: row.room,
  priority: row.priority,
  status: row.status,
  student: row.student_name,
  assignedTo: row.assignee_name,
  duplicateCount: row.duplicate_count,
  createdAt: row.created_at,
  resolvedAt: row.resolved_at,
})
