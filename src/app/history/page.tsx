import { redirect } from 'next/navigation';

// Redirect to the merged Library page
export default function HistoryPage() {
  redirect('/library?view=generated');
}
