import { redirect } from 'next/navigation';

// Services (marketing-site service catalog) is retired for this internal tool.
export default function AdminServicesPage() {
  redirect('/admin');
}
