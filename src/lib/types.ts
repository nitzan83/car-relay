export type Lang = "he" | "en";

export type Direction = "north_to_south" | "south_to_north";

export type TripStatus = "open" | "matched" | "closed";

export type Flexibility = "exact" | "flex12" | "flex35" | "open";

export type Transmission = "automatic" | "manual" | "any";

export type CarClass = "4x4" | "suv" | "any";

export type DepositPref = "split" | "one_pays" | "discuss";

export type TripRecord = {
  id: string;
  direction: Direction;
  pickupHubs: string[];
  dropoffHubs: string[];
  startDate: string;
  endDate: string;
  tripLengthDays: number;
  flexibility: Flexibility;
  transmission: Transmission;
  carClass: CarClass;
  crossBorder: boolean;
  targetUsd: number | null;
  maxUsd: number | null;
  names: string;
  partySize: number;
  driverAges: string;
  languages: string[];
  depositPref: DepositPref;
  notes: string;
  whatsapp: string;
  telegram: string | null;
  email: string | null;
  status: TripStatus;
  isSeed: boolean;
  editToken: string;
  createdAt: string;
  updatedAt: string;
};

export type PublicTrip = Omit<TripRecord, "editToken">;

export type TripInput = {
  direction: Direction;
  pickupHubs: string[];
  dropoffHubs: string[];
  startDate: string;
  endDate: string;
  tripLengthDays: number;
  flexibility: Flexibility;
  transmission: Transmission;
  carClass: CarClass;
  crossBorder: boolean;
  targetUsd: number | null;
  maxUsd: number | null;
  names: string;
  partySize: number;
  driverAges: string;
  languages: string[];
  depositPref: DepositPref;
  notes: string;
  whatsapp: string;
  telegram: string | null;
  email: string | null;
};

export type ScoreBreakdown = {
  dateScore: number;
  dateGapDays: number;
  combinedFlexDays: number;
  handoffScore: number;
  handoffHubs: string[];
  fullLoop: boolean;
  loopHubs: string[];
  vehicleScore: number;
  classCompatible: boolean;
  transmissionCompatible: boolean;
  crossBorderCompatible: boolean;
  budgetScore: number;
  budgetFit: "strong" | "ok" | "loose" | "unknown";
};

export type MatchResult = {
  tripA: PublicTrip;
  tripB: PublicTrip;
  score: number;
  breakdown: ScoreBreakdown;
  estimatedSavingsUsd: { min: number; max: number };
};

export type CorridorId =
  | "all"
  | "bariloche-calafate"
  | "montt-balmaceda"
  | "calafate-ushuaia";
