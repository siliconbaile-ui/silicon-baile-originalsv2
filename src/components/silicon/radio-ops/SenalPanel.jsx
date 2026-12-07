import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import SenalLayers from '@/components/silicon/radio-ops/SenalLayers';
import SenalEstado from '@/components/silicon/radio-ops/SenalEstado';
import SenalForm from '@/components/silicon/radio-ops/SenalForm';

export default function SenalPanel({ data }) {
  if (data.forbidden) return <OpsForbidden />;
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
    <div className="grid content-start gap-4"><SenalEstado senal={data.senal} /><SenalLayers senal={data.senal} /></div>
    <SenalForm key={data.senal?.updated_date ?? 'nueva'} senal={data.senal} />
  </div>;
}