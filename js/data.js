/* Halls – keys are used in URLs: reservation.html?hall=<key> */
const HALLS = {
  'bauan-grand-pavilion': {
    name: 'Bauan Grand Pavilion',
    location: 'Poblacion, Bauan, Batangas',
    capacity: 250,
    rate: 42000
  },
  'san-roque-garden-veranda': {
    name: 'San Roque Garden & Veranda',
    location: 'San Roque, Bauan, Batangas',
    capacity: 150,
    rate: 42000
  },
  'manghinao-executive-hall': {
    name: 'Manghinao Executive Function Hall',
    location: 'Manghinao, Bauan, Batangas',
    capacity: 80,
    rate: 22000
  }
};

/* Catering packages – keys are used in URLs: reservation.html?package=<key> */
const PACKAGES = {
  'executive-milestone': { name: 'Executive & Milestone', pricePerHead: 450 },
  'classic-bauan-feast': { name: 'Classic Bauan Feast', pricePerHead: 550 },
  'grand-celebration': { name: 'Grand Celebration', pricePerHead: 780 }
};

/* Promotions */
const PROMOS = {
  'first-time': { name: 'First-Time Client Promo', percent: 20 },
  'repeat': { name: 'Repeat Client Discount', percent: 10 }
};

/* Time slots */
const SLOTS = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening'
};

/* Online payment accounts */
const PAYMENT_ACCOUNTS = {
  gcash: {
    title: 'GCash Express Send',
    accountName: '[OkasyoNest GCash account name]',
    accountNumber: '[GCash number – to be supplied]',
    bankName: '',
    refPlaceholder: 'e.g., GCash Reference Number',
    qr: 'assets/images/gcash.png'
  },
  maya: {
    title: 'Maya Transfer',
    accountName: '[OkasyoNest Maya account name]',
    accountNumber: '[Maya number – to be supplied]',
    bankName: '',
    refPlaceholder: 'e.g., Maya Reference Number',
    qr: 'assets/images/maya.png'
  },
  bank: {
    title: 'Bank Transfer (BDO / BPI)',
    accountName: '[OkasyoNest bank account name]',
    accountNumber: '[Bank account number – to be supplied]',
    bankName: '[Bank name – BDO or BPI]',
    refPlaceholder: 'e.g., Bank Transfer Reference Number'
  }
};
