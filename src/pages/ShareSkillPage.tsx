import { Info } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { ImageUploader } from '@/components/share/ImageUploader'
import { TypePicker } from '@/components/share/inputs'
import { CantEdit, KindTabs, Section, ShareGate, ShareSkeleton, Submitted, toDraftImages } from '@/components/share/parts'
import { SkillCard } from '@/components/skill/SkillCard'
import { Button } from '@/components/ui/Button'
import { Field, inputClass } from '@/components/ui/Field'
import { Page } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { ApiError, type CreatorProfile, type DraftImage, type PromptType, type Skill, type SkillSubmission } from '@/lib/api'
import { LIMITS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { useSubmitSkill } from '@/lib/hooks/mutations'
import { useMySkills } from '@/lib/hooks/queries'
import { slugify } from '@/lib/prompt-utils'
import { type FieldErrors, fieldErrors, skillDraftSchema } from '@/lib/validation'

interface DraftState {
  name: string
  type: PromptType | ''
  whatItDoes: string
  body: string
  command: string
  requirements: string
  images: DraftImage[]
}

const EMPTY: DraftState = { name: '', type: '', whatItDoes: '', body: '', command: '', requirements: '', images: [] }

const FIELD_ORDER = ['name', 'body', 'type', 'whatItDoes', 'command', 'requirements', 'images']

const fromSubmission = (s: SkillSubmission): DraftState => ({
  name: s.name,
  type: s.type,
  whatItDoes: s.whatItDoes,
  body: s.body,
  command: s.command ?? '',
  requirements: s.requirements ?? '',
  images: toDraftImages(s.images),
})

export default function ShareSkillPage() {
  const { id: editingId } = useParams()
  return (
    <ShareGate kind="skill">
      {(profile) => (editingId ? <EditLoader id={editingId} profile={profile} /> : <ShareForm profile={profile} />)}
    </ShareGate>
  )
}

function EditLoader({ id, profile }: { id: string; profile: CreatorProfile }) {
  const mine = useMySkills()
  if (mine.isPending) return <ShareSkeleton />
  const submission = mine.data?.find((s) => s.id === id)
  if (!submission || submission.status === 'published') return <CantEdit kind="skill" />
  return <ShareForm key={id} profile={profile} editing={submission} />
}

function ShareForm({ profile, editing }: { profile: CreatorProfile; editing?: SkillSubmission }) {
  const [draft, setDraft] = useState<DraftState>(() => (editing ? fromSubmission(editing) : EMPTY))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [done, setDone] = useState<SkillSubmission | null>(null)
  const submit = useSubmitSkill(editing?.id)
  const toast = useToast()
  const formRef = useRef<HTMLFormElement>(null)

  const set = <K extends keyof DraftState>(key: K, value: DraftState[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const preview: Skill = useMemo(
    () => ({
      id: 'preview',
      slug: slugify(draft.name || 'preview'),
      name: draft.name.trim(),
      type: draft.type || 'other',
      whatItDoes: draft.whatItDoes || 'What it does will appear here.',
      images: draft.images,
      command: draft.command.trim() || undefined,
      author: { handle: profile.handle, displayName: profile.displayName },
      publishedAt: new Date().toISOString(),
      stats: { impressions: 0, used: 0 },
    }),
    [draft, profile],
  )

  useEffect(() => {
    if (done) window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [done])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = skillDraftSchema.safeParse(draft)
    if (!parsed.success) {
      const next = fieldErrors(parsed.error)
      setErrors(next)
      const first = FIELD_ORDER.find((key) => next[key])
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    submit.mutate(parsed.data, {
      onSuccess: (submission) => setDone(submission),
      onError: (error) => {
        // The server names the field when it can (e.g. a duplicate): show it under that field too.
        const fields = error instanceof ApiError ? error.fields : undefined
        if (fields) setErrors((prev) => ({ ...prev, ...fields }))
        toast({
          title: "Couldn't submit your skill",
          description:
            (fields && Object.values(fields)[0]) ||
            (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'),
          tone: 'error',
        })
      },
    })
  }

  if (done)
    return (
      <Submitted
        kind="skill"
        edited={Boolean(editing)}
        card={<SkillCard skill={done} inert />}
        onAnother={() => {
          setDraft(EMPTY)
          setDone(null)
        }}
      />
    )

  return (
    <Page className="mx-auto max-w-[1180px] px-1 pb-10 pt-2">
      <title>{editing ? 'Edit your skill' : 'Share a skill'} · Underrated Prompts</title>
      <div className="mb-8">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{editing ? 'Edit your skill' : 'Share a skill'}</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
          Instructions that teach an AI agent a whole job: a SKILL.md, what it does, and how to install it. Every skill is reviewed before it goes live.
        </p>
        {!editing && <KindTabs kind="skill" />}
        {editing?.status === 'rejected' && editing.rejectReason && (
          <p className="mt-4 inline-flex items-start gap-2 rounded-xl bg-danger/10 px-4 py-3 text-[14px] text-danger-2">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> Last review: {editing.rejectReason}
          </p>
        )}
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] xl:gap-14">
        <form ref={formRef} onSubmit={onSubmit} noValidate className="min-w-0 space-y-9">
          <Section number={1} title="The skill">
            <div data-field="name">
              <Field label="Name" htmlFor="name" error={errors.name} counter={{ value: draft.name.length, max: LIMITS.skill.name.max }}>
                <input id="name" value={draft.name} onChange={(e) => set('name', e.target.value)} aria-invalid={Boolean(errors.name)} className={cn(inputClass, 'h-11')} placeholder="release-notes" />
              </Field>
            </div>
            <div data-field="body">
              <Field
                label="SKILL.md"
                htmlFor="body"
                error={errors.body}
                counter={{ value: draft.body.length, max: LIMITS.skill.body.max }}
                hint="All of it, as agents read it. Only share what you wrote yourself, or may share."
              >
                <textarea
                  id="body"
                  value={draft.body}
                  onChange={(e) => set('body', e.target.value)}
                  rows={12}
                  aria-invalid={Boolean(errors.body)}
                  className={cn(inputClass, 'min-h-[260px] resize-y py-3 font-mono text-[13.5px] leading-relaxed')}
                  placeholder={'---\nname: release-notes\ndescription: …\n---\n\n# Release notes'}
                />
              </Field>
            </div>
          </Section>

          <Section number={2} title="What it does">
            <div data-field="type">
              <Field label="Type" error={errors.type}>
                <TypePicker label="What is this skill for?" value={draft.type} onChange={(t) => set('type', t)} invalid={Boolean(errors.type)} />
              </Field>
            </div>
            <div data-field="whatItDoes">
              <Field label="In one sentence, what does it do?" htmlFor="whatItDoes" error={errors.whatItDoes} counter={{ value: draft.whatItDoes.length, max: LIMITS.whatItDoes }}>
                <input id="whatItDoes" value={draft.whatItDoes} onChange={(e) => set('whatItDoes', e.target.value)} aria-invalid={Boolean(errors.whatItDoes)} className={cn(inputClass, 'h-11')} placeholder="Turns merged pull requests into release notes people read." />
              </Field>
            </div>
          </Section>

          <Section number={3} title="How to install it">
            <div data-field="command">
              <Field
                label="Install command"
                htmlFor="command"
                optional
                error={errors.command}
                counter={{ value: draft.command.length, max: LIMITS.skill.command }}
                hint="Without one, its page says how to save the SKILL.md by hand."
              >
                <textarea
                  id="command"
                  value={draft.command}
                  onChange={(e) => set('command', e.target.value)}
                  rows={2}
                  aria-invalid={Boolean(errors.command)}
                  className={cn(inputClass, 'resize-none py-2.5 font-mono text-[13px] leading-relaxed')}
                  placeholder="npx skills add you/skills --skill release-notes"
                />
              </Field>
            </div>
            <div data-field="requirements">
              <Field label="What it needs" htmlFor="requirements" optional error={errors.requirements} counter={{ value: draft.requirements.length, max: LIMITS.skill.requirements }}>
                <input id="requirements" value={draft.requirements} onChange={(e) => set('requirements', e.target.value)} aria-invalid={Boolean(errors.requirements)} className={cn(inputClass, 'h-11')} placeholder="Git, and the GitHub CLI signed in" />
              </Field>
            </div>
          </Section>

          <Section number={4} title="Show the result">
            <div data-field="images">
              <Field
                label="Example images"
                optional
                error={errors.images}
                counter={{ value: draft.images.length, max: LIMITS.images }}
                hint="What it made, up to 4; the first one is the cover. They are shrunk and converted to WebP in your browser; location data is removed."
              >
                <ImageUploader value={draft.images} onChange={(imgs) => set('images', imgs)} />
              </Field>
            </div>
          </Section>

          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
            <Button type="submit" variant="primary" size="lg" loading={submit.isPending}>
              {editing ? 'Resubmit for review' : 'Submit for review'}
            </Button>
            <p className="text-[13px] text-muted">Reviewed by a person, usually within a day.</p>
          </div>
        </form>

        <aside aria-label="Card preview" className="hidden lg:block">
          <div className="sticky top-[84px]">
            <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">Live preview</p>
            <SkillCard skill={preview} inert />
            <p className="mt-3 text-[12.5px] leading-relaxed text-muted">This is how your card will look in the grid.</p>
          </div>
        </aside>
      </div>
    </Page>
  )
}
