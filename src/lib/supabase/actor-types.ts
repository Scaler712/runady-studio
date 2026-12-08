export interface UgcActor {
  id: string;
  user_id: string;
  name: string;
  image_url: string;
  voice_provider: string | null;
  voice_id: string | null;
  voice_name: string | null;
  voice_sample_url: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export type UgcActorInsert = Omit<UgcActor, 'id' | 'created_at' | 'updated_at' | 'is_favorite'> & {
  is_favorite?: boolean;
};

export type UgcActorUpdate = Partial<Omit<UgcActor, 'id' | 'user_id' | 'created_at'>>;
