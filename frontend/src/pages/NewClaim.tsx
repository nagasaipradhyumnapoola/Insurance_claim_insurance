import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PageHeader } from '../components/Layout'
import { Alert, Button, Card, CardHeader, Field, Input, Select, Textarea } from '../components/ui'
import { IconUpload } from '../components/icons'

const BLANK = {
  patient_abha: '', patient_name: '', doctor_license: '', doctor_name: '',
  diagnosis: '', procedure: '', admission_date: '', discharge_date: '',
  claimed_amount: '', medicines: '', invoice_hash: '', policy_no: '',
}

export default function NewClaim() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState(BLANK)
  const [patients, setPatients] = useState<{ abha_id: string; name: string }[]>([])
  const [doctors, setDoctors] = useState<{ license_no: string; name: string }[]>([])
  const [policies, setPolicies] = useState<{ policy_no: string; insurer: string }[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.patients().then(setPatients).catch(() => {})
    api.doctors().then(setDoctors).catch(() => {})
    api.listPolicies().then(setPolicies).catch(() => {})
  }, [])

  const set = (k: keyof typeof BLANK) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setForm(f => ({ ...f, [k]: e.target.value }))

  // Selecting a known ABHA fills the patient name so the two can't silently disagree.
  const pickPatient = (abha: string) => {
    const p = patients.find(x => x.abha_id === abha)
    setForm(f => ({ ...f, patient_abha: abha, patient_name: p?.name ?? f.patient_name }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true); setError('')
    try {
      const claim = await api.submitClaim({
        ...form,
        claimed_amount: Number(form.claimed_amount),
        medicines: form.medicines.split(',').map(m => m.trim()).filter(Boolean),
        documents: [],
      })
      navigate(`/claims/${claim.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit the claim')
    } finally { setSaving(false) }
  }

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <PageHeader
        title="Submit a claim"
        subtitle={`Filed as ${user?.hospital_name}. Every field is verified against the national health record on submission.`}
      />

      <form onSubmit={submit}>
        <Card>
          <CardHeader icon={<IconUpload />} title="Claim details"
            subtitle="Documents are attached after submission, on the claim page." />

          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="Patient ABHA ID" hint="National health id">
              <Select value={form.patient_abha} onChange={e => pickPatient(e.target.value)} required>
                <option value="">Select a patient…</option>
                {patients.map(p => (
                  <option key={p.abha_id} value={p.abha_id}>{p.abha_id} — {p.name}</option>
                ))}
              </Select>
            </Field>

            <Field label="Patient name">
              <Input value={form.patient_name} onChange={set('patient_name')} required
                placeholder="As printed on the admission form" />
            </Field>

            <Field label="Treating doctor">
              <Select value={form.doctor_license}
                onChange={e => {
                  const d = doctors.find(x => x.license_no === e.target.value)
                  setForm(f => ({ ...f, doctor_license: e.target.value, doctor_name: d?.name ?? '' }))
                }}>
                <option value="">Select a doctor…</option>
                {doctors.map(d => (
                  <option key={d.license_no} value={d.license_no}>{d.name} — {d.license_no}</option>
                ))}
              </Select>
            </Field>

            <Field label="Policy number">
              <Select value={form.policy_no} onChange={set('policy_no')}>
                <option value="">Select a policy…</option>
                {policies.map(p => (
                  <option key={p.policy_no} value={p.policy_no}>{p.policy_no} — {p.insurer}</option>
                ))}
              </Select>
            </Field>

            <Field label="Diagnosis">
              <Input value={form.diagnosis} onChange={set('diagnosis')} required placeholder="Typhoid" />
            </Field>

            <Field label="Procedure">
              <Input value={form.procedure} onChange={set('procedure')}
                placeholder="Inpatient treatment" />
            </Field>

            <Field label="Admission date">
              <Input type="date" value={form.admission_date} onChange={set('admission_date')} required />
            </Field>

            <Field label="Discharge date">
              <Input type="date" value={form.discharge_date} onChange={set('discharge_date')} required />
            </Field>

            <Field label="Claimed amount (₹)">
              <Input type="number" min="0" step="1" value={form.claimed_amount}
                onChange={set('claimed_amount')} required placeholder="68000" />
            </Field>

            <Field label="Invoice reference" hint="Used to detect reuse across claims">
              <Input value={form.invoice_hash} onChange={set('invoice_hash')} placeholder="INV-2026-0042" />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Medicines / treatments" hint="Comma separated — checked against the diagnosis">
                <Textarea value={form.medicines} onChange={set('medicines')}
                  placeholder="ceftriaxone, paracetamol" />
              </Field>
            </div>
          </div>

          {error && <div className="px-5 pb-4"><Alert tone="danger">{error}</Alert></div>}

          <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-[--color-line-soft]">
            <p className="text-[12px] text-[--color-ink-faint]">
              On submission the claim is cross-checked against the government record and the policy.
            </p>
            <Button type="submit" size="md" loading={saving}>Submit & analyse</Button>
          </div>
        </Card>
      </form>
    </div>
  )
}
