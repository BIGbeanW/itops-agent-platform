import { ArrowLeft } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';

/** 从告警卡片进入关联页面时，给出回到告警列表的入口。 */
export default function BackToAlerts() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  if (!params.get('alertId')) return null;

  const goBack = () => {
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
      return;
    }
    navigate('/alerts');
  };

  return (
    <button
      type="button"
      onClick={goBack}
      className="inline-flex items-center gap-1.5 mb-3 text-sm text-text-secondary hover:text-text-primary transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      返回告警
    </button>
  );
}
