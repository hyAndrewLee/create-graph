export const title = 'Moonfern Market';
export const scenes = [
  {
    id: 'overview', seconds: 3,
    title: 'One order across three domains',
    caption: 'Checkout, card authorization, and fulfilment in a fictional order platform.',
  },
  {
    id: 'scopes-folded', seconds: 2,
    region: 'payments', fold: ['authorize', 'card-service'],
    title: 'See the service boundary',
    caption: 'Payment intake hands a leased request to Card authorization.',
  },
  {
    id: 'scopes-open', seconds: 3,
    region: 'card-service',
    title: 'Open the authorization scope',
    caption: 'Inspect the processor calls, ledger write, and decline queue.',
  },
  {
    id: 'payment-retry', seconds: 4,
    region: 'authorize', scenario: 'retry-card',
    title: 'Retry with the same authorization key',
    caption: 'A first timeout leads to a 15-second wait, then a second call to Juniper Pay.',
  },
  {
    id: 'alternate-carrier', seconds: 3,
    region: 'delivery', scenario: 'backup-label',
    title: 'Switch carriers when coverage is missing',
    caption: 'Cloudpost books the label and the customer still receives tracking.',
  },
];
