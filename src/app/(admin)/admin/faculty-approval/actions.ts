'use server'

import { randomInt } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isAllowedCourseProgram } from '@/lib/core/course-programs'
import { sendFacultyCredentialsEmail } from '@/lib/core/email'
import { getProfileAccessState } from '@/lib/users/access'

type CreateFacultyAccountResult = {
  success: boolean
  error?: string
}

const PASSWORD_CHARSETS = {
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  lower: 'abcdefghijkmnopqrstuvwxyz',
  digits: '23456789',
  symbols: '!@#$%&*?',
}

function generateTemporaryPassword(length = 12) {
  const allChars =
    PASSWORD_CHARSETS.upper +
    PASSWORD_CHARSETS.lower +
    PASSWORD_CHARSETS.digits +
    PASSWORD_CHARSETS.symbols

  const chars = [
    PASSWORD_CHARSETS.upper[randomInt(PASSWORD_CHARSETS.upper.length)],
    PASSWORD_CHARSETS.lower[randomInt(PASSWORD_CHARSETS.lower.length)],
    PASSWORD_CHARSETS.digits[randomInt(PASSWORD_CHARSETS.digits.length)],
    PASSWORD_CHARSETS.symbols[randomInt(PASSWORD_CHARSETS.symbols.length)],
  ]

  while (chars.length < length) {
    chars.push(allChars[randomInt(allChars.length)])
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}

function normalizeNamePart(value: FormDataEntryValue | null) {
  return typeof value === 'string' ? value.trim() : ''
}

export async function createFacultyAccount(
  formData: FormData
): Promise<CreateFacultyAccountResult> {
  const supabase = await createClient()
  const {
    data: { user: currentUser },
  } = await supabase.auth.getUser()

  if (!currentUser) {
    return { success: false, error: 'Not authenticated.' }
  }

  const adminProfile = await getProfileAccessState(supabase, currentUser.id)

  if (!adminProfile?.is_active || adminProfile.role !== 'admin') {
    return { success: false, error: 'Only administrators can create faculty accounts.' }
  }

  const adminSupabase = createAdminClient()

  if (!adminSupabase) {
    return {
      success: false,
      error: 'Admin Supabase client is not configured. Faculty account creation is unavailable.',
    }
  }

  const firstName = normalizeNamePart(formData.get('firstName'))
  const middleName = normalizeNamePart(formData.get('middleName'))
  const lastName = normalizeNamePart(formData.get('lastName'))
  const email = normalizeNamePart(formData.get('email')).toLowerCase()
  const course = normalizeNamePart(formData.get('course'))

  if (!firstName || !lastName || !email || !course) {
    return { success: false, error: 'Please complete all required faculty account fields.' }
  }

  if (!isAllowedCourseProgram(course)) {
    return {
      success: false,
      error: 'Course program must be one of the allowed options: BSIT, BSBA, or BSENTREP.',
    }
  }

  const temporaryPassword = generateTemporaryPassword()

  const metadata = {
    first_name: firstName,
    middle_name: middleName || null,
    last_name: lastName,
    course_program: course,
    role: 'mentor' as const,
    is_verified: true,
    student_number: null,
  }

  const { data, error } = await adminSupabase.auth.admin.createUser({
    email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: metadata,
  })

  if (error) {
    return { success: false, error: error.message }
  }

  if (!data.user?.id) {
    return { success: false, error: 'Faculty account was created without a user ID.' }
  }

  const { error: profileError } = await adminSupabase.from('profiles').upsert(
    {
      id: data.user.id,
      ...metadata,
      is_active: true,
      deleted_at: null,
      deleted_by: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  )

  if (profileError) {
    await adminSupabase.auth.admin.deleteUser(data.user.id)
    return { success: false, error: profileError.message }
  }

  try {
    await sendFacultyCredentialsEmail({
      email,
      firstName,
      lastName,
      courseProgram: course,
      temporaryPassword,
    })
  } catch (emailError) {
    await adminSupabase.auth.admin.deleteUser(data.user.id)
    const message =
      emailError instanceof Error
        ? emailError.message
        : 'Unable to send credentials email.'
    return {
      success: false,
      error: `Failed to email credentials to ${email}: ${message}`,
    }
  }

  revalidatePath('/admin/faculty-approval')
  revalidatePath('/admin/users')

  return { success: true }
}
