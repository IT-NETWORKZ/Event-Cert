// Numeric values are sent to / received from the API. Change if your enums differ.
export const TEMPLATE_TYPES = [
  { value: 1, label: 'Utility' },
  { value: 2, label: 'Marketing' },
];

export const SEND_TYPES = [
  { value: 1, label: 'Only Text' },
  { value: 2, label: 'Text + Image' },
  { value: 3, label: 'Text + Video' },
  { value: 4, label: 'Text + Document' },
  { value: 5, label: 'Text + Button + Image' },
  { value: 6, label: 'Text + Button + Video' },
];

// Only EventCert is available. value 4 is sent as templateAdminId.
// Replace with a real admins API later; value is sent as templateAdminId
export const ADMINS = [
  { value: 1, label: 'EventCert' },
  { value: 2, label: 'certwala' }
  
 
];