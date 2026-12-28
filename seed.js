/* Shared constants and default clan structure */
'use strict';

const PAYMENT_METHODS = [
  ['South Africa', ['Cash', 'EFT / Bank Transfer', 'PayShap', 'Instant EFT (Ozow / Pay by Bank)', 'Capitec Pay', 'SnapScan', 'Zapper', 'FNB eWallet', 'Absa CashSend', 'Standard Bank Instant Money', 'Nedbank Send-iMali', 'Shoprite / Checkers Money Transfer', 'Debit / Credit Card (SA)']],
  ['Africa, Mobile Money & Remittance', ['M-Pesa', 'MTN MoMo', 'EcoCash', 'Airtel Money', 'Orange Money', 'InnBucks', 'OneMoney', 'Mukuru', 'Mama Money', 'Hello Paisa']],
  ['International Transfers', ['Wise', 'WorldRemit', 'Remitly', 'Western Union', 'MoneyGram', 'Sendwave', 'Ria Money Transfer', 'Xoom', 'SWIFT / International Wire', 'SEPA Transfer (Europe)', 'UK Faster Payments', 'Zelle (USA)']],
  ['Cards & Digital Wallets', ['Visa / Mastercard', 'PayPal', 'Apple Pay', 'Google Pay', 'Samsung Pay', 'Revolut', 'Cash App', 'Venmo', 'Payoneer', 'Skrill']],
  ['Other', ['Cheque', 'Debit Order / Stop Order', 'Cryptocurrency (USDT / BTC)', 'In-Kind Contribution', 'Other']]
];

const CURRENCIES = ['ZAR', 'USD', 'GBP', 'EUR', 'AUD', 'CAD', 'NZD'];
// Fallback rates: 1 unit of currency = X ZAR (refreshed live when online)
const FX_FALLBACK_TO_ZAR = { ZAR: 1, USD: 17.47, GBP: 22.77, EUR: 19.9, AUD: 11.4, CAD: 12.5, NZD: 10.3 };

const EVENT_KINDS = { bereavement: 'Bereavement', emergency: 'Emergency', celebration: 'Celebration', project: 'Clan Project', other: 'Other' };

const ROLES = {
  member: { label: 'Member', rank: 1 },
  house_rep: { label: 'House Representative', rank: 2 },
  country_admin: { label: 'Country Administrator', rank: 3 },
  clan_admin: { label: 'Clan Administrator', rank: 4 },
  super_user: { label: 'Super User', rank: 5 }
};

const DEFAULT_REGIONS = [
  { code: 'SA', name: 'South Africa', currency: 'ZAR', flag: '🇿🇦', sort: 1 },
  { code: 'UK', name: 'United Kingdom', currency: 'GBP', flag: '🇬🇧', sort: 2 },
  { code: 'ZW', name: 'Zimbabwe', currency: 'USD', flag: '🇿🇼', sort: 3 },
  { code: 'AU', name: 'Australia', currency: 'AUD', flag: '🇦🇺', sort: 4 },
  { code: 'OTHER', name: 'Other countries', currency: 'USD', flag: '🌍', sort: 5 }
];

const DEFAULT_GRAND = [
  ['julia', 'JULIA', '#22D3EE', ['julia-grace:Grace', 'julia-michael:Michael', 'julia-lucian:Lucian', 'julia-dina:Dina', 'julia-clement:Clement', 'julia-peter:Peter', 'julia-anna:Anna', 'julia-gabriel:Gabriel']],
  ['elizabeth', 'ELIZABETH', '#34D399', ['eliz-rachel:Rachel', 'eliz-job:Job', 'eliz-reginald:Reginald', 'eliz-titus:Titus', 'eliz-norah:Norah', 'eliz-stanley:Stanley']],
  ['paulos', 'PAULOS', '#F59E0B', ['paul-raymond:Raymond', 'paul-charles:Charles', 'paul-siphiwe:Siphiwe', 'paul-nomazulu:Nomazulu', 'paul-sibongile:Sibongile', 'paul-zeus:Zeus', 'paul-alexander:Alexander', 'paul-daniel:Daniel', 'paul-sihle:Sihle', 'paul-arthur:Arthur', 'paul-elida:Elida']],
  ['esther', 'ESTHER', '#A78BFA', ['esth-susan:Susan', 'esth-ruth:Ruth', 'esth-regina:Regina', 'esth-cecilia:Cecilia', 'esth-japhet:Japhet', 'esth-dade:Dade', 'esth-monica:Monica']],
  ['janet', 'JANET', '#FB7185', ['jan-thomas:Thomas', 'jan-filike:Filike', 'jan-crete:Crete', 'jan-precious:Precious']],
  ['daisy', 'DAISY', '#2DD4BF', ['daisy-beitumb:Beitumb...', 'daisy-bongani:Bongani', 'daisy-patricia:Patricia', 'daisy-junior:Junior', 'daisy-lindi:Lindi', 'daisy-sajiso:Sajiso', 'daisy-beatrice:Beatrice']],
  ['nyasha', 'NYASHA', '#60A5FA', ['nya-sengeni:Sengeni', 'nya-sophie:Sophie']]
];

const DEFAULT_EVENT = {
  title: 'Family Bereavement & Emergency Solidarity Fund',
  purpose: 'Standing together as the descendants of Charles Thatha Ncube to support our bereaved family branch with dignity, unity, and timely financial care.',
  kind: 'bereavement', pledge_per_house: 500
};

const SUPER_USER_EMAIL = 'vuselelo.dube@gmail.com';
