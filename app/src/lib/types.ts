export type Profile = { id: string; display_name: string; version: number };
export type Family = { id: string; name: string };
export type Member = { user_id: string; display_name: string; role: "organizer" | "member"; joined_at: string; gift_count: number; is_me: boolean };

export type Gift = {
  id: string;
  family_id: string;
  owner_id: string;
  title: string;
  url: string | null;
  image_url: string | null;
  image_path: string | null;
  retailer: string | null;
  price: number | null;
  currency: string | null;
  note: string | null;
  variant: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
};

export type Availability = "available" | "reserved" | "reserved_by_me" | "purchased_by_me";
export type FamilyGift = Omit<Gift, "family_id" | "archived_at"> & { owner_name: string; availability: Availability };

export type Reservation = {
  reservation_id: string;
  status: "reserved" | "purchased";
  occasion: Occasion;
  occasion_label: string | null;
  reserved_at: string;
  gift_id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  url: string | null;
  image_url: string | null;
  image_path: string | null;
  retailer: string | null;
  price: number | null;
  currency: string | null;
  note: string | null;
  variant: string | null;
  gift_archived: boolean;
};

export type Occasion = "craciun" | "zi_de_nastere" | "alta";

export type Invitation = {
  id: string;
  email: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
};

export type PendingInvitation = { invitation_id: string; family_id: string; family_name: string; invited_by: string | null; expires_at: string };

export type Exchange = {
  id: string;
  name: string;
  event_date: string;
  budget: number | null;
  currency: string;
  status: "draft" | "drawn";
  drawn_at: string | null;
  participant_count: number;
  i_participate: boolean;
  i_revealed: boolean;
  participant_names: string[];
};

export type Removal = { id: string; removed_user_ids: string[]; created_at: string; undone_at: string | null };

export type Section = "lista" | "familia" | "rezervari" | "secret-santa" | "acces";
