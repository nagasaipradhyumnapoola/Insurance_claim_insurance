import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { date } from '../lib/format'
import { PageHeader } from '../components/Layout'
import { GovPanel } from '../components/panels'
import { Badge, Card, CardHeader, Input, Skeleton, Tabs } from '../components/ui'
import { IconGov, IconSearch } from '../components/icons'
import type { GovSnapshot } from '../lib/types'

type Tab = 'patients' | 'doctors' | 'hospitals'

export default function Registry() {
  const [tab, setTab] = useState<Tab>('patients')
  const [patients, setPatients] = useState<{ abha_id: string; name: string; gender: string; dob: string }[]>([])
  const [doctors, setDoctors] = useState<{ license_no: string; name: string; specialty: string; active: boolean }[]>([])
  const [hospitals, setHospitals] = useState<{ name: string; city: string; registered: boolean; network: boolean }[]>([])
  const [snapshot, setSnapshot] = useState<GovSnapshot | null>(null)
  const [abha, setAbha] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.patients(), api.doctors(), api.hospitals()])
      .then(([p, d, h]) => { setPatients(p); setDoctors(d); setHospitals(h) })
      .finally(() => setLoading(false))
  }, [])

  const fetchConsent = async (id: string) => {
    setAbha(id)
    try { setSnapshot(await api.consent(id)) } catch { setSnapshot(null) }
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader
        title="Government Registry"
        subtitle="Mock ABDM / ABHA. This is the ground truth every claim is measured against — a real deployment swaps this module for the national APIs."
      />

      <div className="grid lg:grid-cols-[1fr_420px] gap-4">
        <Card>
          <CardHeader icon={<IconGov />} title="National registries"
            subtitle="Patients, licensed doctors and registered providers" />
          <div className="px-5"><Tabs<Tab> active={tab} onChange={setTab} tabs={[
            { id: 'patients', label: 'Patients', count: patients.length },
            { id: 'doctors', label: 'Doctors', count: doctors.length },
            { id: 'hospitals', label: 'Hospitals', count: hospitals.length },
          ]} /></div>

          {loading ? (
            <div className="p-5 space-y-2">{Array.from({ length: 4 }).map((_, i) =>
              <Skeleton key={i} className="h-12" />)}</div>
          ) : (
            <div className="divide-y divide-[--color-line-soft]">
              {tab === 'patients' && patients.map(p => (
                <button key={p.abha_id} onClick={() => fetchConsent(p.abha_id)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3
                    text-left hover:bg-white/[.025] transition-colors">
                  <div>
                    <div className="text-[13.5px] font-medium">{p.name}</div>
                    <div className="text-[11.5px] font-mono text-[--color-ink-faint]">{p.abha_id}</div>
                  </div>
                  <div className="text-[12px] text-[--color-ink-faint]">
                    {p.gender} · born {date(p.dob)}
                  </div>
                </button>
              ))}

              {tab === 'doctors' && doctors.map(d => (
                <div key={d.license_no} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <div className="text-[13.5px] font-medium">Dr {d.name}</div>
                    <div className="text-[11.5px] font-mono text-[--color-ink-faint]">
                      {d.license_no} · {d.specialty}
                    </div>
                  </div>
                  <Badge tone={d.active ? 'success' : 'danger'}>
                    {d.active ? 'Licence active' : 'Licence revoked'}
                  </Badge>
                </div>
              ))}

              {tab === 'hospitals' && hospitals.map(h => (
                <div key={h.name} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <div className="text-[13.5px] font-medium">{h.name}</div>
                    <div className="text-[11.5px] text-[--color-ink-faint]">{h.city}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <Badge tone={h.registered ? 'success' : 'danger'}>
                      {h.registered ? 'Registered' : 'Unregistered'}
                    </Badge>
                    {h.network && <Badge tone="accent">In network</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Consent-gated lookup"
              subtitle="Fetch a patient's full health record" />
            <div className="p-5">
              <div className="relative">
                <IconSearch size={15}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[--color-ink-faint]" />
                <Input value={abha} onChange={e => setAbha(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && fetchConsent(abha)}
                  placeholder="ABHA-11-1111-1111" className="pl-8" />
              </div>
              <p className="text-[11.5px] text-[--color-ink-faint] mt-2">
                Or select a patient from the registry to load their record.
              </p>
            </div>
          </Card>

          {snapshot && <GovPanel snapshot={snapshot} />}
        </div>
      </div>
    </div>
  )
}
