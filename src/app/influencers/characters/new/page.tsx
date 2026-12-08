'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { CharacterConceptGenerator } from '@/components/character-concept-generator';

function NewCharacterPageContent() {
  const searchParams = useSearchParams();
  const influencerId = searchParams.get('influencer') || undefined;

  return (
    <CharacterConceptGenerator
      preselectedInfluencerId={influencerId}
    />
  );
}

export default function NewCharacterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      }
    >
      <NewCharacterPageContent />
    </Suspense>
  );
}
