'use client'

import { useState, useEffect, useActionState, useRef, useCallback } from 'react'
import { Plus, Trash2, FileText, GraduationCap, Users, Calendar, Paperclip, AlertCircle, Search, FileCode2, Crown, SpellCheck, X } from 'lucide-react'
import { SubmitButton } from '@/components/auth/SubmitButton'
import { submitResearch } from '@/app/(main)/dashboard/submit/actions'
import { updateResearch } from '@/app/(main)/dashboard/research/[id]/edit/actions'
import { ResearchDocumentStructureEditor } from '@/components/dashboard/research/ResearchDocumentStructureEditor'
import { TechnicalArtifactsSection } from '@/components/dashboard/research/TechnicalArtifactsSection'
import { type ResearchDiagramItem } from '@/lib/research/diagrams/types'
import { RESEARCH_TYPE_OPTIONS } from '@/lib/research/types'
import {
  createDefaultResearchDocumentContent,
  getNormalizedResearchStage,
  normalizeResearchDocumentContent,
  RESEARCH_SUBMISSION_FORMAT_OPTIONS,
  type ResearchDocumentContent,
  type ResearchStage,
  type ResearchSubmissionFormat,
} from '@/lib/research/document'

type FormState = {
  id?: string
  error?: string
}

type ClassmateOption = {
  id: string
  name: string
  sectionName: string
}

type AdviserOption = {
  id: string
  name: string
}

type SectionAdviserOption = {
  id: string
  name: string
}

export type ProofreaderOption = {
  id: string
  name: string
  department: string
  institution: string | null
}

const MINIMUM_KEYWORDS = 5
const MINIMUM_ABSTRACT_WORDS = 150
const ACADEMIC_YEAR_PLACEHOLDER = '____-____'

function countWords(text: string | undefined | null) {
  const trimmed = text?.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

function getDefaultAcademicYear(date = new Date()) {
  const currentYear = date.getFullYear()
  const month = date.getMonth()
  const startYear = month <= 5 ? currentYear - 1 : currentYear

  return `${startYear}-${startYear + 1}`
}

function formatAcademicYearInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  const firstYear = digits.slice(0, 4).padEnd(4, '_')
  const secondYear = digits.slice(4, 8).padEnd(4, '_')

  return `${firstYear}-${secondYear}`
}

function isAcademicYearComplete(value: string) {
  return /^\d{4}-\d{4}$/.test(value)
}

function ensureMinimumKeywordSlots(values: string[]) {
  const nextValues = values.length > 0 ? [...values] : ['']

  while (nextValues.length < MINIMUM_KEYWORDS) {
    nextValues.push('')
  }

  return nextValues
}

function MemberComboBox({
  index, classmates, value, onChange, isDraftMode
}: {
  index: number, classmates: ClassmateOption[], value: string, onChange: (val: string) => void, isDraftMode: boolean
}) {
  // Search and dropdown state
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  const selectedMember = classmates.find((classmate) => classmate.id === value)
  const selectedLabel = selectedMember
    ? `${selectedMember.name} (${selectedMember.sectionName})`
    : ''

  // Filter logic for member search
  const filtered = classmates.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.sectionName.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="relative flex-1">
      <input type="hidden" name={`member-${index}`} value={value} />

      <div className="relative">
        <input
          type="text"
          value={isOpen ? search : selectedLabel || search}
          placeholder="Type to search classmates..."
          onFocus={() => {
            setSearch(selectedLabel || search)
            setIsOpen(true)
          }}
          onBlur={() => setTimeout(() => setIsOpen(false), 200)}
          onChange={(e) => {
            setSearch(e.target.value)
            setIsOpen(true)
            onChange('')
          }}
          required={!value && !isDraftMode}
          className="w-full rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 text-sm bg-white dark:bg-gray-800 text-[var(--foreground)] outline-none focus:border-blue-600 transition-all"
        />
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg max-h-56 overflow-y-auto overflow-x-hidden">
          {filtered.length > 0 ? (
            filtered.map(c => (
              <div
                key={c.id}
                onClick={() => {
                  onChange(c.id)
                  setSearch(`${c.name} (${c.sectionName})`)
                  setIsOpen(false)
                }}
                className="px-3 py-2 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 text-sm border-b border-gray-50 dark:border-gray-700 last:border-0"
              >
                <p className="font-semibold text-gray-900 dark:text-gray-100">{c.name}</p>
                <p className="text-[10px] text-gray-500">{c.sectionName}</p>
              </div>
            ))
          ) : (
            <div className="px-3 py-4 text-sm text-center text-amber-600 bg-amber-50 dark:bg-amber-900/20 flex flex-col items-center gap-1">
              <AlertCircle size={18} />
              <p className="font-bold">No matches found.</p>
              <p className="text-[10px] text-amber-500 max-w-[200px] leading-tight mt-1">
                Try checking the spelling or ensure they have joined the section.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ProofreaderComboBox({
  proofreaders,
  value,
  onChange,
}: {
  proofreaders: ProofreaderOption[]
  value: string
  onChange: (val: string) => void
}) {
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  const selectedProofreader = proofreaders.find((p) => p.id === value)

  const trimmed = search.trim().toLowerCase()
  const filtered =
    trimmed.length > 0
      ? proofreaders.filter(
        (p) =>
          p.name.toLowerCase().includes(trimmed) ||
          p.department.toLowerCase().includes(trimmed) ||
          (p.institution && p.institution.toLowerCase().includes(trimmed))
      )
      : []

  return (
    <div className="relative">
      <input type="hidden" name="proofreaderId" value={value} />

      {selectedProofreader ? (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 dark:border-blue-900/40 dark:bg-blue-950/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white font-bold text-sm">
              {selectedProofreader.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {selectedProofreader.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedProofreader.department}
                {selectedProofreader.institution ? ` • ${selectedProofreader.institution}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onChange('')
              setSearch('')
              setIsOpen(false)
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
            title="Remove assigned proofreader"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div className="relative">
          <input
            type="text"
            value={search}
            placeholder="Type to search registered proofreaders..."
            onFocus={() => {
              if (search.trim().length > 0) setIsOpen(true)
            }}
            onBlur={() => setTimeout(() => setIsOpen(false), 250)}
            onChange={(e) => {
              const val = e.target.value
              setSearch(val)
              setIsOpen(val.trim().length > 0)
            }}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 text-sm bg-white dark:bg-gray-800 text-[var(--foreground)] outline-none focus:border-blue-600 transition-all pr-10"
          />
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />

          {isOpen && search.trim().length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg max-h-56 overflow-y-auto">
              {filtered.length > 0 ? (
                filtered.map((p) => (
                  <div
                    key={p.id}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      onChange(p.id)
                      setSearch('')
                      setIsOpen(false)
                    }}
                    className="px-3.5 py-2.5 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 text-sm border-b border-gray-50 dark:border-gray-700 last:border-0 transition-colors"
                  >
                    <p className="font-semibold text-gray-900 dark:text-gray-100">{p.name}</p>
                    <p className="text-xs text-gray-500">
                      {p.department}
                      {p.institution ? ` • ${p.institution}` : ''}
                    </p>
                  </div>
                ))
              ) : (
                <div className="px-3 py-4 text-sm text-center text-gray-500 flex flex-col items-center gap-1">
                  <AlertCircle size={16} className="text-gray-400" />
                  <p className="font-medium text-xs">No matching verified proofreaders found.</p>
                  <p className="text-[11px] text-gray-400">
                    Try searching another name or check if faculty has approved their account.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function ResearchSubmissionForm({
  isTeacher = false,
  currentUserId,
  classmates = [],
  sections = [],
  adviserOptions = [],
  sectionAdvisers = {},
  proofreaderOptions = [],
  initialData = null,
  editId = null
}: {
  isTeacher?: boolean,
  currentUserId: string,
  classmates?: ClassmateOption[],
  sections?: { id: string, name: string, course_code: string }[],
  adviserOptions?: AdviserOption[],
  sectionAdvisers?: Record<string, SectionAdviserOption>,
  proofreaderOptions?: ProofreaderOption[],
  initialData?: {
    user_id?: string
    title?: string
    type?: string
    abstract?: string
    academic_year?: string | null
    keywords?: string[] | string
    members?: string[]
    member_roles?: string[]
    subject_code?: string
    adviser_id?: string | null
    proofreader_id?: string | null
    research_area?: string | null
    start_date?: string | null
    target_defense_date?: string | null
    current_stage?: string | null
    file_url?: string | null
    original_file_name?: string | null
    submission_format?: string | null
    content_json?: unknown
    repository_url?: string | null
    demo_url?: string | null
    source_code_url?: string | null
    source_code_filename?: string | null
    diagrams?: ResearchDiagramItem[] | null
  } | null,
  editId?: string | null
}) {
  // Form mode and submission status
  const [currentId, setCurrentId] = useState(editId)
  const [isDraftMode, setIsDraftMode] = useState(false)

  // Select appropriate action based on edit or new submission
  const actionToUse = async (prevState: FormState | null, formData: FormData) => {
    if (currentId) {
      return updateResearch(currentId, prevState, formData)
    }
    return submitResearch(prevState, formData)
  }

  const [state, formAction] = useActionState<FormState | null, FormData>(
    actionToUse,
    null
  )

  const formRef = useRef<HTMLFormElement>(null)

  // Group members initialization
  const defaultMembers = initialData?.members?.length ? initialData.members ?? [''] : ['']
  const defaultRoles = initialData?.member_roles?.length ? initialData.member_roles ?? [''] : ['']

  const [isGroup, setIsGroup] = useState(Boolean(initialData?.members?.length))
  const [leaderId, setLeaderId] = useState(initialData?.user_id || currentUserId)
  const [members, setMembers] = useState<string[]>(defaultMembers)
  const [roles, setRoles] = useState<string[]>(defaultRoles)
  const [selectedResearchType, setSelectedResearchType] = useState(
    initialData?.type || 'capstone'
  )
  const [academicYearInput, setAcademicYearInput] = useState(
    formatAcademicYearInput(initialData?.academic_year || getDefaultAcademicYear())
  )
  const [clientError, setClientError] = useState<string | null>(null)
  const [abstractWordCount, setAbstractWordCount] = useState(() =>
    countWords(initialData?.abstract)
  )

  // Keyword list initialization
  const defaultKeywords = Array.isArray(initialData?.keywords)
    ? initialData.keywords
    : initialData?.keywords
      ? initialData.keywords.split(',').map((k: string) => k.trim())
      : ['']

  const [keywordsList, setKeywordsList] = useState<string[]>(
    ensureMinimumKeywordSlots(defaultKeywords)
  )
  const [selectedSubjectCode, setSelectedSubjectCode] = useState(initialData?.subject_code || '')
  const [selectedAdviserId, setSelectedAdviserId] = useState(initialData?.adviser_id || '')
  const [selectedProofreaderId, setSelectedProofreaderId] = useState(initialData?.proofreader_id || '')
  const [targetDefenseDate, setTargetDefenseDate] = useState(
    initialData?.target_defense_date || ''
  )
  const [isTargetDefenseTbd, setIsTargetDefenseTbd] = useState(
    !initialData?.target_defense_date
  )
  const [useExternalAdviser, setUseExternalAdviser] = useState(
    Boolean(initialData?.adviser_id)
  )
  const [isIndependentResearch, setIsIndependentResearch] = useState(
    Boolean(isTeacher && !initialData?.subject_code && !initialData?.adviser_id)
  )
  const [selectedCurrentStage, setSelectedCurrentStage] = useState<ResearchStage>(
    getNormalizedResearchStage(initialData?.current_stage)
  )
  const [submissionFormat, setSubmissionFormat] = useState<ResearchSubmissionFormat>(
    isTeacher ? 'pdf' : ((initialData?.submission_format as ResearchSubmissionFormat) || 'pdf')
  )
  const [documentSections, setDocumentSections] = useState<ResearchDocumentContent>(
    normalizeResearchDocumentContent(initialData?.content_json, initialData?.type || 'capstone')
  )

  const effectiveSubmissionFormat = isTeacher ? 'pdf' : submissionFormat
  const showsPdfInput =
    effectiveSubmissionFormat === 'pdf' || effectiveSubmissionFormat === 'both'
  const showsTextEditor =
    effectiveSubmissionFormat === 'text' || effectiveSubmissionFormat === 'both'
  const selectedSectionAdviserId = selectedSubjectCode
    ? sectionAdvisers[selectedSubjectCode]?.id || ''
    : ''
  const filteredStudentAdviserOptions = adviserOptions.filter(
    (adviser) => adviser.id !== selectedSectionAdviserId
  )
  const effectiveAdviserOptions = isTeacher
    ? adviserOptions
    : filteredStudentAdviserOptions

  const adviserSelectOptions = effectiveAdviserOptions.some(
    (adviser) => adviser.id === selectedAdviserId
  )
    ? effectiveAdviserOptions
    : selectedAdviserId
      ? [
        ...effectiveAdviserOptions,
        {
          id: selectedAdviserId,
          name: `Saved adviser (${selectedAdviserId})`,
        },
      ]
      : effectiveAdviserOptions

  // Dynamic keyword handlers
  const addKeyword = () => setKeywordsList([...keywordsList, ''])
  const removeKeyword = (index: number) => {
    if (keywordsList.length <= MINIMUM_KEYWORDS) return

    setKeywordsList(keywordsList.filter((_, i) => i !== index))
  }
  const updateKeyword = (index: number, value: string) => {
    const newKeywords = [...keywordsList]
    newKeywords[index] = value
    setKeywordsList(newKeywords)
  }

  // Dynamic member handlers
  const addMember = () => {
    setMembers([...members, ''])
    setRoles([...roles, ''])
  }
  const removeMember = (index: number) => {
    setMembers(members.filter((_, i) => i !== index))
    setRoles(roles.filter((_, i) => i !== index))
  }
  const handleMemberSelection = (index: number, newId: string) => {
    const newMembers = [...members]
    newMembers[index] = newId
    setMembers(newMembers)
  }

  const handleRoleChange = (index: number, newRole: string) => {
    const nextRoles = [...roles]
    nextRoles[index] = newRole
    setRoles(nextRoles)
  }

  const enableGroupMode = () => {
    setIsGroup(true)

    const hasSelectedMembers = members.some((memberId) => memberId.trim().length > 0)
    if (!hasSelectedMembers) {
      setMembers((currentMembers) => {
        if (currentMembers.length === 0) {
          return [currentUserId]
        }

        const nextMembers = [...currentMembers]
        nextMembers[0] = currentUserId
        return nextMembers
      })
    }
  }

  const enableIndividualMode = () => {
    setIsGroup(false)
    setLeaderId(currentUserId)
  }

  const handleLeaderChange = (nextLeaderId: string) => {
    if (!nextLeaderId || nextLeaderId === leaderId) return
    setLeaderId(nextLeaderId)
  }

  const selectedMemberIds = Array.from(
    new Set(members.map((id) => id.trim()).filter(Boolean))
  )

  const leaderCandidateIds = isGroup
    ? selectedMemberIds.length > 0
      ? currentId && initialData?.user_id && !selectedMemberIds.includes(initialData.user_id)
        ? [initialData.user_id, ...selectedMemberIds]
        : selectedMemberIds
      : [currentUserId]
    : [currentUserId]

  const effectiveLeaderId = isGroup
    ? leaderCandidateIds.includes(leaderId)
      ? leaderId
      : leaderCandidateIds[0]
    : currentUserId

  const leaderOptions = leaderCandidateIds.map((id) => {
    const matched = classmates.find((c) => c.id === id)
    const cleanName = matched?.name.replace(' (You)', '').trim()
    return {
      id,
      label: cleanName || (id === currentUserId ? 'You' : 'Team Member'),
    }
  })

  // Form reset logic
  const clearForm = useCallback(() => {
    setMembers([''])
    setRoles([''])
    setLeaderId(initialData?.user_id || currentUserId)
    setKeywordsList(ensureMinimumKeywordSlots(['']))
    setIsGroup(false)
    setSelectedResearchType('capstone')
    setAcademicYearInput(formatAcademicYearInput(getDefaultAcademicYear()))
    setClientError(null)
    setAbstractWordCount(0)
    setSelectedSubjectCode('')
    setSelectedAdviserId('')
    setTargetDefenseDate('')
    setIsTargetDefenseTbd(true)
    setUseExternalAdviser(false)
    setIsIndependentResearch(isTeacher)
    setSelectedCurrentStage('Proposal')
    setSubmissionFormat('pdf')
    setDocumentSections(createDefaultResearchDocumentContent('capstone'))
    formRef.current?.reset()
  }, [isTeacher])

  const handleIndependentResearchChange = (checked: boolean) => {
    setIsIndependentResearch(checked)

    if (checked) {
      setSelectedSubjectCode('')
      setSelectedAdviserId('')
      setUseExternalAdviser(false)
    }
  }

  // Lifecycle effects
  useEffect(() => {
    if (state && !state.error && !editId && !state?.id) {
      queueMicrotask(() => clearForm())
    }
  }, [clearForm, editId, state])

  useEffect(() => {
    if (state?.id) {
      queueMicrotask(() => setCurrentId(state.id ?? null))
    }
  }, [state])

  const handleAcademicYearChange = (value: string) => {
    setAcademicYearInput(formatAcademicYearInput(value))

    if (clientError) {
      setClientError(null)
    }
  }

  const validateSubmission = () => {
    if (isDraftMode) {
      setClientError(null)
      return true
    }

    if (abstractWordCount < MINIMUM_ABSTRACT_WORDS) {
      setClientError(
        `Abstract must be at least ${MINIMUM_ABSTRACT_WORDS} words (currently ${abstractWordCount}).`
      )
      return false
    }

    if (!isAcademicYearComplete(academicYearInput)) {
      setClientError('Academic year must follow the YYYY-YYYY format.')
      return false
    }

    if (keywordsList.length < MINIMUM_KEYWORDS) {
      setClientError(`Please provide at least ${MINIMUM_KEYWORDS} keywords.`)
      return false
    }

    if (keywordsList.some((keyword) => keyword.trim() === '')) {
      setClientError('Please fill in every keyword field before submitting.')
      return false
    }

    setClientError(null)
    return true
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(event) => {
        if (!validateSubmission()) {
          event.preventDefault()
        }
      }}
      className="space-y-8"
    >
      <input type="hidden" name="isDraft" value={isDraftMode ? 'true' : 'false'} />
      <input type="hidden" name="academicYear" value={academicYearInput} />
      <input
        type="hidden"
        name="isIndependentResearch"
        value={isTeacher && isIndependentResearch ? 'true' : 'false'}
      />

      {/* Error notification */}
      {(clientError || state?.error) && (
        <div className="flex items-center justify-between gap-3 p-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} />
            <span>{clientError || state?.error}</span>
          </div>
          <button type="button" onClick={() => window.location.reload()} className="text-xs font-bold text-red-600 hover:underline">
            Refresh
          </button>
        </div>
      )}

      {/* Identity section */}
      <div className="bg-[var(--background)] p-6 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
        <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-4">
          <FileText className="text-blue-600" size={20} />
          <h2 className="text-lg font-bold text-[var(--foreground)]">Identity</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-[var(--foreground)]">Research Title</label>
            <input name="title" defaultValue={initialData?.title} required={!isDraftMode} placeholder="Enter full research title" className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] focus:border-blue-600 outline-none transition-all" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-[var(--foreground)]">Research Type</label>
            <select
              name="type"
              value={selectedResearchType}
              onChange={(e) => {
                const nextType = e.target.value
                setSelectedResearchType(nextType)

                if (nextType !== 'capstone') {
                  setUseExternalAdviser(false)
                  setSelectedAdviserId('')
                }

                if (!editId && !initialData?.content_json) {
                  setDocumentSections(createDefaultResearchDocumentContent(nextType))
                }
              }}
              className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-pointer"
            >
              {RESEARCH_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 mt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="research-abstract" className="text-sm font-semibold text-[var(--foreground)]">Abstract / Description</label>
            <span
              className={`text-xs font-medium ${
                abstractWordCount >= MINIMUM_ABSTRACT_WORDS
                  ? 'text-green-600 dark:text-green-400'
                  : isDraftMode
                    ? 'text-gray-500'
                    : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {abstractWordCount} / {MINIMUM_ABSTRACT_WORDS} min words (recommended: 150–250 words)
            </span>
          </div>
          <textarea
            id="research-abstract"
            name="abstract"
            defaultValue={initialData?.abstract}
            rows={5}
            required={!isDraftMode}
            onChange={(event) => {
              setAbstractWordCount(countWords(event.target.value))
            }}
            placeholder="Write at least 150 words (150–250 words recommended) covering the whole research."
            className="rounded-lg border border-gray-300 dark:border-gray-700 p-3 bg-transparent text-sm text-[var(--foreground)] focus:border-blue-600 outline-none resize-y transition-all"
          />
          <p className="text-[11px] text-gray-500">
            Minimum 150 words required for submission (150–250 words recommended as a single clear paragraph summarizing purpose, methods, results, and contribution).
          </p>
        </div>

        {/* Dynamic keywords section */}
        <div className="flex flex-col gap-2 mt-6 p-4 bg-gray-50/50 dark:bg-gray-900/30 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
          <div className="flex items-center justify-between mb-2">
            <div>
              <label className="text-sm font-semibold text-[var(--foreground)]">Keywords / Tags</label>
              <p className="text-[10px] text-gray-500">Add individual keywords to help others find your research.</p>
            </div>
            <button type="button" onClick={addKeyword} className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 font-semibold transition-colors">
              <Plus size={14} /> Add Keyword
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
            {keywordsList.map((kw, index) => (
              <div key={index} className="flex items-center gap-1 relative bg-white dark:bg-gray-800 rounded-lg border border-gray-300 dark:border-gray-700 focus-within:border-blue-500 transition-all">
                <input
                  name="keywords"
                  value={kw}
                  onChange={(e) => updateKeyword(index, e.target.value)}
                  placeholder="e.g. AI"
                  required={!isDraftMode}
                  className="p-2 w-28 sm:w-32 text-sm bg-transparent text-[var(--foreground)] outline-none"
                />
                {keywordsList.length > MINIMUM_KEYWORDS && (
                  <button type="button" onClick={() => removeKeyword(index)} className="text-red-400 hover:text-red-600 transition-colors p-2 border-l border-gray-100 dark:border-gray-700">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-gray-500">
            At least {MINIMUM_KEYWORDS} keywords are required, and every keyword field must be filled before submission.
          </p>
        </div>
      </div>

      {/* Academic section */}
      <div className="bg-[var(--background)] p-6 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
        <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-4">
          <GraduationCap className="text-blue-600" size={20} />
          <h2 className="text-lg font-bold text-[var(--foreground)]">Academic</h2>
        </div>

        {isTeacher && (
          <label className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-blue-900 dark:border-blue-900/40 dark:bg-blue-900/10 dark:text-blue-100">
            <input
              type="checkbox"
              checked={isIndependentResearch}
              onChange={(event) => handleIndependentResearchChange(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
            />
            <span>
              <span className="block font-semibold">Submit as independent research</span>
              <span className="mt-1 block text-xs text-blue-800/80 dark:text-blue-200/80">
                Independent teacher submissions can leave section, adviser, and timeline fields empty.
              </span>
            </span>
          </label>
        )}

        <div className="grid gap-6 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-[var(--foreground)]">Academic Year</label>
            <input
              type="text"
              value={academicYearInput}
              onChange={(event) => handleAcademicYearChange(event.target.value)}
              inputMode="numeric"
              maxLength={9}
              placeholder={ACADEMIC_YEAR_PLACEHOLDER}
              aria-invalid={!isDraftMode && !isAcademicYearComplete(academicYearInput)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent font-mono tracking-[0.2em] text-[var(--foreground)] outline-none focus:border-blue-600 transition-all"
            />
            <p className="text-[11px] text-gray-500">
              Use the format YYYY-YYYY. The dash stays fixed and missing digits remain as underscores.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-[var(--foreground)]">
              {isTeacher ? 'Section / Subject Code' : 'Subject Code'}
            </label>
            <select
              name="subjectCode"
              value={selectedSubjectCode}
              onChange={(e) => {
                const nextSubjectCode = e.target.value
                setSelectedSubjectCode(nextSubjectCode)

                if (!isTeacher) {
                  const nextSectionAdviserId = nextSubjectCode
                    ? sectionAdvisers[nextSubjectCode]?.id || ''
                    : ''

                  if (selectedAdviserId && nextSectionAdviserId === selectedAdviserId) {
                    setSelectedAdviserId('')
                  }
                }
              }}
              required={!isDraftMode && !isTeacher}
              disabled={isTeacher && isIndependentResearch}
              className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-100 dark:disabled:bg-gray-800"
            >
              <option value="">{isTeacher ? 'No linked section' : 'Select subject code...'}</option>
              {sections.length === 0 && <option value="" disabled>No sections joined</option>}
              {sections.map(s => (
                <option key={s.id} value={s.course_code}>{s.course_code} ({s.name})</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-[var(--foreground)]">Adviser</label>
            {!isTeacher && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-900/40">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  Section Adviser
                </p>
                <p className="mt-1 text-[var(--foreground)]">
                  {sectionAdvisers[selectedSubjectCode]?.name || 'No section adviser found for the selected subject code.'}
                </p>
              </div>
            )}
            {isTeacher ? (
              <>
                <select
                  name="adviser"
                  value={selectedAdviserId}
                  onChange={(e) => setSelectedAdviserId(e.target.value)}
                  disabled={isIndependentResearch}
                  className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-100 dark:disabled:bg-gray-800"
                >
                  <option value="">No adviser selected</option>
                  {adviserSelectOptions.map((adviser) => (
                    <option key={adviser.id} value={adviser.id}>
                      {adviser.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-500">
                  Optional for teacher submissions. Leave empty for independent work.
                </p>
              </>
            ) : selectedResearchType === 'capstone' ? (
              <>
                <label className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={useExternalAdviser}
                    onChange={(e) => {
                      const shouldUseExternalAdviser = e.target.checked
                      setUseExternalAdviser(shouldUseExternalAdviser)

                      if (!shouldUseExternalAdviser) {
                        setSelectedAdviserId('')
                      }
                    }}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                  />
                  Add external adviser
                </label>
                <select
                  name="adviser"
                  value={selectedAdviserId}
                  onChange={(e) => {
                    const nextAdviserId = e.target.value

                    if (nextAdviserId && nextAdviserId === selectedSectionAdviserId) {
                      setSelectedAdviserId('')
                      return
                    }

                    setSelectedAdviserId(nextAdviserId)
                  }}
                  disabled={!useExternalAdviser}
                  className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-100 dark:disabled:bg-gray-800"
                >
                  <option value="">Select external adviser...</option>
                  {adviserSelectOptions.map((adviser) => (
                    <option key={adviser.id} value={adviser.id}>
                      {adviser.name}
                    </option>
                  ))}
                </select>
                {!useExternalAdviser && (
                  <p className="text-[11px] text-gray-500">
                    The section adviser is the default adviser and already has access to this research.
                  </p>
                )}
                {useExternalAdviser && (
                  <p className="text-[11px] text-gray-500">
                    Use this only when your capstone project has an additional external adviser.
                  </p>
                )}
              </>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-[var(--foreground)]">Research Area</label>
            <input name="researchArea" defaultValue={initialData?.research_area || ""} placeholder="e.g. Web Development, AI" className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all" />
          </div>
        </div>

        <div className="pt-2 border-t border-gray-100 dark:border-gray-800/80">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-semibold text-[var(--foreground)] flex items-center gap-2">
              <SpellCheck size={16} className="text-blue-600" />
              Proofreader / Language Editor
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                Optional
              </span>
            </label>
          </div>
          <p className="text-xs text-gray-500 mb-3">
            Search and assign an English critique or proofreader to review grammar, formatting, and language quality.
          </p>
          <ProofreaderComboBox
            proofreaders={proofreaderOptions}
            value={selectedProofreaderId}
            onChange={setSelectedProofreaderId}
          />
        </div>
      </div>

      {/* Authorship & Group members section */}
      <div className="bg-[var(--background)] p-6 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4">
          <div className="flex items-center gap-2">
            <Users className="text-blue-600" size={20} />
            <h2 className="text-lg font-bold text-[var(--foreground)]">Authorship & Team</h2>
          </div>
          <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
            <button type="button" onClick={enableIndividualMode} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${!isGroup ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600' : 'text-gray-500'}`}>Individual</button>
            <button type="button" onClick={enableGroupMode} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${isGroup ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600' : 'text-gray-500'}`}>Group</button>
          </div>
        </div>

        {/* Research Leader Display & Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/60 rounded-xl">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Crown size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {isGroup && leaderOptions.length > 1 ? (
                  <select
                    name="leaderId"
                    value={effectiveLeaderId}
                    onChange={(e) => handleLeaderChange(e.target.value)}
                    aria-label="Select Research Leader"
                    className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 outline-none focus:border-blue-600 dark:border-blue-800 dark:bg-gray-900 dark:text-slate-100"
                  >
                    {leaderOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <input type="hidden" name="leaderId" value={effectiveLeaderId} />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {leaderOptions.find((option) => option.id === effectiveLeaderId)?.label || 'You'}
                    </span>
                  </>
                )}
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 rounded-full border border-blue-200 dark:border-blue-800">
                  Research Leader
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Primary author &amp; responsible for reviewing research access requests
              </p>
            </div>
          </div>
        </div>

        {isGroup && (
          <div className="space-y-4 bg-gray-50/50 dark:bg-gray-900/30 p-5 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Research Members & Roles</label>
                <p className="text-[10px] text-gray-400">Search to assign collaborators and define their project roles.</p>
              </div>
              <button type="button" onClick={addMember} className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors">
                <Plus size={14} /> Add Member
              </button>
            </div>

            <div className="grid gap-4">
              {members.map((memberId, index) => {
                const availableClassmates = classmates.filter(
                  (c) =>
                    c.id === memberId ||
                    !members.some((otherId, otherIdx) => otherIdx !== index && otherId === c.id)
                )

                return (
                  <div key={index} className="flex flex-col sm:flex-row gap-3 group relative">
                    <MemberComboBox
                      key={`${index}-${memberId}`}
                      index={index}
                      classmates={availableClassmates}
                      value={memberId}
                      onChange={(val) => handleMemberSelection(index, val)}
                      isDraftMode={isDraftMode}
                    />
                    <input
                      name={`role-${index}`}
                      required={!isDraftMode}
                      value={roles[index] || ''}
                      onChange={(e) => handleRoleChange(index, e.target.value)}
                      placeholder="Role (e.g. Lead Programmer, Data Analyst)"
                      className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 text-sm bg-white dark:bg-gray-800 text-[var(--foreground)] outline-none focus:border-blue-600 transition-all"
                    />
                    {members.length > 1 && (
                      <button type="button" onClick={() => removeMember(index)} className="p-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors border border-transparent hover:border-red-100 flex-shrink-0">
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {!isTeacher && (
        <div className="bg-[var(--background)] p-6 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-4">
            <Calendar className="text-blue-600" size={20} />
            <h2 className="text-lg font-bold text-[var(--foreground)]">Timeline</h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-[var(--foreground)]">Start Date</label>
              <input type="date" name="startDate" defaultValue={initialData?.start_date || ""} required={!isDraftMode && !isTeacher} className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-text" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-[var(--foreground)]">Target Defense Date</label>
              <input
                type="date"
                name="targetDefenseDate"
                value={targetDefenseDate}
                onChange={(e) => {
                  setTargetDefenseDate(e.target.value)
                  if (e.target.value) {
                    setIsTargetDefenseTbd(false)
                  }
                }}
                disabled={isTargetDefenseTbd}
                className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-text disabled:cursor-not-allowed disabled:opacity-60"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={isTargetDefenseTbd}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setIsTargetDefenseTbd(checked)
                    if (checked) {
                      setTargetDefenseDate('')
                    }
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-600"
                />
                To be determined
              </label>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-[var(--foreground)]">Current Stage</label>
              <select
                name="currentStage"
                value={selectedCurrentStage}
                onChange={(event) => {
                  const nextStage = getNormalizedResearchStage(event.target.value)
                  setSelectedCurrentStage(nextStage)
                }}
                className="rounded-lg border border-gray-300 dark:border-gray-700 p-2.5 bg-transparent text-[var(--foreground)] outline-none focus:border-blue-600 transition-all cursor-pointer"
              >
                <option value="Proposal">Proposal</option>
                <option value="In Progress">In Progress</option>
                <option value="Final Manuscript">Final Manuscript</option>
              </select>
            </div>
          </div>
        </div>
      )}

      <TechnicalArtifactsSection
        initialRepositoryUrl={initialData?.repository_url}
        initialDemoUrl={initialData?.demo_url}
        initialSourceCodeUrl={initialData?.source_code_url}
        initialSourceCodeFilename={initialData?.source_code_filename}
        initialDiagrams={initialData?.diagrams}
        isCaseStudyOrCapstone={selectedResearchType === 'case-study' || selectedResearchType === 'capstone'}
      />

      <div className="bg-[var(--background)] p-6 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
        <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-4">
          <FileCode2 className="text-blue-600" size={20} />
          <h2 className="text-lg font-bold text-[var(--foreground)]">Submission Format</h2>
        </div>

        <input type="hidden" name="submissionFormat" value={effectiveSubmissionFormat} />

        {isTeacher ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 text-sm text-blue-900 dark:border-blue-900/40 dark:bg-blue-900/10 dark:text-blue-100">
            Teacher submissions are locked to <span className="font-semibold">PDF only</span>. Non-PDF uploads are rejected on both the client and server, and successful submissions publish immediately.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {RESEARCH_SUBMISSION_FORMAT_OPTIONS.map((option) => {
              const isSelected = submissionFormat === option.value

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSubmissionFormat(option.value)}
                  className={`rounded-xl border p-4 text-left transition-all ${isSelected
                    ? 'border-blue-500 bg-blue-50 shadow-sm dark:border-blue-400 dark:bg-blue-900/20'
                    : 'border-gray-200 hover:border-blue-300 dark:border-gray-800 dark:hover:border-blue-800'
                    }`}
                >
                  <p className="text-sm font-bold text-[var(--foreground)]">{option.label}</p>
                  <p className="mt-2 text-xs leading-relaxed text-gray-500">{option.description}</p>
                </button>
              )
            })}
          </div>
        )}

        <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-800 dark:border-blue-900/40 dark:bg-blue-900/10 dark:text-blue-200">
          Reviewers will annotate submitted snapshots only. Students continue editing in the working form and resubmit when ready.
        </div>
      </div>

      {/* Manuscript section */}
      <div className="bg-[var(--background)] p-4 sm:p-6 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-4">
          <div className="flex items-center gap-2">
            <Paperclip className="text-blue-600" size={20} />
            <h2 className="text-lg font-bold text-[var(--foreground)]">Manuscript Submission</h2>
          </div>
          {initialData?.file_url && showsPdfInput && (
            <span className="text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full border border-green-200 font-medium">
              {initialData.original_file_name || 'File already attached'}
            </span>
          )}
        </div>

        {showsPdfInput && (
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-[var(--foreground)]">
              {editId ? 'Update PDF (Leave empty to keep existing)' : 'Manuscript PDF'}
            </label>
            {initialData?.file_url && (
              <p className="text-xs text-gray-500">
                Current file: {initialData.original_file_name || 'Attached PDF'}
              </p>
            )}
            <input
              type="file"
              name="initialDocument"
              accept=".pdf"
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900/20 dark:file:text-blue-400 dark:hover:file:bg-blue-900/40 transition-all cursor-pointer border border-gray-300 dark:border-gray-700 rounded-lg"
            />
            <p className="text-xs text-gray-500">
              {isTeacher
                ? 'Required for teacher submissions. Only .pdf files are accepted.'
                : 'Use this when you want the uploaded manuscript to be reviewed as a PDF.'}
            </p>
          </div>
        )}

        {showsTextEditor && (
          <div className="space-y-5">
            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/60 p-4 dark:border-gray-700 dark:bg-gray-900/20">
              <p className="text-sm font-semibold text-[var(--foreground)]">Flexible Manuscript Editor</p>
              <p className="mt-1 text-xs text-gray-500">
                Start in chapter mode by default, or switch to a single full-document editor when the manuscript is still empty.
              </p>
            </div>
            <ResearchDocumentStructureEditor
              inputName="contentJson"
              value={documentSections}
              onChange={setDocumentSections}
            />
          </div>
        )}
      </div>

      {/* Form actions */}
      <div className="flex flex-col md:flex-row justify-end gap-4 pt-4">
        <button
          type="submit"
          onClick={() => setIsDraftMode(true)}
          className="px-8 py-4 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 rounded-xl font-bold hover:bg-gray-200 transition-all"
        >
          Save Draft
        </button>
        <SubmitButton
          onClick={() => setIsDraftMode(false)}
          className="w-full md:w-auto px-12 bg-blue-600 text-white rounded-xl py-4 font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 dark:shadow-none text-lg"
        >
          {currentId
            ? (isTeacher ? 'Publish Research' : 'Resubmit Research')
            : (isTeacher ? 'Publish Research' : 'Submit Research')}
        </SubmitButton>
      </div>
    </form>
  )
}
