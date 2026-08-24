import { redirect } from 'next/navigation';

// Gallery (marketing-site images) is retired for this internal tool.
export default function AdminGalleryPage() {
  redirect('/admin');
}
