import { FreshForm } from '@/components/fresh-form';
import { IouForm } from '@/components/iou-form';

export default function NewIouPage() {
  return <FreshForm><IouForm kind="lent" /></FreshForm>;
}
