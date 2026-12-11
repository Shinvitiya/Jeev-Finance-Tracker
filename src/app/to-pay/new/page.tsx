import { FreshForm } from '@/components/fresh-form';
import { IouForm } from '@/components/iou-form';

export default function NewToPayPage() {
  return <FreshForm><IouForm kind="borrowed" /></FreshForm>;
}
