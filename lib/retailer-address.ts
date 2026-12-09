export interface IndianStateOption {
  name: string;
  code: string;
}

export const INDIAN_STATES: IndianStateOption[] = [
  { name: 'Andaman and Nicobar Islands', code: '35' },
  { name: 'Andhra Pradesh', code: '37' },
  { name: 'Arunachal Pradesh', code: '12' },
  { name: 'Assam', code: '18' },
  { name: 'Bihar', code: '10' },
  { name: 'Chandigarh', code: '04' },
  { name: 'Chhattisgarh', code: '22' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', code: '26' },
  { name: 'Delhi', code: '07' },
  { name: 'Goa', code: '30' },
  { name: 'Gujarat', code: '24' },
  { name: 'Haryana', code: '06' },
  { name: 'Himachal Pradesh', code: '02' },
  { name: 'Jammu and Kashmir', code: '01' },
  { name: 'Jharkhand', code: '20' },
  { name: 'Karnataka', code: '29' },
  { name: 'Kerala', code: '32' },
  { name: 'Ladakh', code: '38' },
  { name: 'Lakshadweep', code: '31' },
  { name: 'Madhya Pradesh', code: '23' },
  { name: 'Maharashtra', code: '27' },
  { name: 'Manipur', code: '14' },
  { name: 'Meghalaya', code: '17' },
  { name: 'Mizoram', code: '15' },
  { name: 'Nagaland', code: '13' },
  { name: 'Odisha', code: '21' },
  { name: 'Puducherry', code: '34' },
  { name: 'Punjab', code: '03' },
  { name: 'Rajasthan', code: '08' },
  { name: 'Sikkim', code: '11' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Telangana', code: '36' },
  { name: 'Tripura', code: '16' },
  { name: 'Uttar Pradesh', code: '09' },
  { name: 'Uttarakhand', code: '05' },
  { name: 'West Bengal', code: '19' },
  { name: 'Other', code: '99' },
];

export function findStateCode(stateName: string): string {
  const normalized = stateName.trim().toLowerCase();
  if (!normalized) return '';
  const match = INDIAN_STATES.find((s) => s.name.toLowerCase() === normalized);
  return match?.code ?? '';
}

/**
 * Finds an Indian state named inside a free-text address (longest name first).
 */
export function detectStateFromAddress(address: string): { state: string; stateCode: string } {
  const text = address.toLowerCase();
  const match = [...INDIAN_STATES]
    .filter((s) => s.code !== '99')
    .sort((a, b) => b.name.length - a.name.length)
    .find((s) => text.includes(s.name.toLowerCase()));
  return match ? { state: match.name, stateCode: match.code } : { state: 'Other', stateCode: '99' };
}

export interface AddressParts {
  street?: string | null;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  stateCode?: string | null;
  pincode?: string | null;
  landmark?: string | null;
}

/**
 * Formats an address object into a single readable line without duplicating
 * state or pincode if already embedded in `street` (e.g. from legacy signup).
 */
export function formatRetailerAddressLine(address: AddressParts | null | undefined): string {
  if (!address) return '';

  const parts = [address.street, address.area, address.city]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));

  const joinedSoFar = parts.join(', ').toLowerCase();
  const state = address.state?.trim();
  const pincode = address.pincode?.trim();

  if (state && state.toLowerCase() !== 'other' && !joinedSoFar.includes(state.toLowerCase())) {
    parts.push(state);
  }
  if (pincode && !joinedSoFar.includes(pincode.toLowerCase())) {
    parts.push(pincode);
  }

  return parts.join(', ');
}
