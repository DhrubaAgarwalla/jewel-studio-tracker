// Partners configuration
export const PARTNERS = [
  { id: 'mukul', name: 'Mukul', split: 33.34 },
  { id: 'abhishek', name: 'Abhishek', split: 33.33 },
  { id: 'manish', name: 'Manish', split: 33.33 },
];

export function getPartnerName(id) {
  const p = PARTNERS.find(p => p.id === id);
  return p ? p.name : id;
}

export function getPartnerBadgeColor(id) {
  switch (id) {
    case 'mukul': return 'violet';
    case 'abhishek': return 'cyan';
    case 'manish': return 'amber';
    default: return 'own';
  }
}
