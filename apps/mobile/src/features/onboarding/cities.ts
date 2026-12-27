export interface CityOption {
  name: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
}

/**
 * Quick-pick cities across India and major global hubs.
 * Users can also enter ANY city name manually per owner decision (multi-city launch).
 */
export const POPULAR_CITIES: CityOption[] = [
  { name: 'Bengaluru', region: 'Karnataka', country: 'India', lat: 12.9716, lng: 77.5946 },
  { name: 'Mumbai', region: 'Maharashtra', country: 'India', lat: 19.076, lng: 72.8777 },
  { name: 'Delhi', region: 'NCR', country: 'India', lat: 28.6139, lng: 77.209 },
  { name: 'Hyderabad', region: 'Telangana', country: 'India', lat: 17.385, lng: 78.4867 },
  { name: 'Pune', region: 'Maharashtra', country: 'India', lat: 18.5204, lng: 73.8567 },
  { name: 'Chennai', region: 'Tamil Nadu', country: 'India', lat: 13.0827, lng: 80.2707 },
  { name: 'Kochi', region: 'Kerala', country: 'India', lat: 9.9312, lng: 76.2673 },
  { name: 'Goa', region: 'Goa', country: 'India', lat: 15.2993, lng: 74.124 },
  { name: 'Kolkata', region: 'West Bengal', country: 'India', lat: 22.5726, lng: 88.3639 },
  { name: 'Jaipur', region: 'Rajasthan', country: 'India', lat: 26.9124, lng: 75.7873 },
  { name: 'London', region: 'England', country: 'United Kingdom', lat: 51.5072, lng: -0.1276 },
  { name: 'Singapore', region: 'Central', country: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { name: 'Dubai', region: 'Dubai', country: 'UAE', lat: 25.2048, lng: 55.2708 },
  { name: 'New York', region: 'NY', country: 'USA', lat: 40.7128, lng: -74.006 },
];

export interface SuggestedPerson {
  id: string;
  name: string;
  username: string;
  city: string;
  bio: string;
  sharedInterestCount: number;
}

/**
 * Preview suggestions shown only when running without a live Supabase connection.
 */
export const PREVIEW_SUGGESTED_PEOPLE: SuggestedPerson[] = [
  {
    id: 'preview-1',
    name: 'Aanya Rao',
    username: 'aanya_explores',
    city: 'Bengaluru',
    bio: 'Weekend trails, specialty coffee, and sunrise photo walks.',
    sharedInterestCount: 3,
  },
  {
    id: 'preview-2',
    name: 'Kabir Mehta',
    username: 'kabir_trips',
    city: 'Mumbai',
    bio: 'Organizing small-group coastal drives and street food crawls.',
    sharedInterestCount: 2,
  },
  {
    id: 'preview-3',
    name: 'Diya Nair',
    username: 'diya_creates',
    city: 'Kochi',
    bio: 'Pottery jams, indie gigs, and relaxed cafe mornings.',
    sharedInterestCount: 2,
  },
  {
    id: 'preview-4',
    name: 'Rohan Iyer',
    username: 'rohan_runs',
    city: 'Pune',
    bio: '5K run clubs and post-run dosa hangouts.',
    sharedInterestCount: 1,
  },
];
