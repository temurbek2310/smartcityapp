export type ParkingAmenity =
  | "CCTV"
  | "EV Charging"
  | "Valet"
  | "Covered"
  | "Accessible"
  | "Security"
  | "Bike Parking"
  | "Car Wash";

// When a lot fills up, expressed as a shape rather than the reference's
// eight hand-written percentages. occupancyForecast() turns it into a
// curve, so a real dataset can supply one enum per lot instead of 56
// numbers nobody can maintain.
export type PeakProfile = "morning" | "midday" | "evening" | "night";

export type Parking = {
  id: string;
  name: string;
  city: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  pricePerHour: number;
  totalSpaces: number;
  availableSpaces: number;
  workingHours: string;
  description: string;
  amenities: ParkingAmenity[];
  accent: string;

  levels: number;
  // 0 means the tariff is not offered, which is how the detail grid renders
  // a dash rather than a price.
  pricePerDay: number;
  pricePerMonth: number;
  rating: number;
  reviewCount: number;
  // Counts, not flags: the amenity grid shows "6 ta" and the advanced
  // filter needs to compare against a number.
  evChargers: number;
  accessibleSpaces: number;
  // Whether the barrier reads the plate. The booking sheet used to infer
  // this from the presence of a camera, which told people with any CCTV lot
  // that the barrier would open for them automatically.
  plateRecognition: boolean;
  // Clearance in metres; null where the lot is open-air.
  maxHeightM: number | null;
  entranceNote: string;
  paymentMethods: string[];
  peakProfile: PeakProfile;
};

export type UserProfile = {
  name: string;
  phone: string;
  // Signup always asks for one, so a profile created by this app has it.
  // Optional all the same, because a profile restored from localStorage was
  // not necessarily written by this build, and claiming a string that is not
  // there is what crashed every screen that formats a plate.
  vehiclePlate?: string;
  // Set at signup so the profile can say how long someone has been here.
  // Optional because blobs written before this existed have no value, and
  // inventing a join date would be a lie rather than a default.
  joinedAt?: string;
  premium?: boolean;
};

export type ReservationStatus = "reserved" | "active" | "completed" | "cancelled";

export type Reservation = {
  id: string;
  parkingId: string;
  userPhone: string;
  // The plate as it stood when the booking was made. Absent when the profile
  // had none to copy — the booking records that honestly instead of inventing
  // a vehicle, and the screens show «—».
  vehiclePlate?: string;
  startAt: string;
  endAt: string;
  durationHours: number;
  pricePerHour: number;
  estimatedTotal: number;
  finalTotal?: number;
  status: ReservationStatus;
  createdAt: string;
  enteredAt?: string;
  exitedAt?: string;
};

// What the app persists. V1 is parking + car routing only: a profile and the
// parking reservations made with it. Everything else (queues, service
// bookings, favorites, notifications) is archived — see docs/FUTURE_FEATURES.md.
export type SmartCityState = {
  hydrated: boolean;
  onboardingDone: boolean;
  user: UserProfile | null;
  reservations: Reservation[];
};

// Demo places (cafés, clinics, malls) offered as car-route destinations. Each
// one points at a real Parking — the place is the destination, the parking
// is what actually gets booked.
export type PlaceCategory =
  | "all"
  | "food"
  | "parking"
  | "health"
  | "shops"
  | "fun"
  | "buildings"
  | "services"
  | "tourism";

export type Place = {
  id: string;
  title: string;
  category: PlaceCategory;
  subtitle: string;
  rating: number;
  reviews: number;
  // Approximate Tashkent coordinates, to be replaced wholesale when the real
  // dataset lands.
  lat: number;
  lng: number;
  distanceKm: number;
  free?: number;
  total?: number;
  busy: number;
  address: string;
  phone: string;
  tags: string[];
  accent: string;
  parkingId?: string;
};
