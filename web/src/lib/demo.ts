// In-browser demo server: the whole app works with realistic sample data and no backend.
// Mirrors the Spring Boot API closely enough to try every screen. Data resets when the page reloads.

type Row = Record<string, any> & { id: number };
type DB = Record<string, Row[]>;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayOffset = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const dtOffset = (days: number, hour = 10, min = 0) => {
  const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, min, 0, 0);
  return `${iso(d)}T${pad(hour)}:${pad(min)}:00`;
};
const nowIso = () => new Date().toISOString();
let seq = 1000;
const nextId = () => ++seq;

let db: DB | null = null;
let me: Row | null = null;

const USERS = [
  { key: 'admin', firstName: 'Grace', lastName: 'Holloway', role: 'ADMIN' },
  { key: 'manager', firstName: 'Marcus', lastName: 'Reed', role: 'MANAGER' },
  { key: 'guard', firstName: 'Luis', lastName: 'Ortega', role: 'SECURITY' },
  { key: 'vendor', firstName: 'Pat', lastName: 'Kowalski', role: 'VENDOR' },
  { key: 'owner', firstName: 'Diane', lastName: 'Whitaker', role: 'OWNER' },
  { key: 'resident', firstName: 'Jordan', lastName: 'Miller', role: 'RESIDENT' },
];

const community = {
  id: 1, name: 'Maple Ridge Community', type: 'MIXED', addressLine: '100 Maple Ridge Pkwy', city: 'Austin', state: 'TX',
  zip: '78701', timezone: 'America/Chicago', primaryColor: '#2F5BEA', contactEmail: 'office@mapleridge.example',
  contactPhone: '(512) 555-0100', inviteCode: 'MAPLE2026', defaultDuesCents: 28500, duesDayOfMonth: 1, enabledModules: '',
  maxVehiclesPerUnit: 3, visitorParkingMaxHours: 72, visitorParkingMaxPassesPerMonth: 10, parkingViolationFineCents: 5000,
  votePerUnit: true,
};

function seed(): DB {
  const d: DB = {};
  const add = (col: string, row: Record<string, any>) => {
    const r = { id: nextId(), communityId: 1, createdAt: nowIso(), ...row } as Row;
    (d[col] ??= []).push(r);
    return r;
  };
  // units
  const units: Row[] = [];
  ['Bldg A', 'Bldg B', 'Bldg C'].forEach((b) => {
    for (let i = 1; i <= 12; i++) {
      units.push(add('units', { building: b, number: String(100 * (Math.floor((i - 1) / 4) + 1) + ((i - 1) % 4) + 1),
        unitType: 'CONDO', bedrooms: 2, occupancy: i % 5 === 0 ? 'RENTED' : 'OWNER_OCCUPIED', voteWeight: 1, shortStay: false }));
    }
  });
  for (let i = 1; i <= 12; i++) units.push(add('units', { building: '', number: `${200 + i} Maple Ln`, unitType: 'TOWNHOME', bedrooms: 3, occupancy: 'OWNER_OCCUPIED', voteWeight: 1, shortStay: false }));
  const s1 = add('units', { building: 'Clubhouse', number: 'Guest Suite 1', unitType: 'APARTMENT', shortStay: true, nightlyRateCents: 12900, cleaningFeeCents: 4500, maxGuests: 4, lodgingTaxBps: 1500, occupancy: 'VACANT' });
  const s2 = add('units', { building: 'Clubhouse', number: 'Guest Suite 2', unitType: 'APARTMENT', shortStay: true, nightlyRateCents: 14900, cleaningFeeCents: 4500, maxGuests: 6, lodgingTaxBps: 1500, occupancy: 'VACANT' });
  const home = units[0];
  // people
  const people: Row[] = USERS.map((u) => add('users', {
    email: `${u.key}@demo.communitynest.app`, firstName: u.firstName, lastName: u.lastName, role: u.role, active: true,
    unitId: u.key === 'resident' ? home.id : null, residentType: u.key === 'resident' ? 'OWNER' : null,
    phone: '(512) 555-01' + (20 + u.key.length), directoryOptIn: true, notifyEmail: true, notifyPush: true, notifySms: false,
  }));
  const owner = people.find((p) => p.role === 'OWNER')!;
  const vendorUser = people.find((p) => p.role === 'VENDOR')!;
  const resident = people.find((p) => p.role === 'RESIDENT')!;
  const admin = people[0];
  const first = ['Ava', 'Liam', 'Sophia', 'Noah', 'Mia', 'Ethan', 'Emma', 'Lucas', 'Olivia', 'Mason', 'Chloe', 'James', 'Harper', 'Benjamin', 'Ella', 'Henry', 'Aria', 'Daniel', 'Zoe', 'Samuel'];
  const last = ['Johnson', 'Garcia', 'Patel', 'Nguyen', 'Smith', 'Brown', 'Davis', 'Martinez', 'Lee', 'Wilson', 'Anderson', 'Thomas', 'Moore', 'Clark', 'Lewis', 'Young', 'Walker', 'Hall', 'Allen', 'King'];
  units.slice(1).forEach((u, i) => {
    add('users', { email: `resident${i + 1}@demo.communitynest.app`, firstName: first[(i + 1) % 20], lastName: last[((i + 1) * 7) % 20],
      role: 'RESIDENT', unitId: u.id, active: true, residentType: u.occupancy === 'RENTED' ? 'TENANT' : 'OWNER',
      phone: `(512) 555-${pad(1000 + i * 13, 4).slice(-4)}`, directoryOptIn: i % 4 !== 0 });
    if (u.occupancy === 'RENTED') u.ownerUserId = owner.id;
  });
  // leasing
  const rentedUnits = units.filter((u) => u.occupancy === 'RENTED');
  rentedUnits.forEach((u, i) => add('leases', {
    unitId: u.id, tenantNames: ['Ethan & Chloe Nguyen', 'Sam Rivera', 'Priya Shah', 'Tom & Ana Lopez', 'Kai Morgan', 'Ben Carter', 'Lena Fischer'][i % 7],
    startDate: dayOffset(-300 + i * 40), endDate: dayOffset(65 + i * 40), rentCents: 185000 + i * 5000, depositCents: 185000,
    rentDueDay: 1, lateFeeCents: 7500, graceDays: 5, status: i === 1 ? 'NOTICE_GIVEN' : 'ACTIVE', autoRenew: i % 2 === 0,
    renewalTermMonths: 12, renewalNoticeDays: 60, signatureStatus: 'SIGNED',
  }));
  add('applications', { unitId: rentedUnits[1].id, applicantName: 'Michelle Tran', email: 'm.tran@example.com', phone: '(737) 555-0199', desiredMoveIn: dayOffset(30), monthlyIncomeCents: 760000, employer: 'Dell Technologies', occupants: 2, pets: true, screeningConsent: true, screeningStatus: 'COMPLETED', screeningScore: 742, screeningProvider: 'SmartMove', decision: 'PENDING', ownerUserId: admin.id });
  add('applications', { unitId: rentedUnits[1].id, applicantName: 'Robert Hayes', email: 'rhayes@example.com', desiredMoveIn: dayOffset(45), monthlyIncomeCents: 520000, employer: 'Self-employed', occupants: 1, pets: false, screeningConsent: true, screeningStatus: 'REQUESTED', screeningProvider: 'SmartMove', decision: 'PENDING', ownerUserId: admin.id });
  add('move-checklists', { unitId: rentedUnits[1].id, type: 'MOVE_OUT', scheduledDate: dayOffset(20), itemsJson: JSON.stringify([
    { label: 'Written notice received', done: true }, { label: 'Forwarding address collected', done: true },
    { label: 'Move-out inspection completed with photos', done: false }, { label: 'All keys / fobs / remotes returned', done: false },
    { label: 'Vehicles and parking permits deactivated', done: false }, { label: 'Deposit itemization sent', done: false }]) });
  // vendors
  const plumber = add('vendors', { name: 'Lone Star Plumbing Co.', trade: 'PLUMBING', contactName: 'Pat Kowalski', phone: '(512) 555-0131', email: 'dispatch@lonestarplumbing.example', userId: vendorUser.id, insuranceExpiry: dayOffset(240), w9OnFile: true, ratingAvg: 4.8, active: true });
  const green = add('vendors', { name: 'GreenScape Landscaping', trade: 'LANDSCAPING', phone: '(512) 555-0177', insuranceExpiry: dayOffset(120), w9OnFile: true, ratingAvg: 4.5, active: true });
  add('vendors', { name: 'Capital HVAC Services', trade: 'HVAC', phone: '(512) 555-0188', insuranceExpiry: dayOffset(20), w9OnFile: false, ratingAvg: 4.2, active: true });
  add('vendors', { name: 'Hill Country Towing', trade: 'TOWING', phone: '(512) 555-0109', insuranceExpiry: dayOffset(300), w9OnFile: true, ratingAvg: 4.0, active: true });
  // requests
  const req = (o: Record<string, any>) => add('requests', { status: 'OPEN', priority: 'NORMAL', category: 'OTHER', costCents: 0, ...o });
  req({ ownerUserId: resident.id, unitId: home.id, title: 'Kitchen sink leaking under cabinet', category: 'PLUMBING', priority: 'HIGH', status: 'ASSIGNED', vendorId: plumber.id, vendorUserId: vendorUser.id, location: 'Bldg A 101 – kitchen', scheduledFor: dtOffset(1, 9), permissionToEnter: true });
  req({ ownerUserId: admin.id, title: 'Pool gate latch not closing', category: 'COMMON_AREA', priority: 'EMERGENCY', location: 'Resort pool – north gate' });
  req({ ownerUserId: admin.id, title: 'Sprinkler head broken near Bldg B', category: 'LANDSCAPING', status: 'IN_PROGRESS', vendorId: green.id, location: 'Bldg B lawn' });
  req({ ownerUserId: resident.id, unitId: home.id, title: 'Hallway light flickering', category: 'ELECTRICAL', priority: 'LOW', status: 'RESOLVED', rating: 5 });
  req({ ownerUserId: admin.id, title: 'AC not cooling in clubhouse', category: 'HVAC', priority: 'HIGH', location: 'Clubhouse' });
  req({ ownerUserId: admin.id, title: 'Ants in Bldg C stairwell', category: 'PEST', location: 'Bldg C' });
  req({ ownerUserId: admin.id, title: 'Speed bump paint faded', category: 'PARKING', priority: 'LOW', status: 'ON_HOLD', location: 'Main entrance' });
  add('request-comments', { requestId: d.requests[0].id, authorName: 'Marcus Reed', body: 'Assigned to vendor, scheduled tomorrow 9am.', internalNote: false });
  add('request-comments', { requestId: d.requests[0].id, authorName: 'Jordan Miller', body: 'Thanks! Spare key is with the front office.', internalNote: false });
  // money
  let invNo = 1;
  for (let m = 2; m >= 0; m--) {
    const due = new Date(); due.setMonth(due.getMonth() - m); due.setDate(10);
    const label = due.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    units.filter((u) => !u.shortStay).forEach((u, i) => {
      const rented = u.occupancy === 'RENTED';
      const amount = rented ? 195000 : 28500;
      const paid = m > 0 ? (i * 7 + m) % 10 !== 3 : (i * 3) % 10 < 6;
      const inv = add('invoices', { unitId: u.id, number: `INV-${due.getFullYear()}-${pad(invNo++, 6)}`, description: `${rented ? 'Rent' : 'HOA dues'} ${label}`, category: rented ? 'RENT' : 'DUES', amountCents: amount, paidCents: paid ? amount : 0, dueDate: iso(due), status: paid ? 'PAID' : due < new Date() ? 'OVERDUE' : 'OPEN', sourceType: 'RECURRING' });
      if (paid) {
        const pd = new Date(due); pd.setDate(pd.getDate() - ((i + m) % 8));
        add('payments', { invoiceId: inv.id, unitId: u.id, amountCents: amount, method: i % 3 ? 'CARD' : 'ACH', paidAt: pd.toISOString(), status: 'SUCCEEDED' });
      }
    });
  }
  add('invoices', { unitId: home.id, number: `INV-2026-${pad(invNo++, 6)}`, description: 'Clubhouse Party Room booking', category: 'AMENITY', amountCents: 7500, paidCents: 0, dueDate: dayOffset(12), status: 'OPEN', sourceType: 'BOOKING' });
  units.filter((u) => !u.shortStay).slice(0, 10).forEach((u) => add('recurring-charges', { unitId: u.id, description: u.occupancy === 'RENTED' ? 'Rent' : 'HOA dues', category: u.occupancy === 'RENTED' ? 'RENT' : 'DUES', amountCents: u.occupancy === 'RENTED' ? 195000 : 28500, frequency: 'MONTHLY', nextRunDate: dayOffset(20), dueInDays: 10, active: true }));
  const exp: [string, number][] = [['LANDSCAPING', 42000], ['UTILITIES', 31000], ['INSURANCE', 32600], ['REPAIRS', 14500], ['MANAGEMENT', 35000], ['SECURITY', 52000], ['CLEANING', 8800]];
  for (let m = 2; m >= 0; m--) exp.forEach(([c, a], i) => add('expenses', { date: (() => { const x = new Date(); x.setMonth(x.getMonth() - m); x.setDate(5 + i); return iso(x); })(), category: c, amountCents: a * 10 + m * 1300, description: `${c[0]}${c.slice(1).toLowerCase()} – monthly`, paymentMethod: 'ACH', vendorId: c === 'LANDSCAPING' ? green.id : null }));
  const year = new Date().getFullYear();
  exp.forEach(([c, a]) => add('budgets', { fiscalYear: year, category: c, kind: 'EXPENSE', annualAmountCents: a * 10 * 12 }));
  add('budgets', { fiscalYear: year, category: 'DUES', kind: 'INCOME', annualAmountCents: 28500 * 41 * 12 });
  add('budgets', { fiscalYear: year, category: 'RENT', kind: 'INCOME', annualAmountCents: 195000 * 7 * 12 });
  // documents & inspections
  [['CC&Rs and Bylaws', 'GOVERNING'], ['2026 Operating Budget', 'FINANCIAL'], ['Pool Rules', 'NOTICE'], ['Board Minutes – October', 'MINUTES'], ['Master Insurance Certificate', 'INSURANCE'], ['Architectural Change Request Form', 'FORM'], ['Fire Safety Inspection 2026', 'COMPLIANCE']]
    .forEach(([t, c]) => add('documents', { title: t, category: c, fileKey: 'demo/' + t.replace(/\W+/g, '-') + '.pdf', fileName: t + '.pdf', visibility: c === 'COMPLIANCE' ? 'STAFF' : 'ALL', sizeBytes: 240000 }));
  add('inspections', { unitId: rentedUnits[0].id, type: 'MOVE_IN', inspectionDate: dayOffset(-300), inspectorName: 'Marcus Reed', overallCondition: 'GOOD', status: 'COMPLETED', itemsJson: JSON.stringify([{ area: 'Kitchen', item: 'Appliances', condition: 'GOOD' }, { area: 'Living room', item: 'Carpet', condition: 'FAIR', note: 'Small stain by window' }]) });
  add('inspections', { unitId: rentedUnits[1].id, type: 'MOVE_OUT', inspectionDate: dayOffset(20), inspectorName: 'Marcus Reed', status: 'SCHEDULED' });
  add('inspections', { unitId: units[5].id, type: 'COMPLIANCE', inspectionDate: dayOffset(7), inspectorName: 'City Fire Marshal', status: 'SCHEDULED' });
  // amenities
  const pool = add('amenities', { name: 'Resort Pool', kind: 'POOL', capacity: 40, opensAt: '07:00:00', closesAt: '21:00:00', maxHoursPerBooking: 3, feeCents: 0, active: true, rules: 'No glass. Children under 14 must be supervised.' });
  const party = add('amenities', { name: 'Clubhouse Party Room', kind: 'PARTY_ROOM', capacity: 60, opensAt: '08:00:00', closesAt: '23:00:00', maxHoursPerBooking: 5, feeCents: 7500, depositCents: 20000, requiresApproval: true, active: true, rules: 'Clean-up by 11pm.' });
  add('amenities', { name: 'Fitness Center', kind: 'GYM', capacity: 12, opensAt: '00:00:00', closesAt: '23:59:00', maxHoursPerBooking: 2, feeCents: 0, active: true });
  add('amenities', { name: 'Pickleball Court', kind: 'PICKLEBALL', capacity: 4, opensAt: '07:00:00', closesAt: '22:00:00', maxHoursPerBooking: 2, feeCents: 0, active: true });
  const ev = add('amenities', { name: 'EV Charger – Lot A', kind: 'EV_CHARGER', capacity: 1, opensAt: '00:00:00', closesAt: '23:59:00', maxHoursPerBooking: 4, feeCents: 500, active: true });
  add('bookings', { amenityId: party.id, unitId: home.id, ownerUserId: resident.id, startsAt: dtOffset(9, 15), endsAt: dtOffset(9, 19), guests: 25, status: 'CONFIRMED' });
  add('bookings', { amenityId: ev.id, unitId: home.id, ownerUserId: resident.id, startsAt: dtOffset(1, 20), endsAt: dtOffset(1, 23), guests: 1, status: 'CONFIRMED' });
  add('bookings', { amenityId: pool.id, unitId: units[3].id, ownerUserId: admin.id, startsAt: dtOffset(2, 13), endsAt: dtOffset(2, 16), guests: 8, status: 'CONFIRMED' });
  // vehicles & parking
  const cars = [['Toyota', 'RAV4', 'Silver'], ['Honda', 'Civic', 'Blue'], ['Tesla', 'Model Y', 'White'], ['Ford', 'F-150', 'Black'], ['Subaru', 'Outback', 'Green'], ['Chevrolet', 'Equinox', 'Red'], ['BMW', 'X3', 'Gray'], ['Jeep', 'Wrangler', 'Orange']];
  for (let i = 0; i < 34; i++) {
    const c = cars[i % cars.length];
    add('vehicles', { unitId: units[i % 48].id, ownerUserId: i === 0 ? resident.id : admin.id, make: c[0], model: c[1], color: c[2], year: 2016 + (i % 9),
      plate: `${i % 2 ? 'K' : 'T'}${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(66 + (i % 24))}${1000 + i * 37}`, plateState: i % 9 === 4 ? 'CA' : 'TX',
      type: c[1] === 'F-150' ? 'TRUCK' : 'CAR', electric: c[0] === 'Tesla', permitNumber: `P26-${pad(i + 1, 5)}`, permitExpires: dayOffset(30 + i * 11), status: i === 33 ? 'BANNED' : 'ACTIVE', gateTag: `RF-${4400 + i}` });
  }
  for (let i = 1; i <= 24; i++) add('parking-spaces', { label: (i <= 16 ? 'A-' : 'V-') + pad(i), lot: i <= 16 ? 'Lot A' : 'Visitor lot', type: i <= 12 ? 'ASSIGNED' : i <= 14 ? 'EV' : i <= 16 ? 'ACCESSIBLE' : 'VISITOR', assignedUnitId: i <= 12 ? units[i - 1].id : null, status: i <= 12 || i === 18 || i === 21 ? 'OCCUPIED' : i === 20 ? 'OUT_OF_SERVICE' : 'AVAILABLE', covered: i <= 8, monthlyFeeCents: i <= 8 ? 3500 : 0 });
  const vp = add('visitor-passes', { guestName: 'Sarah Miller', guestPhone: '(512) 555-0161', type: 'ONE_TIME', unitId: home.id, ownerUserId: resident.id, validFrom: dtOffset(0, 8), validTo: dtOffset(1, 22), vehiclePlate: 'GHT4821', vehicleState: 'TX', vehicleDescription: 'White Honda CR-V', needsParking: true, token: 'demo-sarah', status: 'ACTIVE', maxUses: 1, usesCount: 0 });
  add('visitor-passes', { guestName: 'Maria – housekeeper', type: 'RECURRING', recurringDays: 'MON,THU', unitId: home.id, ownerUserId: resident.id, validFrom: dtOffset(-30, 7), validTo: dtOffset(150, 18), token: 'demo-maria', status: 'ACTIVE', maxUses: 0, usesCount: 9 });
  add('visitor-passes', { guestName: 'Amazon delivery', type: 'DELIVERY', unitId: units[7].id, ownerUserId: admin.id, validFrom: dtOffset(0, 8), validTo: dtOffset(0, 20), token: 'demo-amzn', status: 'ACTIVE', maxUses: 1, usesCount: 0 });
  add('parking-permits', { plate: 'GHT4821', plateState: 'TX', vehicleDescription: 'White Honda CR-V', guestName: 'Sarah Miller', unitId: home.id, ownerUserId: resident.id, startsAt: vp.validFrom, endsAt: vp.validTo, type: 'VISITOR', status: 'ACTIVE', visitorPassId: vp.id, permitCode: 'V' + vp.id });
  add('parking-permits', { plate: 'MOV2026', plateState: 'TX', vehicleDescription: 'U-Haul 20ft truck', guestName: 'Two Men & a Truck', unitId: rentedUnits[1].id, ownerUserId: admin.id, startsAt: dtOffset(20, 7), endsAt: dtOffset(20, 19), type: 'MOVING', status: 'ACTIVE', permitCode: 'T8KQ2' });
  add('parking-violations', { plate: 'BXR7710', plateState: 'TX', type: 'FIRE_LANE', location: 'Bldg C fire lane', observedAt: dtOffset(-1, 22, 40), action: 'TOW', status: 'OPEN', fineCents: 0, towCompany: 'Hill Country Towing' });
  add('parking-violations', { plate: d.vehicles[4].plate, plateState: 'TX', vehicleId: d.vehicles[4].id, unitId: d.vehicles[4].unitId, type: 'VISITOR_OVERSTAY', location: 'V-19', observedAt: dtOffset(-3, 7, 15), action: 'FINE', status: 'OPEN', fineCents: 5000 });
  add('parking-violations', { plate: d.vehicles[9].plate, plateState: 'TX', vehicleId: d.vehicles[9].id, unitId: d.vehicles[9].unitId, type: 'WRONG_SPACE', location: 'A-07', observedAt: dtOffset(-6, 18), action: 'WARNING', status: 'RESOLVED', fineCents: 0 });
  const gateNames = ['Main gate', 'Main gate', 'North gate'];
  for (let i = 0; i < 14; i++) {
    const v = d.vehicles[i * 2 % 30];
    add('gate-logs', { direction: i % 3 === 2 ? 'OUT' : 'IN', plate: i === 5 ? 'BXR7710' : v.plate, plateState: 'TX', method: i % 4 === 0 ? 'QR' : i % 4 === 1 ? 'LPR' : 'PLATE', gateName: gateNames[i % 3], allowed: i !== 5, note: i === 5 ? 'UNKNOWN' : null, personName: i % 4 === 0 ? ['Sarah Miller', 'UPS', 'Plumber', 'DoorDash'][i % 4] : null, createdAt: new Date(Date.now() - i * 47 * 60000).toISOString() });
  }
  // communication
  add('announcements', { title: 'Pool resurfacing Mar 3–7', body: 'The resort pool will be closed for resurfacing. The fitness center stays open as usual. Thank you for your patience!', priority: 'IMPORTANT', pinned: true, audience: 'ALL', createdAt: new Date(Date.now() - 2 * 86400000).toISOString() });
  add('announcements', { title: 'New visitor parking rules', body: 'Visitor permits are now limited to 72 hours. Create passes in the app under Visitors — your guest gets a QR code and their car is registered automatically.', priority: 'NORMAL', audience: 'ALL', createdAt: new Date(Date.now() - 5 * 86400000).toISOString() });
  add('announcements', { title: 'Annual meeting – vote on the 2027 budget', body: 'Cast your household\'s vote in the app before the meeting on the 18th.', priority: 'NORMAL', audience: 'ALL', createdAt: new Date(Date.now() - 7 * 86400000).toISOString() });
  add('events', { title: 'Fall Food Truck Night', category: 'SOCIAL', location: 'Clubhouse lawn', startsAt: dtOffset(6, 18), endsAt: dtOffset(6, 21), capacity: 200, rsvpRequired: true, description: 'Three trucks, live music and s\'mores by the fire pit.' });
  add('events', { title: 'Board Meeting', category: 'BOARD_MEETING', location: 'Clubhouse + Zoom', startsAt: dtOffset(12, 19), endsAt: dtOffset(12, 20, 30), meetingUrl: 'https://zoom.us/j/000000000' });
  add('events', { title: 'Community Garage Sale', category: 'SOCIAL', location: 'All driveways', startsAt: dtOffset(20, 8), endsAt: dtOffset(20, 14) });
  add('rsvps', { eventId: d.events[0].id, ownerUserId: resident.id, guests: 3, status: 'GOING' });
  const poll = add('polls', { title: 'Approve the 2027 operating budget?', kind: 'BUDGET_APPROVAL', options: ['Approve', 'Reject', 'Abstain'], closesAt: dtOffset(14, 23, 59), quorumPercent: 25, secretBallot: true, status: 'OPEN', description: 'The proposed budget keeps dues flat and adds $40k to reserves.' });
  add('polls', { title: 'Which day for the community pool party?', kind: 'POLL', options: ['Saturday June 13', 'Sunday June 14', 'Saturday June 20'], closesAt: dtOffset(5, 23, 59), quorumPercent: 0, status: 'OPEN' });
  for (let i = 1; i < 19; i++) add('votes', { pollId: poll.id, unitId: units[i].id, optionIndex: i % 6 === 0 ? 1 : i % 9 === 0 ? 2 : 0, weight: 1 });
  add('listings', { title: 'Peloton bike – barely used', category: 'FOR_SALE', priceCents: 65000, ownerUserId: admin.id, status: 'ACTIVE', description: 'Moving sale. Pickup from Bldg B.' });
  add('listings', { title: 'Free moving boxes (30+)', category: 'FREE', priceCents: 0, ownerUserId: resident.id, status: 'ACTIVE' });
  add('listings', { title: 'Lost: gray cat “Pepper”', category: 'LOST_FOUND', priceCents: 0, ownerUserId: admin.id, status: 'ACTIVE', description: 'Last seen near the pool. Friendly, has a blue collar.' });
  add('listings', { title: 'Dog walking – weekdays', category: 'SERVICES', priceCents: 2000, ownerUserId: admin.id, status: 'ACTIVE' });
  // short stay
  add('reservations', { unitId: s1.id, guestName: 'The Patel family', guestEmail: 'patel@example.com', guests: 4, checkIn: dayOffset(-1), checkOut: dayOffset(2), nightlyRateCents: 12900, cleaningFeeCents: 4500, taxCents: 6480, totalCents: 49680, paidCents: 49680, status: 'CHECKED_IN', source: 'RESIDENT_GUEST', hostUnitId: units[2].id, accessCode: '4821' });
  add('reservations', { unitId: s2.id, guestName: 'Alex Chen', guestEmail: 'alex.chen@example.com', guests: 2, checkIn: dayOffset(0), checkOut: dayOffset(4), nightlyRateCents: 14900, cleaningFeeCents: 4500, taxCents: 9615, totalCents: 73715, paidCents: 0, status: 'BOOKED', source: 'AIRBNB', externalRef: 'HMX4Q2', accessCode: '7710' });
  add('reservations', { unitId: s1.id, guestName: 'Jamie Brooks', guestEmail: 'jb@example.com', guests: 2, checkIn: dayOffset(5), checkOut: dayOffset(8), nightlyRateCents: 15900, cleaningFeeCents: 4500, taxCents: 7830, totalCents: 60030, paidCents: 20000, status: 'BOOKED', source: 'VRBO', accessCode: '1192' });
  add('reservations', { unitId: s2.id, guestName: 'Morgan Ellis', guests: 3, checkIn: dayOffset(9), checkOut: dayOffset(12), nightlyRateCents: 14900, cleaningFeeCents: 4500, taxCents: 7380, totalCents: 56580, paidCents: 0, status: 'BOOKED', source: 'DIRECT', accessCode: '3307' });
  add('rate-rules', { name: 'Weekend', startDate: dayOffset(-60), endDate: dayOffset(300), nightlyRateCents: 15900, weekendOnly: true, minNights: 2 });
  add('rate-rules', { name: 'Holiday peak', startDate: dayOffset(20), endDate: dayOffset(35), nightlyRateCents: 18900, weekendOnly: false, minNights: 3 });
  add('housekeeping', { unitId: s1.id, date: dayOffset(2), type: 'TURNOVER', status: 'PENDING', assignedToUserId: people[1].id });
  add('housekeeping', { unitId: s2.id, date: dayOffset(-1), type: 'DEEP_CLEAN', status: 'DONE' });
  // chat, notifications, integrations
  const general = add('chat-channels', { name: 'General', type: 'COMMUNITY', lastMessageAt: nowIso() });
  add('chat-channels', { name: 'Board', type: 'BOARD' });
  add('chat-channels', { name: 'Staff', type: 'STAFF' });
  add('chat-channels', { name: 'Bldg A neighbors', type: 'BUILDING', building: 'Bldg A' });
  [['Grace Holloway', 'Welcome to the new Maple Ridge app! 🎉 Pay dues, book the clubhouse and register guests right here.'], ['Ava Johnson', 'Love it. Is the gym open during the pool work?'], ['Marcus Reed', 'Yes — the fitness center stays open 24/7.'], ['Jordan Miller', 'Has anyone seen a gray cat near the pool? Posted in Marketplace too.']]
    .forEach(([n, b], i) => add('chat-messages', { channelId: general.id, senderName: n, senderUserId: n === 'Jordan Miller' ? resident.id : admin.id, body: b, createdAt: new Date(Date.now() - (4 - i) * 3600000).toISOString() }));
  [['Your guest has arrived', 'Sarah Miller checked in at Main gate', 'visitors'], ['Payment received: $285.00', 'Thank you! HOA dues are paid in full.', 'billing'], ['Request update: assigned', 'Kitchen sink leaking under cabinet', 'requests'], ['📣 Pool resurfacing Mar 3–7', 'The resort pool will be closed for resurfacing.', 'announcements']]
    .forEach(([t, b, l], i) => add('notifications', { title: t, body: b, link: l, readFlag: i > 1, createdAt: new Date(Date.now() - (i + 1) * 5400000).toISOString() }));
  add('webhooks', { url: 'https://hooks.zapier.com/hooks/catch/000000/demo', events: 'payment.received,visitor.checked_in', active: true, lastStatus: 200, lastDeliveredAt: nowIso() });
  add('webhooks', { url: 'https://gate.mapleridge.example/api/open', events: 'visitor.checked_in,reservation.checked_in', active: true, lastStatus: 200 });
  [['CREATE', 'requests'], ['UPDATE', 'leases/12'], ['CREATE', 'invoices/bulk'], ['EXPORT', 'reports/journal'], ['DELETE', 'listings/7']].forEach(([a, r], i) =>
    add('audit-log', { action: a, resource: r, userEmail: i % 2 ? 'manager@demo.communitynest.app' : 'admin@demo.communitynest.app', ip: '73.12.44.' + (10 + i), createdAt: new Date(Date.now() - i * 7200000).toISOString() }));
  return d;
}

// ---------------------------------------------------------------- helpers

function page(rows: Row[], q: URLSearchParams) {
  const size = Number(q.get('size') || 50);
  const number = Number(q.get('page') || 0);
  const sorted = [...rows].sort((a, b) => b.id - a.id);
  return { content: sorted.slice(number * size, number * size + size), page: { size, number, totalElements: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / size)) } };
}
const err = (status: number, message: string) => Object.assign(new Error(message), { status });
const isStaff = () => ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'SECURITY'].includes(me?.role);
const isAdmin = () => ['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(me?.role);
const col = (name: string) => (db![name] ??= []);
const find = (name: string, id: number) => { const r = col(name).find((x) => x.id === id); if (!r) throw err(404, 'Not found'); return r; };
const fullName = (u?: Row) => (u ? `${u.firstName} ${u.lastName}` : '');
const unitLabel = (id?: number) => { const u = col('units').find((x) => x.id === id); return u ? `${u.building ? u.building + ' ' : ''}${u.number}` : ''; };
const notify = (title: string, body: string, link: string) => col('notifications').unshift({ id: nextId(), title, body, link, readFlag: false, createdAt: nowIso() });

const OWN_ONLY: Record<string, string> = { vehicles: 'ownerUserId', 'visitor-passes': 'ownerUserId', 'parking-permits': 'ownerUserId', requests: 'ownerUserId', applications: 'ownerUserId', leases: 'unitId', 'move-checklists': 'unitId', inspections: 'unitId', 'recurring-charges': 'unitId', 'parking-violations': 'unitId' };
const STAFF_ONLY = new Set(['vendors', 'expenses', 'gate-logs', 'reservations', 'rate-rules', 'housekeeping', 'webhooks']);
const OWNED = new Set(['vehicles', 'visitor-passes', 'parking-permits', 'requests', 'applications', 'bookings', 'rsvps', 'listings']);

function qrDataUrl(token: string) {
  // Demo-only visual: deterministic QR-style pattern (the real server returns a scannable QR code).
  let h = 0;
  for (const ch of token) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = 25, cell = 8;
  let rects = '';
  const finder = (x: number, y: number) => `<rect x="${x * cell}" y="${y * cell}" width="${7 * cell}" height="${7 * cell}" fill="#111"/><rect x="${(x + 1) * cell}" y="${(y + 1) * cell}" width="${5 * cell}" height="${5 * cell}" fill="#fff"/><rect x="${(x + 2) * cell}" y="${(y + 2) * cell}" width="${3 * cell}" height="${3 * cell}" fill="#111"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)) continue;
    h = (h * 1103515245 + 12345) >>> 0;
    if ((h >>> 16) % 2) rects += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="#111"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 ${n * cell + 32} ${n * cell + 32}"><rect x="-16" y="-16" width="100%" height="100%" fill="#fff"/>${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}${rects}</svg>`;
  return 'data:image/svg+xml;base64,' + btoa(svg);
}

function passReason(p: Row): string | null {
  const now = new Date();
  if (p.status === 'REVOKED') return 'Pass was cancelled by the resident';
  if (p.status === 'USED') return 'Pass already used';
  if (p.status === 'EXPIRED') return 'Pass expired';
  if (p.validTo && p.type !== 'PERMANENT' && new Date(p.validTo) < now) return 'Pass expired';
  if (p.type === 'RECURRING' && p.recurringDays) {
    const d = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][now.getDay()];
    if (!String(p.recurringDays).toUpperCase().includes(d)) return 'Not valid today';
  }
  return null;
}

function lookup(plateRaw: string) {
  const plate = plateRaw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const vehicles = col('vehicles').filter((v) => v.plate === plate);
  const permits = col('parking-permits').filter((p) => p.plate === plate && p.status === 'ACTIVE' && new Date(p.endsAt) > new Date());
  const passes = col('visitor-passes').filter((p) => p.vehiclePlate === plate && p.status === 'ACTIVE' && !passReason(p));
  const violations = col('parking-violations').filter((v) => v.plate === plate);
  const verdict = vehicles.some((v) => v.status === 'BANNED') ? 'BANNED' : vehicles.some((v) => v.status === 'ACTIVE') ? 'RESIDENT'
    : permits.length || passes.length ? 'AUTHORIZED_VISITOR' : 'UNKNOWN';
  return { plate, verdict, vehicles, permits, visitorPasses: passes, violations,
    similar: !vehicles.length && plate.length >= 3 ? col('vehicles').filter((v) => v.plate.startsWith(plate.slice(0, 3))) : [] };
}

function charge(unitId: number, description: string, category: string, amountCents: number, dueDate: string, sourceType = 'MANUAL') {
  const inv = { id: nextId(), communityId: 1, unitId, description, category, amountCents, paidCents: 0, dueDate, status: 'OPEN', sourceType, createdAt: nowIso(), number: '' };
  inv.number = `INV-${new Date().getFullYear()}-${pad(inv.id, 6)}`;
  col('invoices').push(inv);
  return inv;
}

function pay(inv: Row, amount: number, method: string, reference?: string) {
  if (inv.status === 'PAID' || inv.status === 'VOID') throw err(400, 'Invoice is already ' + inv.status.toLowerCase());
  const p = { id: nextId(), communityId: 1, invoiceId: inv.id, unitId: inv.unitId, amountCents: amount, method, reference, paidAt: nowIso(), status: 'SUCCEEDED' };
  col('payments').push(p);
  inv.paidCents += amount;
  inv.status = inv.paidCents >= inv.amountCents ? 'PAID' : 'PARTIAL';
  notify('Payment received: $' + (amount / 100).toFixed(2), inv.description, 'billing');
  return p;
}

function inRange(d: string, from: string, to: string) { return d.slice(0, 10) >= from && d.slice(0, 10) <= to; }

function incomeByCategory(from: string, to: string, units?: Set<number>) {
  const cats: Record<number, string> = {};
  col('invoices').forEach((i) => (cats[i.id] = i.category));
  const out: Record<string, number> = {};
  col('payments').filter((p) => p.status === 'SUCCEEDED' && inRange(p.paidAt, from, to) && (!units || units.has(p.unitId)))
    .forEach((p) => { const c = cats[p.invoiceId] || 'OTHER'; out[c] = (out[c] || 0) + p.amountCents; });
  return out;
}

// ---------------------------------------------------------------- router

export async function demoRequest(method: string, fullPath: string, body?: any): Promise<any> {
  await new Promise((r) => setTimeout(r, 120)); // feel like a network
  db ??= seed();
  const [path, qs] = fullPath.split('?');
  const q = new URLSearchParams(qs || '');
  const parts = path.replace(/^\/api\//, '').split('/');
  const [res, idOrAction, action] = parts;
  const id = Number(idOrAction);

  // ---- auth & setup
  if (res === 'setup' && idOrAction === 'status') return { needsSetup: false, version: '1.0.0-demo' };
  if (res === 'auth') {
    if (idOrAction === 'login' || idOrAction === 'register') {
      const email = String(body?.email || '').toLowerCase();
      const u = col('users').find((x) => x.email === email) || (idOrAction === 'register' ? null : col('users').find((x) => x.role === (email.includes('resident') ? 'RESIDENT' : 'ADMIN')));
      if (!u) throw err(401, 'Invalid email or password');
      me = u;
      return { accessToken: 'demo', refreshToken: 'demo', user: u, community };
    }
    if (idOrAction === 'me') {
      if (!me) throw err(401, 'Please sign in');
      if (method === 'PUT') Object.assign(me, body);
      return method === 'PUT' ? me : { user: me, community };
    }
    if (idOrAction === 'change-password') return undefined;
  }
  if (!me) { me = col('users')[0]; }

  // ---- community & people
  if (res === 'community') {
    if (method === 'PUT') Object.assign(community, body);
    if (idOrAction === 'invite-code') community.inviteCode = Math.random().toString(36).slice(2, 10).toUpperCase();
    return community;
  }
  if (res === 'users') {
    if (method === 'GET') {
      const s = (q.get('q') || '').toLowerCase();
      return page(col('users').filter((u) => !s || fullName(u).toLowerCase().includes(s) || u.email.includes(s)), q);
    }
    if (method === 'POST') { const u = { id: nextId(), communityId: 1, active: true, ...body }; delete u.tempPassword; col('users').push(u); return u; }
    if (method === 'PUT') return Object.assign(find('users', id), body);
  }
  if (res === 'directory') return page(col('users').filter((u) => u.role === 'RESIDENT' && u.directoryOptIn !== false), q);
  if (res === 'notifications') {
    const list = col('notifications');
    if (idOrAction === 'unread-count') return { count: list.filter((n) => !n.readFlag).length };
    if (idOrAction === 'read-all') { list.forEach((n) => (n.readFlag = true)); return undefined; }
    return page(list, q);
  }

  // ---- dashboard
  if (res === 'dashboard') {
    const inv = col('invoices');
    const open = inv.filter((i) => ['OPEN', 'PARTIAL', 'OVERDUE'].includes(i.status));
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const reqs = col('requests');
    const openReqs = reqs.filter((r) => !['RESOLVED', 'CLOSED'].includes(r.status));
    const base: Record<string, any> = {
      announcements: [...col('announcements')].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.id - a.id).slice(0, 5),
      upcomingEvents: col('events').filter((e) => new Date(e.startsAt) > new Date()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 5),
    };
    if (isStaff()) {
      const byCat: Record<string, number> = {};
      openReqs.forEach((r) => (byCat[r.category] = (byCat[r.category] || 0) + 1));
      const trend = [5, 4, 3, 2, 1, 0].map((m) => {
        const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - m);
        const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
        const seedAmt = [1218000, 1302000, 1251000][m % 3];
        const actual = col('payments').filter((p) => p.paidAt.slice(0, 7) === key).reduce((s, p) => s + p.amountCents, 0);
        return { month: key, collectedCents: actual || seedAmt };
      });
      return { ...base, role: 'staff', units: col('units').length, residents: col('users').length, activeLeases: col('leases').filter((l) => l.status === 'ACTIVE').length,
        outstandingCents: open.reduce((s, i) => s + i.amountCents - i.paidCents, 0), overdueCents: open.filter((i) => i.status === 'OVERDUE').reduce((s, i) => s + i.amountCents - i.paidCents, 0),
        collectedThisMonthCents: col('payments').filter((p) => new Date(p.paidAt) >= monthStart).reduce((s, p) => s + p.amountCents, 0),
        openRequests: openReqs.length, emergencyRequests: openReqs.filter((r) => r.priority === 'EMERGENCY').length, requestsByCategory: byCat,
        visitorsToday: col('gate-logs').filter((g) => g.direction === 'IN' && g.createdAt.slice(0, 10) === iso(new Date())).length,
        registeredVehicles: col('vehicles').length, activeVisitorPermits: col('parking-permits').filter((p) => p.status === 'ACTIVE').length,
        openViolations: col('parking-violations').filter((v) => v.status === 'OPEN').length, guestsInHouse: col('reservations').filter((r) => r.status === 'CHECKED_IN').length,
        recentRequests: [...reqs].sort((a, b) => b.id - a.id).slice(0, 6), collectionsTrend: trend };
    }
    return { ...base, role: 'resident',
      balanceCents: open.filter((i) => i.unitId === me!.unitId).reduce((s, i) => s + i.amountCents - i.paidCents, 0),
      myOpenRequests: reqs.filter((r) => r.ownerUserId === me!.id && !['RESOLVED', 'CLOSED'].includes(r.status)),
      myActivePasses: col('visitor-passes').filter((p) => p.ownerUserId === me!.id && p.status === 'ACTIVE').slice(0, 5),
      myUpcomingBookings: col('bookings').filter((b) => b.ownerUserId === me!.id && new Date(b.startsAt) > new Date()).slice(0, 5),
      myVehicles: col('vehicles').filter((v) => v.unitId === me!.unitId) };
  }

  // ---- billing
  if (res === 'invoices') {
    if (method === 'GET' && !idOrAction) {
      let rows = col('invoices');
      if (!isStaff()) rows = rows.filter((i) => i.unitId === me!.unitId);
      else if (q.get('unitId')) rows = rows.filter((i) => i.unitId === Number(q.get('unitId')));
      const st = q.getAll('status');
      if (st.length) rows = rows.filter((i) => st.includes(i.status));
      return page(rows, q);
    }
    if (idOrAction === 'bulk') {
      const targets = col('units').filter((u) => !u.shortStay && (!body.unitIds?.length || body.unitIds.includes(u.id)));
      targets.forEach((u) => charge(u.id, body.description, body.category || 'SPECIAL_ASSESSMENT', body.amountCents, body.dueDate, 'BULK'));
      return { created: targets.length };
    }
    if (method === 'POST' && !idOrAction) return charge(body.unitId, body.description, body.category || 'OTHER', body.amountCents, body.dueDate);
    const inv = find('invoices', id);
    if (action === 'void') { inv.status = 'VOID'; return inv; }
    if (action === 'payments') return pay(inv, Math.min(body.amountCents, inv.amountCents - inv.paidCents), body.method, body.reference);
    if (action === 'checkout') { pay(inv, inv.amountCents - inv.paidCents, 'CARD', 'demo-stripe'); return { url: '#/billing?paid=' + inv.id, demoPaid: true }; }
    return inv;
  }
  if (res === 'payments') return col('payments').filter((p) => p.unitId === (q.get('unitId') ? Number(q.get('unitId')) : me!.unitId)).sort((a, b) => b.id - a.id);
  if (res === 'billing') return { balanceCents: col('invoices').filter((i) => i.unitId === me!.unitId && ['OPEN', 'PARTIAL', 'OVERDUE'].includes(i.status)).reduce((s, i) => s + i.amountCents - i.paidCents, 0) };

  // ---- maintenance actions
  if (res === 'requests' && idOrAction === 'assigned') return page(col('requests').filter((r) => r.vendorUserId === me!.id || r.assignedToUserId === me!.id), q);
  if (res === 'requests' && action) {
    const r = find('requests', id);
    const comment = (text: string, internal = false) => { const c = { id: nextId(), requestId: r.id, authorName: fullName(me!), body: text, internalNote: internal, createdAt: nowIso() }; col('request-comments').push(c); return c; };
    if (action === 'comments' && method === 'GET') return col('request-comments').filter((c) => c.requestId === r.id && (isStaff() || !c.internalNote));
    if (action === 'comments') { const c = comment(body.body, body.internalNote); c.photoKey = body.photoKey; return c; }
    if (action === 'assign') {
      if (body.vendorId) { const v = find('vendors', Number(body.vendorId)); r.vendorId = v.id; r.vendorUserId = v.userId; }
      if (body.staffUserId) r.assignedToUserId = Number(body.staffUserId);
      if (body.scheduledFor) r.scheduledFor = body.scheduledFor;
      r.status = 'ASSIGNED'; comment('Assigned' + (body.vendorId ? ' to vendor' : '') + (body.note ? '. ' + body.note : '')); return r;
    }
    if (action === 'status') {
      r.status = body.status; if (body.costCents != null) r.costCents = body.costCents;
      if (['RESOLVED', 'CLOSED'].includes(body.status)) r.resolvedAt = nowIso();
      comment('Status: ' + body.status.replace(/_/g, ' ').toLowerCase() + (body.note ? '. ' + body.note : ''));
      if (body.logExpense && r.costCents > 0) col('expenses').push({ id: nextId(), date: iso(new Date()), category: 'REPAIRS', amountCents: r.costCents, vendorId: r.vendorId, unitId: r.unitId, description: `Work order #${r.id}: ${r.title}`, maintenanceRequestId: r.id });
      return r;
    }
    if (action === 'rate') { r.rating = Number(q.get('stars')); return r; }
  }

  // ---- gate & visitors
  if (res === 'visitor-passes' && action === 'qr') return qrDataUrl(find('visitor-passes', id).token);
  if (res === 'visitors') {
    const token = decodeURIComponent(action || '').replace(/^CNPASS:/, '');
    const p = col('visitor-passes').find((x) => x.token === token);
    if (!p) throw err(404, 'Visitor pass not found');
    const reason = passReason(p);
    if (idOrAction === 'verify') return { pass: p, valid: !reason, reason, unit: unitLabel(p.unitId) };
    const gate = q.get('gate') || 'Main gate';
    const log = { id: nextId(), direction: idOrAction === 'check-in' ? 'IN' : 'OUT', plate: p.vehiclePlate, personName: p.guestName, visitorPassId: p.id, unitId: p.unitId, method: 'QR', gateName: gate, allowed: !reason || idOrAction === 'check-out', note: reason, createdAt: nowIso() };
    col('gate-logs').unshift(log);
    if (idOrAction === 'check-in' && !reason) {
      p.usesCount = (p.usesCount || 0) + 1;
      if (['ONE_TIME', 'DELIVERY', 'RIDESHARE'].includes(p.type)) p.status = 'USED';
      notify('Your guest has arrived', `${p.guestName} checked in at ${gate}`, 'visitors');
    }
    return log;
  }
  if (res === 'vehicles' && idOrAction === 'lookup') return lookup(q.get('plate') || '');
  if (res === 'gate' && idOrAction === 'plate-event') {
    const info = lookup(body.plate);
    const allow = info.verdict === 'RESIDENT' || info.verdict === 'AUTHORIZED_VISITOR';
    const log = { id: nextId(), direction: body.direction || 'IN', plate: info.plate, plateState: body.plateState, vehicleId: info.vehicles[0]?.id, unitId: info.vehicles[0]?.unitId, method: body.method || 'PLATE', gateName: body.gateName || 'Main gate', allowed: allow, note: info.verdict, createdAt: nowIso() };
    col('gate-logs').unshift(log);
    return { action: allow ? 'OPEN' : 'DENY', verdict: info.verdict, log };
  }
  if (res === 'parking' && idOrAction === 'summary') return { registeredVehicles: col('vehicles').length, activeVisitorPermits: col('parking-permits').filter((p) => p.status === 'ACTIVE').length, openViolations: col('parking-violations').filter((v) => v.status === 'OPEN').length };
  if (res === 'parking-violations' && action) {
    const v = find('parking-violations', id);
    if (action === 'appeal') { v.appealText = body.text; v.status = 'APPEALED'; }
    if (action === 'decide') { v.status = q.get('outcome'); if (v.status === 'DISMISSED' && v.invoiceId) { const i = col('invoices').find((x) => x.id === v.invoiceId); if (i && !i.paidCents) i.status = 'VOID'; } }
    return v;
  }
  if (res === 'parking-spaces' && action === 'assign') { const s = find('parking-spaces', id); s.assignedUnitId = q.get('unitId') ? Number(q.get('unitId')) : null; s.status = s.assignedUnitId ? 'OCCUPIED' : 'AVAILABLE'; return s; }

  // ---- polls
  if (res === 'polls' && action) {
    const p = find('polls', id);
    const votes = col('votes').filter((v) => v.pollId === p.id);
    if (action === 'vote') {
      if (votes.some((v) => v.unitId === me!.unitId && me!.unitId)) throw err(409, 'Your household has already voted');
      col('votes').push({ id: nextId(), pollId: p.id, unitId: me!.unitId, userId: me!.id, optionIndex: Number(q.get('option')), weight: 1 });
      return { ok: true };
    }
    if (action === 'close') { p.status = 'CLOSED'; return p; }
    const tally = p.options.map(() => 0);
    votes.forEach((v) => (tally[v.optionIndex] += v.weight));
    const units = col('units').length;
    const turnout = Math.round((new Set(votes.map((v) => v.unitId)).size * 1000) / units) / 10;
    const youVoted = votes.some((v) => v.unitId === me!.unitId || v.userId === me!.id);
    return { poll: p, results: isStaff() || youVoted || p.status === 'CLOSED' ? p.options.map((o: string, i: number) => ({ option: o, votes: tally[i] })) : [], totalVotes: votes.length, turnoutPercent: turnout, quorumMet: turnout >= p.quorumPercent, youVoted };
  }

  // ---- leasing actions
  if (res === 'leases' && action) {
    const l = find('leases', id);
    if (action === 'activate') { l.status = 'ACTIVE'; col('move-checklists').push({ id: nextId(), unitId: l.unitId, leaseId: l.id, type: 'MOVE_IN', scheduledDate: l.startDate, itemsJson: JSON.stringify([{ label: 'Lease signed by all adults', done: true }, { label: 'Security deposit received', done: false }, { label: 'Keys / fobs handed over', done: false }, { label: 'Move-in inspection with photos', done: false }, { label: 'Vehicles registered', done: false }]) }); return { lease: l }; }
    if (action === 'renew') {
      l.status = 'RENEWED';
      const months = body.months || 12;
      const start = new Date(l.endDate + 'T00:00:00'); start.setDate(start.getDate() + 1);
      const end = new Date(start); end.setMonth(end.getMonth() + months); end.setDate(end.getDate() - 1);
      const n = { ...l, id: nextId(), status: 'DRAFT', startDate: iso(start), endDate: iso(end), rentCents: body.newRentCents || l.rentCents, signatureStatus: 'NONE' };
      col('leases').push(n); return n;
    }
    if (action === 'notice') { l.status = 'NOTICE_GIVEN'; l.endDate = q.get('moveOutDate'); l.autoRenew = false; return { lease: l }; }
    if (action === 'send-for-signature') { l.signatureStatus = 'SENT'; return l; }
  }
  if (res === 'applications' && action) {
    const a = find('applications', id);
    if (action === 'screen') { a.screeningStatus = 'REQUESTED'; a.screeningProvider = q.get('provider') || 'SmartMove'; setTimeout(() => { a.screeningStatus = 'COMPLETED'; a.screeningScore = 640 + (a.id % 150); }, 1500); }
    if (action === 'decision') { a.decision = q.get('decision'); a.decisionNotes = q.get('notes'); }
    return a;
  }

  // ---- short stay
  if (res === 'stay') {
    if (idOrAction === 'availability') {
      const from = q.get('from')!, to = q.get('to')!;
      return col('units').filter((u) => u.shortStay).map((u) => {
        const rs = col('reservations').filter((r) => r.unitId === u.id && r.status !== 'CANCELLED' && r.checkIn <= to && r.checkOut > from);
        const nights = (new Date(to).getTime() - new Date(from).getTime()) / 86400000 + 1;
        let booked = 0;
        rs.forEach((r) => { const s = r.checkIn < from ? from : r.checkIn; const e = r.checkOut > addDay(to) ? addDay(to) : r.checkOut; booked += Math.max(0, (new Date(e).getTime() - new Date(s).getTime()) / 86400000); });
        return { unit: u, reservations: rs, occupancyPercent: Math.round((booked * 1000) / nights) / 10 };
      });
    }
    if (idOrAction === 'today') {
      const t = iso(new Date());
      const rs = col('reservations');
      return { arrivals: rs.filter((r) => r.status === 'BOOKED' && r.checkIn === t), departures: rs.filter((r) => r.status === 'CHECKED_IN' && r.checkOut === t), inHouse: rs.filter((r) => r.status === 'CHECKED_IN'), housekeeping: col('housekeeping').filter((h) => h.date === t) };
    }
    if (idOrAction === 'reservations') {
      const r = find('reservations', Number(action));
      const act = parts[3];
      if (act === 'check-in') { r.status = 'CHECKED_IN'; r.checkedInAt = nowIso(); return r; }
      if (act === 'check-out') { r.status = 'CHECKED_OUT'; r.checkedOutAt = nowIso(); const t = { id: nextId(), unitId: r.unitId, reservationId: r.id, date: iso(new Date()), type: 'TURNOVER', status: 'PENDING' }; col('housekeeping').push(t); return { reservation: r, housekeepingTask: t }; }
      if (act === 'cancel') { r.status = 'CANCELLED'; return r; }
      if (act === 'payment') { r.paidCents = Math.min(r.totalCents, r.paidCents + Number(q.get('amountCents'))); return r; }
    }
  }

  // ---- reports
  if (res === 'reports') {
    const from = q.get('from') || '2000-01-01', to = q.get('to') || '2100-01-01';
    if (idOrAction === 'income-statement') {
      const income = incomeByCategory(from, to);
      const expenses: Record<string, number> = {};
      col('expenses').filter((e) => inRange(e.date, from, to)).forEach((e) => (expenses[e.category] = (expenses[e.category] || 0) + e.amountCents));
      const ti = Object.values(income).reduce((a, b) => a + b, 0), te = Object.values(expenses).reduce((a, b) => a + b, 0);
      return { from, to, income, expenses, totalIncomeCents: ti, totalExpenseCents: te, netCents: ti - te };
    }
    if (idOrAction === 'budget-vs-actual') {
      const year = Number(q.get('year'));
      const inc = incomeByCategory(`${year}-01-01`, `${year}-12-31`);
      const ex: Record<string, number> = {};
      col('expenses').filter((e) => e.date.startsWith(String(year))).forEach((e) => (ex[e.category] = (ex[e.category] || 0) + e.amountCents));
      return col('budgets').filter((b) => b.fiscalYear === year).map((b) => {
        const actual = (b.kind === 'INCOME' ? inc : ex)[b.category] || 0;
        return { category: b.category, kind: b.kind, budgetCents: b.annualAmountCents, actualCents: actual, varianceCents: b.annualAmountCents - actual, percentUsed: Math.round((actual * 1000) / (b.annualAmountCents || 1)) / 10 };
      });
    }
    if (idOrAction === 'aging') {
      const totals = [0, 0, 0, 0, 0];
      const by: Record<number, number[]> = {};
      col('invoices').filter((i) => ['OPEN', 'PARTIAL', 'OVERDUE'].includes(i.status)).forEach((i) => {
        const days = Math.floor((Date.now() - new Date(i.dueDate + 'T00:00:00').getTime()) / 86400000);
        const b = days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
        (by[i.unitId] ??= [0, 0, 0, 0, 0])[b] += i.amountCents - i.paidCents; totals[b] += i.amountCents - i.paidCents;
      });
      const mk = (b: number[]) => ({ currentCents: b[0], d1_30Cents: b[1], d31_60Cents: b[2], d61_90Cents: b[3], over90Cents: b[4], totalCents: b.reduce((a, c) => a + c, 0) });
      return { rows: Object.entries(by).map(([u, b]) => ({ unitId: Number(u), unit: unitLabel(Number(u)), ...mk(b) })).sort((a, b) => b.totalCents - a.totalCents), totals: mk(totals) };
    }
    if (idOrAction === 'rent-roll') {
      return col('units').map((u) => {
        const l = col('leases').find((x) => x.unitId === u.id && ['ACTIVE', 'NOTICE_GIVEN'].includes(x.status));
        const bal = col('invoices').filter((i) => i.unitId === u.id && ['OPEN', 'PARTIAL', 'OVERDUE'].includes(i.status)).reduce((s, i) => s + i.amountCents - i.paidCents, 0);
        return { unitId: u.id, unit: unitLabel(u.id), occupancy: l ? 'LEASED' : u.occupancy, tenant: l?.tenantNames || '', leaseStart: l?.startDate, leaseEnd: l?.endDate, rentCents: l?.rentCents || 0, depositCents: l?.depositCents || 0, balanceCents: bal };
      });
    }
    if (idOrAction === 'owner-statement') {
      const ownerId = Number(q.get('ownerUserId')) || col('users').find((u) => u.role === 'OWNER')!.id;
      const owned = col('units').filter((u) => u.ownerUserId === ownerId);
      const ids = new Set(owned.map((u) => u.id));
      const income = incomeByCategory(from, to, ids);
      const exps = col('expenses').filter((e) => e.unitId && ids.has(e.unitId) && inRange(e.date, from, to));
      const ti = Object.values(income).reduce((a, b) => a + b, 0), te = exps.reduce((s, e) => s + e.amountCents, 0);
      const fee = Math.round((ti * Number(q.get('managementFeeBps') || 800)) / 10000);
      return { owner: fullName(find('users', ownerId)), units: owned.map((u) => unitLabel(u.id)), from, to, income, expenses: exps, totalIncomeCents: ti, totalExpenseCents: te, managementFeeCents: fee, netToOwnerCents: ti - te - fee };
    }
    if (idOrAction === 'export') return 'Date,Account,Debit,Credit,Description\n' + col('payments').slice(0, 50).map((p) => `${p.paidAt.slice(0, 10)},Operating Bank,${(p.amountCents / 100).toFixed(2)},,Payment ${p.method}`).join('\n');
  }

  // ---- chat
  if (res === 'chat') {
    if (idOrAction === 'channels' && !action) {
      if (method === 'POST') { const c = { id: nextId(), ...body, lastMessageAt: nowIso() }; col('chat-channels').push(c); return c; }
      return col('chat-channels').filter((c) => (c.type !== 'BOARD' || isAdmin()) && (c.type !== 'STAFF' || isStaff()));
    }
    const chId = Number(action);
    if (method === 'POST') {
      const m = { id: nextId(), channelId: chId, senderUserId: me!.id, senderName: fullName(me!), body: body.body, attachmentKey: body.attachmentKey, createdAt: nowIso() };
      col('chat-messages').push(m); find('chat-channels', chId).lastMessageAt = m.createdAt; return m;
    }
    return col('chat-messages').filter((m) => m.channelId === chId);
  }

  // ---- integrations
  if (res === 'integrations') {
    if (idOrAction === 'audit-log') return page(col('audit-log'), q);
    if (idOrAction === 'key') return { key: 'cn_demo_' + Math.random().toString(16).slice(2, 26), communityId: '1' };
    return { status: 'sent' };
  }
  if (res === 'files') return { key: 'demo/file', url: '' };

  // ---- generic CRUD for every other module
  const c = col(res);
  if (method === 'GET' && !idOrAction) {
    if (STAFF_ONLY.has(res) && !isStaff()) throw err(403, "You don't have permission to do that");
    let rows = c;
    const ownField = OWN_ONLY[res];
    if ((q.get('mine') === 'true' || (ownField && !isStaff()))) {
      const f = ownField || 'ownerUserId';
      rows = rows.filter((r) => r[f] === (f === 'unitId' ? me!.unitId : me!.id));
    }
    if (res === 'documents' && !isStaff()) rows = rows.filter((r) => r.visibility === 'ALL' || (r.visibility === 'UNIT' && r.unitId === me!.unitId));
    return page(rows, q);
  }
  if (method === 'GET') return find(res, id);
  if (method === 'POST') {
    const row: Row = { ...body, id: nextId(), communityId: 1, createdAt: nowIso() };
    if (OWNED.has(res)) row.ownerUserId = me!.id;
    if (['vehicles', 'parking-permits', 'parking-violations'].includes(res) && row.plate) row.plate = String(row.plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (res === 'vehicles') { row.status = 'ACTIVE'; row.permitNumber = 'P26-' + pad(c.length + 1, 5); row.unitId ??= me!.unitId; }
    if (res === 'visitor-passes') { row.token = 'demo-' + row.id; row.status = 'ACTIVE'; row.usesCount = 0; row.unitId ??= me!.unitId; row.vehiclePlate = row.vehiclePlate?.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (row.needsParking && row.vehiclePlate) col('parking-permits').push({ id: nextId(), plate: row.vehiclePlate, guestName: row.guestName, unitId: row.unitId, ownerUserId: me!.id, startsAt: row.validFrom, endsAt: row.validTo, type: 'VISITOR', status: 'ACTIVE', permitCode: 'V' + row.id }); }
    if (res === 'parking-permits') { row.status = 'ACTIVE'; row.permitCode = 'T' + row.id.toString(36).toUpperCase(); row.unitId ??= me!.unitId; }
    if (res === 'requests') { row.status = 'OPEN'; row.unitId ??= me!.unitId; row.priority ??= 'NORMAL'; }
    if (res === 'bookings') { const a = find('amenities', Number(row.amenityId)); row.status = a.requiresApproval && !isStaff() ? 'PENDING' : 'CONFIRMED'; row.unitId ??= me!.unitId; if (a.feeCents) row.invoiceId = charge(row.unitId, `${a.name} booking`, 'AMENITY', a.feeCents, String(row.startsAt).slice(0, 10), 'BOOKING').id; }
    if (res === 'parking-violations') { const v = col('vehicles').find((x) => x.plate === row.plate); if (v) { row.vehicleId = v.id; row.unitId ??= v.unitId; } if (row.action === 'FINE' && !row.fineCents) row.fineCents = community.parkingViolationFineCents; if (row.fineCents && row.unitId) row.invoiceId = charge(row.unitId, `Parking violation ${row.type} (${row.plate})`, 'FINE', row.fineCents, dayOffset(15), 'VIOLATION').id; row.status ??= 'OPEN'; }
    if (res === 'reservations') { const u = find('units', Number(row.unitId)); const nights = Math.max(1, (new Date(row.checkOut).getTime() - new Date(row.checkIn).getTime()) / 86400000); row.nightlyRateCents = u.nightlyRateCents; row.cleaningFeeCents = u.cleaningFeeCents; const sub = nights * u.nightlyRateCents + u.cleaningFeeCents; row.taxCents = Math.round((sub * (u.lodgingTaxBps || 0)) / 10000); row.totalCents = sub + row.taxCents; row.paidCents = 0; row.status ??= 'BOOKED'; row.accessCode = String(1000 + (row.id % 9000)); }
    if (res === 'announcements') notify('📣 ' + row.title, String(row.body || '').slice(0, 120), 'announcements');
    if (res === 'polls' && typeof row.options === 'string') row.options = row.options.split('\n').map((s: string) => s.trim()).filter(Boolean);
    c.push(row);
    return row;
  }
  if (method === 'PUT') {
    const r = find(res, id);
    if (res === 'polls' && typeof body.options === 'string') body.options = body.options.split('\n').map((s: string) => s.trim()).filter(Boolean);
    return Object.assign(r, body, { id: r.id });
  }
  if (method === 'DELETE') { db![res] = c.filter((r) => r.id !== id); return undefined; }
  throw err(404, 'Not found');
}

function addDay(d: string) { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + 1); return iso(x); }

export function demoReset() { db = null; me = null; }
